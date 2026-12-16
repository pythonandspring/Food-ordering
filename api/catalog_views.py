from django.core.paginator import Paginator
from django.db.models import Count, F, Q
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from customer.models import CU_CAMPUS_ZONES
from restaurant.models import foodItems, restaurantUser

from .serializers import serialize_food, serialize_restaurant


def _paginate(request, queryset, serializer, default_size=12, max_size=60):
    try:
        page_size = int(request.query_params.get("page_size", default_size))
    except (TypeError, ValueError):
        page_size = default_size
    page_size = max(1, min(page_size, max_size))
    paginator = Paginator(queryset, page_size)
    page_obj = paginator.get_page(request.query_params.get("page", 1))
    return {
        "count": paginator.count,
        "page": page_obj.number,
        "pages": paginator.num_pages,
        "page_size": page_size,
        "results": [serializer(obj) for obj in page_obj.object_list],
    }


class CampusZonesView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        counts = dict(
            restaurantUser.objects.filter(is_restaurant=True)
            .values_list("campus_zone")
            .annotate(total=Count("id"))
        )
        payload = []
        for entry in CU_CAMPUS_ZONES:
            payload.append(
                {
                    "id": entry["zone"],
                    "name": entry["zone"],
                    "description": entry["description"],
                    "blocks": entry["blocks"],
                    "lat": entry["lat"],
                    "lng": entry["lng"],
                    "outlet_count": counts.get(entry["zone"], 0),
                }
            )
        return Response(payload)


class RestaurantsListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = (
            restaurantUser.objects.prefetch_related("food_items")
            .annotate(
                menu_count=Count("food_items"),
                priced_count=Count(
                    "food_items",
                    filter=Q(food_items__price__isnull=False, food_items__is_out_of_stock=False),
                ),
            )
            .filter(is_restaurant=True)
        )
        zone = request.query_params.get("zone")
        block = request.query_params.get("block")
        search = request.query_params.get("search")
        orderable = request.query_params.get("orderable")

        if zone and zone.lower() != "all":
            qs = qs.filter(campus_zone__iexact=zone)
        if block:
            qs = qs.filter(campus_block__icontains=block)
        if orderable in {"1", "true", "True"}:
            qs = qs.filter(priced_count__gt=0)
        if search:
            qs = qs.filter(
                Q(restaurantName__icontains=search)
                | Q(campus_block__icontains=search)
                | Q(campus_zone__icontains=search)
                | Q(cuisines__icontains=search)
                | Q(address__icontains=search)
                | Q(menu_summary__icontains=search)
                | Q(food_items__name__icontains=search)
            ).distinct()

        ordering = request.query_params.get("ordering", "featured")
        if ordering == "name":
            qs = qs.order_by("restaurantName")
        elif ordering == "rating":
            qs = qs.order_by(F("rating").desc(nulls_last=True), "-review_count", "restaurantName")
        else:
            qs = qs.order_by(
                "-is_menu_verified",
                "-priced_count",
                F("rating").desc(nulls_last=True),
                "-review_count",
                "restaurantName",
            )
        return Response(_paginate(request, qs, serialize_restaurant, default_size=12))


class RestaurantDetailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        restaurant = (
            restaurantUser.objects.prefetch_related("food_items")
            .filter(pk=pk, is_restaurant=True)
            .first()
        )
        if not restaurant:
            return Response({"detail": "Outlet not found."}, status=404)
        return Response(serialize_restaurant(restaurant, include_menu=True))


class FoodListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = foodItems.objects.select_related("restaurantName").filter(
            restaurantName__is_restaurant=True
        )
        params = request.query_params

        zone = params.get("zone")
        if zone and zone.lower() != "all":
            qs = qs.filter(restaurantName__campus_zone__iexact=zone)

        block = params.get("block")
        if block:
            qs = qs.filter(restaurantName__campus_block__icontains=block)

        restaurant = params.get("restaurant")
        if restaurant:
            if str(restaurant).isdigit():
                qs = qs.filter(restaurantName_id=int(restaurant))
            else:
                qs = qs.filter(restaurantName__restaurantName__iexact=restaurant)

        category = params.get("category")
        if category and category.lower() != "all":
            qs = qs.filter(category__iexact=category)

        search = params.get("search") or params.get("q")
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(category__icontains=search)
                | Q(description__icontains=search)
                | Q(restaurantName__restaurantName__icontains=search)
                | Q(restaurantName__campus_block__icontains=search)
            )

        if params.get("available") in {"1", "true", "True"}:
            qs = qs.filter(is_out_of_stock=False)
        if params.get("priced_only") in {"1", "true", "True"}:
            qs = qs.filter(price__isnull=False)

        ordering = params.get("ordering", "featured")
        if ordering == "price_asc":
            qs = qs.order_by(F("price").asc(nulls_last=True), "name")
        elif ordering == "price_desc":
            qs = qs.order_by(F("price").desc(nulls_last=True), "name")
        elif ordering == "name":
            qs = qs.order_by("name")
        else:
            qs = qs.order_by(
                "-is_price_verified",
                F("price").asc(nulls_last=True),
                "-id",
            )

        return Response(_paginate(request, qs, serialize_food, default_size=12))


class FoodCategoriesView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        categories = (
            foodItems.objects.exclude(category__isnull=True)
            .exclude(category="")
            .exclude(category__iexact="none")
            .values_list("category", flat=True)
            .order_by("category")
            .distinct()
        )
        return Response(list(categories))
