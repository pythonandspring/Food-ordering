"""Serialization helpers for the v1 API.

The responses are built with plain functions to keep the payloads focused on
what the React client needs.
"""

from django.utils import timezone

from delivery.models import deliveryUser
from restaurant.models import foodItems, restaurantUser

from .utils import file_url, to_float


ORDER_STATUS_CHOICES = [
    ("PENDING", "Pending"),
    ("CONFIRMED", "Confirmed"),
    ("OUT_FOR_DELIVERY", "Out for Delivery"),
    ("DELIVERED", "Delivered"),
    ("CANCELLED", "Cancelled"),
]
ORDER_STATUS_LABELS = dict(ORDER_STATUS_CHOICES)


def get_user_role(user) -> str:
    if getattr(user, "is_restaurant", False):
        return "restaurant"
    if getattr(user, "is_delivery", False):
        return "delivery"
    if getattr(user, "is_superuser", False):
        return "admin"
    return "customer"


def serialize_user(user) -> dict:
    role = get_user_role(user)
    data = {
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "role": role,
        "is_staff": user.is_staff,
        "is_superuser": user.is_superuser,
        "date_joined": user.date_joined.isoformat() if user.date_joined else None,
    }

    if role == "restaurant":
        try:
            profile = user.restaurantuser
            data.update(
                {
                    "name": profile.restaurantName,
                    "restaurantName": profile.restaurantName,
                    "address": profile.address,
                    "phone": str(profile.restaurantContact or ""),
                    "campus_zone": profile.campus_zone,
                    "campus_block": profile.campus_block,
                    "cuisines": profile.cuisines,
                    "opening_hours": profile.opening_hours,
                    "rating": to_float(profile.rating),
                    "review_count": profile.review_count,
                    "approx_cost": profile.approx_cost,
                    "listing_source": profile.listing_source,
                    "menu_summary": profile.menu_summary,
                    "is_menu_verified": profile.is_menu_verified,
                    "is_takeaway_only": profile.is_takeaway_only,
                    "latitude": to_float(profile.latitude),
                    "longitude": to_float(profile.longitude),
                }
            )
        except restaurantUser.DoesNotExist:
            pass
    elif role == "delivery":
        try:
            profile = user.deliveryuser
            data.update(
                {
                    "name": profile.name,
                    "address": profile.address,
                    "campus_zone": profile.campus_zone,
                    "campus_block": profile.campus_block,
                    "latitude": to_float(profile.latitude),
                    "longitude": to_float(profile.longitude),
                }
            )
        except deliveryUser.DoesNotExist:
            pass
    else:
        try:
            profile = user.customeruser
            phone = None
            if profile.customer_id:
                phone = profile.customer.phone_number
            data.update(
                {
                    "name": profile.name,
                    "address": profile.address,
                    "phone": phone,
                    "campus_zone": profile.campus_zone,
                    "campus_block": profile.campus_block,
                    "latitude": to_float(profile.latitude),
                    "longitude": to_float(profile.longitude),
                }
            )
        except Exception:
            data.setdefault("name", user.get_full_name() or user.username)

    return data


def serialize_food(item: foodItems) -> dict:
    restaurant = item.restaurantName
    price = to_float(item.price)
    return {
        "id": item.id,
        "name": item.name,
        "price": price,
        "is_price_verified": bool(item.is_price_verified),
        "is_orderable": bool(price is not None and price > 0 and not item.is_out_of_stock),
        "image": file_url(item.image),
        "category": item.category or "Campus Specials",
        "description": item.description or "",
        "restaurant_id": restaurant.pk if restaurant else None,
        "restaurant_name": restaurant.restaurantName if restaurant else None,
        "restaurant_zone": restaurant.campus_zone if restaurant else None,
        "restaurant_block": restaurant.campus_block if restaurant else None,
        "is_out_of_stock": item.is_out_of_stock,
    }


