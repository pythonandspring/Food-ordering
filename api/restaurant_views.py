from decimal import Decimal, InvalidOperation

from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from customer.models import Order
from delivery.models import deliveryUser
from restaurant.models import foodItems, restaurantUser

from .serializers import (
    ORDER_STATUS_LABELS,
    get_user_role,
    serialize_delivery_person,
    serialize_food,
    serialize_order,
)
from .utils import safe_send_mail


def _restaurant_for(user):
    return restaurantUser.objects.filter(pk=user.pk, is_restaurant=True).first()


def _order_for_restaurant(restaurant, pk):
    return get_object_or_404(
        Order.objects.filter(
            Q(restaurant_name=restaurant.restaurantName)
            | Q(restaurant_name=restaurant.email or "__none__")
            | Q(restaurant_name=restaurant.username or "__none__")
        ),
        pk=pk,
    )


class RestaurantDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if get_user_role(request.user) != "restaurant":
            return Response({"detail": "Restaurant account required."}, status=403)
        restaurant = _restaurant_for(request.user)
        if not restaurant:
            return Response({"detail": "Restaurant profile not found."}, status=404)

        orders = Order.objects.filter(
            Q(restaurant_name=restaurant.restaurantName)
            | Q(restaurant_name=restaurant.email or "__none__")
            | Q(restaurant_name=restaurant.username or "__none__")
        ).order_by("-date_time")
        items = foodItems.objects.filter(restaurantName=restaurant)

        status_counts = {key: 0 for key in ORDER_STATUS_LABELS}
        revenue = Decimal("0")
        for order in orders:
            status_counts[order.status] = status_counts.get(order.status, 0) + 1
            if order.status != "CANCELLED":
                revenue += order.sum_of_price

        return Response(
            {
                "stats": {
                    "total_orders": len(orders),
                    "status_counts": status_counts,
                    "total_menu_items": items.count(),
                    "out_of_stock_items": items.filter(is_out_of_stock=True).count(),
                    "revenue": float(revenue),
                },
                "restaurant": {
                    "id": restaurant.pk,
                    "name": restaurant.restaurantName,
                    "address": restaurant.address,
                    "campus_zone": restaurant.campus_zone,
                    "campus_block": restaurant.campus_block,
                    "cuisines": restaurant.cuisines,
                    "opening_hours": restaurant.opening_hours,
                    "approx_cost": restaurant.approx_cost,
                    "menu_summary": restaurant.menu_summary,
                    "is_menu_verified": bool(restaurant.is_menu_verified),
                    "phone": str(restaurant.restaurantContact or ""),
                    "email": restaurant.email,
                    "latitude": float(restaurant.latitude) if restaurant.latitude is not None else None,
                    "longitude": float(restaurant.longitude) if restaurant.longitude is not None else None,
                },
                "menu": [serialize_food(item) for item in items.order_by("-id")],
                "orders": [serialize_order(order) for order in orders],
                "delivery_persons": [
                    serialize_delivery_person(user)
                    for user in deliveryUser.objects.filter(is_delivery=True)
                    .order_by("name")
                ],
            }
        )


