from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.authtoken.views import obtain_auth_token
from rest_framework.routers import DefaultRouter

from .views import CommentViewSet, FeedbackViewSet
from customer.api.views import *
from delivery.api.views import *
from restaurant.api.views import *

router = DefaultRouter()
router.register(r"comments", CommentViewSet)
router.register(r"contact", ContactViewSet)
router.register(r"delivery-users", DeliveryUserViewSet)
router.register(r"feedback", FeedbackViewSet, basename="feedback")
router.register(r"delivery-locations", DeliveryPersonLocationViewSet, basename="deliverypersonlocation")
router.register(r"customer", CustomerUserViewSet, basename="customeruser_unique1")
router.register(r"restaurantusers", RestaurantUserViewSet)
router.register(r"foodItems", FoodItemsViewSet)
router.register(r"order", OrderViewSet)

urlpatterns = [
    path("", include(router.urls)),
    path("token/", obtain_auth_token, name="api_token_auth"),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("swagger/", SpectacularSwaggerView.as_view(url_name="schema"), name="schema-swagger-ui"),
]