def serialize_restaurant(restaurant: restaurantUser, include_menu: bool = False) -> dict:
    items = sorted(
        list(restaurant.food_items.all()),
        key=lambda i: (0 if i.price is not None else 1, -int(i.is_price_verified), i.id),
    )
    images = [file_url(i.image) for i in items if i.image]
    categories = sorted({i.category for i in items if i.category})
    if not categories and restaurant.cuisines:
        categories = [c.strip() for c in restaurant.cuisines.split(",") if c.strip()][:4]
    priced_items = [i for i in items if i.price is not None and i.price > 0 and not i.is_out_of_stock]
    data = {
        "id": restaurant.pk,
        "name": restaurant.restaurantName,
        "address": restaurant.address,
        "contact": str(restaurant.restaurantContact or ""),
        "email": restaurant.email,
        "campus_zone": restaurant.campus_zone,
        "campus_block": restaurant.campus_block,
        "cuisines": restaurant.cuisines,
        "opening_hours": restaurant.opening_hours,
        "rating": to_float(restaurant.rating),
        "review_count": restaurant.review_count,
        "approx_cost": restaurant.approx_cost,
        "listing_source": restaurant.listing_source,
        "menu_summary": restaurant.menu_summary,
        "is_menu_verified": bool(restaurant.is_menu_verified),
        "is_takeaway_only": bool(restaurant.is_takeaway_only),
        "latitude": to_float(restaurant.latitude),
        "longitude": to_float(restaurant.longitude),
        "food_count": len(items),
        "priced_food_count": len(priced_items),
        "preview_images": images[:3],
        "categories": categories,
    }
    if include_menu:
        data["menu"] = [serialize_food(item) for item in items]
    return data


def serialize_order(order, request=None, include_tracking: bool = False) -> dict:
    customer = order.customer
    delivery_profile = None
    if order.delivery_person:
        delivery_profile = (
            deliveryUser.objects.filter(name=order.delivery_person, is_delivery=True)
            .first()
        )

    phone = None
    if customer and customer.customer_id:
        phone = customer.customer.phone_number

    data = {
        "id": order.id,
        "order_no": order.order_no,
        "item": order.item,
        "quantity": order.quantity,
        "category": order.category,
        "sum_of_price": to_float(order.sum_of_price),
        "status": order.status,
        "status_label": ORDER_STATUS_LABELS.get(order.status, order.status),
        "restaurant_name": order.restaurant_name,
        "delivery_person": order.delivery_person,
        "comments": order.comments,
        "date_time": timezone.localtime(order.date_time).isoformat()
        if timezone.is_aware(order.date_time)
        else order.date_time.isoformat(),
        "customer": {
            "id": customer.id if customer else None,
            "name": customer.name if customer else None,
            "email": customer.email if customer else None,
            "phone": phone,
            "address": customer.address if customer else None,
            "campus_zone": customer.campus_zone if customer else None,
            "campus_block": customer.campus_block if customer else None,
            "latitude": to_float(customer.latitude) if customer else None,
            "longitude": to_float(customer.longitude) if customer else None,
        }
        if include_tracking
        else None,
    }

    if include_tracking:
        restaurant = (
            restaurantUser.objects.filter(restaurantName=order.restaurant_name)
            .first()
        )
        if not restaurant and order.customer and order.customer_id:
            # Fallback for older orders stored with email/username.
            restaurant = (
                restaurantUser.objects.filter(
                    email__in=[order.restaurant_name, f"{order.restaurant_name}@gmail.com"]
                )
                .first()
            )
        data["restaurant"] = (
            {
                "id": restaurant.pk,
                "name": restaurant.restaurantName,
                "address": restaurant.address,
                "campus_zone": restaurant.campus_zone,
                "campus_block": restaurant.campus_block,
                "latitude": to_float(restaurant.latitude),
                "longitude": to_float(restaurant.longitude),
            }
            if restaurant
            else None
        )
        data["driver"] = (
            {
                "id": delivery_profile.pk,
                "name": delivery_profile.name,
                "campus_zone": delivery_profile.campus_zone,
                "campus_block": delivery_profile.campus_block,
                "latitude": to_float(delivery_profile.latitude),
                "longitude": to_float(delivery_profile.longitude),
            }
            if delivery_profile
            else None
        )
        data["status_steps"] = [
            {"key": "PENDING", "label": "Order placed"},
            {"key": "CONFIRMED", "label": "Confirmed by restaurant"},
            {"key": "OUT_FOR_DELIVERY", "label": "Out for delivery"},
            {"key": "DELIVERED", "label": "Delivered"},
        ]
        data["current_step"] = {
            "PENDING": 0,
            "CONFIRMED": 1,
            "OUT_FOR_DELIVERY": 2,
            "DELIVERED": 3,
        }.get(order.status, 0)
    return data


def serialize_delivery_person(user: deliveryUser) -> dict:
    return {
        "id": user.pk,
        "name": user.name,
        "email": user.email,
        "address": user.address,
        "campus_zone": user.campus_zone,
        "campus_block": user.campus_block,
        "latitude": to_float(user.latitude),
        "longitude": to_float(user.longitude),
    }