class RestaurantMenuItemView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def _validate(self, data, partial=False):
        errors = {}
        name = str(data.get("name", "")).strip()
        category = str(data.get("category", "")).strip()
        price = data.get("price")
        if not partial or "name" in data:
            if not name:
                errors["name"] = "Name is required."
        if not partial or "price" in data:
            try:
                price_value = Decimal(str(price))
                if price_value <= 0:
                    errors["price"] = "Price must be greater than 0."
            except (InvalidOperation, TypeError, ValueError):
                errors["price"] = "Enter a valid price."
        if not partial and not category:
            errors["category"] = "Category is required."
        return errors

    def _sync_verified_flag(self, restaurant):
        has_verified = restaurant.food_items.filter(
            is_price_verified=True, price__isnull=False
        ).exists()
        if restaurant.is_menu_verified != has_verified:
            restaurant.is_menu_verified = has_verified
            restaurant.save(update_fields=["is_menu_verified"])

    def get(self, request, pk=None):
        restaurant = _restaurant_for(request.user)
        if not restaurant:
            return Response({"detail": "Restaurant account required."}, status=403)
        if pk is None:
            items = foodItems.objects.filter(restaurantName=restaurant).order_by("-id")
            return Response([serialize_food(i) for i in items])
        item = get_object_or_404(foodItems, pk=pk, restaurantName=restaurant)
        return Response(serialize_food(item))

    def post(self, request):
        if get_user_role(request.user) != "restaurant":
            return Response({"detail": "Restaurant account required."}, status=403)
        restaurant = _restaurant_for(request.user)
        if not restaurant:
            return Response({"detail": "Restaurant profile not found."}, status=404)
        errors = self._validate(request.data, partial=False)
        if errors:
            return Response(errors, status=400)
        item = foodItems.objects.create(
            name=str(request.data.get("name")).strip(),
            price=Decimal(str(request.data.get("price"))),
            category=str(request.data.get("category")).strip(),
            description=str(request.data.get("description", "")).strip(),
            is_price_verified=True,
            image=request.FILES.get("image") or request.data.get("image") or None,
            restaurantName=restaurant,
        )
        self._sync_verified_flag(restaurant)
        return Response(serialize_food(item), status=201)

    def patch(self, request, pk):
        if get_user_role(request.user) != "restaurant":
            return Response({"detail": "Restaurant account required."}, status=403)
        restaurant = _restaurant_for(request.user)
        if not restaurant:
            return Response({"detail": "Restaurant profile not found."}, status=403)
        item = get_object_or_404(foodItems, pk=pk, restaurantName=restaurant)
        errors = self._validate(request.data, partial=True)
        if errors:
            return Response(errors, status=400)
        if "name" in request.data:
            item.name = str(request.data.get("name")).strip()
        if "price" in request.data:
            item.price = Decimal(str(request.data.get("price")))
            item.is_price_verified = True
        if "category" in request.data:
            item.category = str(request.data.get("category")).strip()
        if "description" in request.data:
            item.description = str(request.data.get("description")).strip()
        if request.FILES.get("image"):
            item.image = request.FILES.get("image")
        if "is_out_of_stock" in request.data:
            value = request.data.get("is_out_of_stock")
            if isinstance(value, str):
                value = value.lower() in {"1", "true", "yes", "on"}
            item.is_out_of_stock = bool(value)
        item.save()
        self._sync_verified_flag(restaurant)
        return Response(serialize_food(item))

    def delete(self, request, pk):
        if get_user_role(request.user) != "restaurant":
            return Response({"detail": "Restaurant account required."}, status=403)
        restaurant = _restaurant_for(request.user)
        if not restaurant:
            return Response({"detail": "Restaurant profile not found."}, status=403)
        item = get_object_or_404(foodItems, pk=pk, restaurantName=restaurant)
        item.delete()
        self._sync_verified_flag(restaurant)
        return Response(status=status.HTTP_204_NO_CONTENT)


class RestaurantToggleStockView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if get_user_role(request.user) != "restaurant":
            return Response({"detail": "Restaurant account required."}, status=403)
        restaurant = _restaurant_for(request.user)
        item = get_object_or_404(foodItems, pk=pk, restaurantName=restaurant)
        item.is_out_of_stock = not item.is_out_of_stock
        item.save(update_fields=["is_out_of_stock"])
        return Response(serialize_food(item))


class RestaurantOrderStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if get_user_role(request.user) != "restaurant":
            return Response({"detail": "Restaurant account required."}, status=403)
        restaurant = _restaurant_for(request.user)
        order = _order_for_restaurant(restaurant, pk)
        new_status = str(request.data.get("status", "")).upper()
        if new_status not in ORDER_STATUS_LABELS:
            return Response({"status": "Invalid order status."}, status=400)
        order.status = new_status
        order.save(update_fields=["status"])
        customer_email = order.customer.email if order.customer else None
        if customer_email:
            safe_send_mail(
                f"Order {order.order_no} is now {ORDER_STATUS_LABELS[new_status]}",
                f"Your order from {order.restaurant_name} has been updated to: {ORDER_STATUS_LABELS[new_status]}.",
                [customer_email],
            )
        return Response(serialize_order(order))


class RestaurantOrderAssignView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if get_user_role(request.user) != "restaurant":
            return Response({"detail": "Restaurant account required."}, status=403)
        restaurant = _restaurant_for(request.user)
        order = _order_for_restaurant(restaurant, pk)
        delivery_id = request.data.get("delivery_user_id") or request.data.get("delivery_person")
        delivery_person = None
        if delivery_id not in (None, ""):
            if str(delivery_id).isdigit():
                delivery_person = deliveryUser.objects.filter(
                    pk=int(delivery_id), is_delivery=True
                ).first()
            else:
                delivery_person = deliveryUser.objects.filter(
                    name__iexact=str(delivery_id).strip(), is_delivery=True
                ).first()
        if not delivery_person:
            return Response(
                {"delivery_user_id": "Choose a valid delivery partner."}, status=400
            )
        order.delivery_person = delivery_person.name
        order.save(update_fields=["delivery_person"])
        safe_send_mail(
            f"You have a new delivery: {order.order_no}",
            f"Order {order.order_no} from {order.restaurant_name} is ready to be assigned to you.",
            [delivery_person.email],
        )
        return Response(
            {
                "message": f"{delivery_person.name} assigned to order {order.order_no}.",
                "order": serialize_order(order),
            }
        )


class RestaurantOrderDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        if get_user_role(request.user) != "restaurant":
            return Response({"detail": "Restaurant account required."}, status=403)
        restaurant = _restaurant_for(request.user)
        order = _order_for_restaurant(restaurant, pk)
        order.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
