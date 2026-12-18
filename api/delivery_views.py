from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from customer.models import Order
from delivery.models import DeliveryPerson, DeliveryPersonLocation, deliveryUser

from .serializers import ORDER_STATUS_LABELS, get_user_role, serialize_order
from .utils import safe_send_mail


def _delivery_profile(user):
    return deliveryUser.objects.filter(pk=user.pk, is_delivery=True).first()


class DeliveryDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if get_user_role(request.user) != "delivery":
            return Response({"detail": "Delivery account required."}, status=403)
        profile = _delivery_profile(request.user)
        if not profile:
            return Response({"detail": "Delivery profile not found."}, status=404)
        orders = (
            Order.objects.filter(delivery_person=profile.name)
            .select_related("customer")
            .order_by("-date_time")
        )
        serialized = [serialize_order(o, include_tracking=True) for o in orders]
        active = [o for o in serialized if o["status"] in {"CONFIRMED", "OUT_FOR_DELIVERY", "PENDING"}]
        completed = [o for o in serialized if o["status"] == "DELIVERED"]
        return Response(
            {
                "profile": {
                    "id": profile.pk,
                    "name": profile.name,
                    "email": profile.email,
                    "address": profile.address,
                    "campus_zone": profile.campus_zone,
                    "campus_block": profile.campus_block,
                    "latitude": float(profile.latitude) if profile.latitude is not None else None,
                    "longitude": float(profile.longitude) if profile.longitude is not None else None,
                },
                "stats": {
                    "active": len(active),
                    "completed": len(completed),
                    "total": len(serialized),
                },
                "orders": serialized,
            }
        )


class DeliveryOrderStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if get_user_role(request.user) != "delivery":
            return Response({"detail": "Delivery account required."}, status=403)
        profile = _delivery_profile(request.user)
        if not profile:
            return Response({"detail": "Delivery profile not found."}, status=404)
        order = get_object_or_404(Order, pk=pk, delivery_person=profile.name)
        new_status = str(request.data.get("status", "")).upper()
        if new_status not in ORDER_STATUS_LABELS:
            return Response({"status": "Invalid order status."}, status=400)
        order.status = new_status
        order.save(update_fields=["status"])

        if new_status == "DELIVERED" and order.customer and order.customer.email:
            safe_send_mail(
                f"Order {order.order_no} delivered",
                f"Hi {order.customer.name}, your order has been delivered. Enjoy your meal!",
                [order.customer.email],
            )
        return Response(
            {
                "message": f"Order marked as {ORDER_STATUS_LABELS[new_status]}.",
                "order": serialize_order(order, include_tracking=True),
            }
        )


class DeliveryLocationUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if get_user_role(request.user) != "delivery":
            return Response({"detail": "Delivery account required."}, status=403)
        profile = _delivery_profile(request.user)
        if not profile:
            return Response({"detail": "Delivery profile not found."}, status=404)
        try:
            latitude = float(request.data.get("latitude"))
            longitude = float(request.data.get("longitude"))
        except (TypeError, ValueError):
            return Response(
                {"detail": "Valid latitude and longitude are required."}, status=400
            )
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            return Response({"detail": "Coordinates out of range."}, status=400)
        profile.latitude = latitude
        profile.longitude = longitude
        profile.save(update_fields=["latitude", "longitude"])

        delivery_person = DeliveryPerson.objects.filter(email__iexact=profile.email).first()
        if delivery_person:
            DeliveryPersonLocation.objects.update_or_create(
                delivery_person=delivery_person,
                defaults={"latitude": latitude, "longitude": longitude},
            )
        return Response(
            {
                "message": "Location updated.",
                "latitude": latitude,
                "longitude": longitude,
            }
        )
