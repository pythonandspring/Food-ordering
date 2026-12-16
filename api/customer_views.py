from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils.crypto import get_random_string
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from customer.models import Contact, Order, customerUser
from ordering.models import Feedback
from restaurant.models import foodItems

from .serializers import get_user_role, serialize_order
from .utils import safe_send_mail


class CustomerOrderListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if get_user_role(request.user) not in {"customer", "admin"}:
            return Response(
                {"detail": "Only customers can view customer orders."}, status=403
            )
        orders = Order.objects.filter(customer_id=request.user.id).order_by("-date_time")
        return Response([serialize_order(o) for o in orders])

    @transaction.atomic
    def post(self, request):
        if get_user_role(request.user) not in {"customer", "admin"}:
            return Response(
                {"detail": "Only customer accounts can place orders."}, status=403
            )

        items = request.data.get("items")
        if not isinstance(items, list) or not items:
            return Response(
                {"detail": "Your cart is empty."}, status=status.HTTP_400_BAD_REQUEST
            )

        requested = []
        for entry in items:
            if not isinstance(entry, dict):
                return Response({"detail": "Invalid cart item."}, status=400)
            food_id = entry.get("food_id") or entry.get("id")
            try:
                quantity = int(entry.get("quantity", 1))
            except (TypeError, ValueError):
                quantity = 0
            if not food_id or quantity < 1 or quantity > 99:
                return Response(
                    {"detail": "Each item needs a valid food_id and quantity."}, status=400
                )
            requested.append((food_id, quantity))

        foods = {
            f.id: f
            for f in foodItems.objects.select_related("restaurantName").filter(
                id__in=[food_id for food_id, _ in requested]
            )
        }

        missing = [food_id for food_id, _ in requested if int(food_id) not in foods]
        if missing:
            return Response(
                {"detail": "Some items in your cart are no longer available."}, status=400
            )

        unpriced = [
            foods[int(food_id)].name
            for food_id, _ in requested
            if foods[int(food_id)].price is None or foods[int(food_id)].price <= 0
        ]
        if unpriced:
            return Response(
                {
                    "detail": (
                        f"Online price not listed in directory for: {', '.join(sorted(set(unpriced)))}. "
                        "Order items with verified prices."
                    )
                },
                status=400,
            )

        out_of_stock = [
            foods[int(food_id)].name
            for food_id, _ in requested
            if foods[int(food_id)].is_out_of_stock
        ]
        if out_of_stock:
            return Response(
                {
                    "detail": f"Currently out of stock: {', '.join(sorted(set(out_of_stock)))}"
                },
                status=400,
            )

        # Group items by restaurant so each restaurant gets its own order.
        grouped = {}
        for food_id, quantity in requested:
            food = foods[int(food_id)]
            restaurant = food.restaurantName
            key = restaurant.pk if restaurant else "unknown"
            group = grouped.setdefault(
                key,
                {
                    "restaurant_name": restaurant.restaurantName if restaurant else "Unknown",
                    "items": [],
                    "total": Decimal("0"),
                    "quantity": 0,
                },
            )
            group["items"].append((food, quantity))
            group["total"] += food.price * quantity
            group["quantity"] += quantity

        note = str(request.data.get("note", "") or "").strip()
        created_orders = []
        for group in grouped.values():
            item_text = ", ".join(
                f"{food.name} (x{quantity})" for food, quantity in group["items"]
            )
            categories = ", ".join(
                sorted({food.category or "Other" for food, _ in group["items"]})
            )
            order_no = get_random_string(10)
            while Order.objects.filter(order_no=order_no).exists():
                order_no = get_random_string(10)
            order = Order.objects.create(
                customer_id=request.user.id,
                item=item_text,
                quantity=group["quantity"],
                category=categories,
                sum_of_price=group["total"],
                order_no=order_no,
                restaurant_name=group["restaurant_name"],
                comments=note,
                status="PENDING",
            )
            created_orders.append(order)

        customer_user = customerUser.objects.filter(pk=request.user.pk).first()
        if customer_user and customer_user.email:
            order_lines = "\n".join(
                f"Order {o.order_no}: {o.item} - Rs. {o.sum_of_price}"
                for o in created_orders
            )
            safe_send_mail(
                "Your InFOODsys order confirmation",
                f"Thanks for your order!\n\n{order_lines}\n\nWe'll keep you updated as it is prepared and delivered.",
                [customer_user.email],
            )

        return Response(
            {
                "message": "Order placed successfully.",
                "orders": [serialize_order(o, include_tracking=True) for o in created_orders],
            },
            status=status.HTTP_201_CREATED,
        )


class CustomerOrderDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        order = get_object_or_404(Order, pk=pk, customer_id=request.user.id)
        return Response(serialize_order(order, include_tracking=True))


class CustomerOrderCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        order = get_object_or_404(Order, pk=pk, customer_id=request.user.id)
        if order.status not in {"PENDING", "CONFIRMED"}:
            return Response(
                {"detail": "This order can no longer be cancelled."}, status=400
            )
        order.status = "CANCELLED"
        order.save(update_fields=["status"])
        return Response(
            {
                "message": "Order cancelled.",
                "order": serialize_order(order, include_tracking=True),
            }
        )


class FeedbackCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            stars = int(request.data.get("stars", 0))
        except (TypeError, ValueError):
            stars = 0
        comments = str(request.data.get("comments") or request.data.get("comment") or "").strip()
        if stars < 1 or stars > 5:
            return Response({"stars": "Please choose a rating from 1 to 5."}, status=400)
        if not comments:
            return Response({"comments": "Please share a few words."}, status=400)
        Feedback.objects.create(
            stars=stars,
            comments=comments,
            user_type=get_user_role(request.user),
        )
        return Response({"message": "Thank you for your feedback!"}, status=201)


class ContactCreateView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        name = str(request.data.get("name", "")).strip()
        email = str(request.data.get("email", "")).strip()
        subject = str(request.data.get("subject", "")).strip()
        errors = {}
        if not name:
            errors["name"] = "Name is required."
        if not email or "@" not in email:
            errors["email"] = "A valid email is required."
        if not subject:
            errors["subject"] = "Message is required."
        if errors:
            return Response(errors, status=400)
        Contact.objects.create(name=name, email=email, subject=subject)
        return Response({"message": "Thanks for reaching out! We'll get back to you soon."}, status=201)
