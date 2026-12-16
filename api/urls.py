from django.urls import path

from .auth_views import (
    CustomerRegisterView,
    DeliveryRegisterView,
    ForgotPasswordView,
    LoginView,
    LogoutView,
    MeView,
    ResetPasswordView,
    RestaurantRegisterView,
)
from .catalog_views import (
    CampusZonesView,
    FoodCategoriesView,
    FoodListView,
    RestaurantDetailView,
    RestaurantsListView,
)
from .customer_views import (
    ContactCreateView,
    CustomerOrderCancelView,
    CustomerOrderDetailView,
    CustomerOrderListCreateView,
    FeedbackCreateView,
)
from .delivery_views import (
    DeliveryDashboardView,
    DeliveryLocationUpdateView,
    DeliveryOrderStatusView,
)
from .restaurant_views import (
    RestaurantDashboardView,
    RestaurantMenuItemView,
    RestaurantOrderAssignView,
    RestaurantOrderDeleteView,
    RestaurantOrderStatusView,
    RestaurantToggleStockView,
)

urlpatterns = [
    # Auth
    path("auth/register/customer/", CustomerRegisterView.as_view(), name="v1-register-customer"),
    path("auth/register/restaurant/", RestaurantRegisterView.as_view(), name="v1-register-restaurant"),
    path("auth/register/delivery/", DeliveryRegisterView.as_view(), name="v1-register-delivery"),
    path("auth/login/", LoginView.as_view(), name="v1-login"),
    path("auth/logout/", LogoutView.as_view(), name="v1-logout"),
    path("auth/me/", MeView.as_view(), name="v1-me"),
    path("auth/forgot-password/", ForgotPasswordView.as_view(), name="v1-forgot-password"),
    path("auth/reset-password/", ResetPasswordView.as_view(), name="v1-reset-password"),
    # Campus Catalog (Chandigarh University, Gharuan)
    path("locations/zones/", CampusZonesView.as_view(), name="v1-campus-zones"),
    path("restaurants/", RestaurantsListView.as_view(), name="v1-restaurants"),
    path("restaurants/<int:pk>/", RestaurantDetailView.as_view(), name="v1-restaurant-detail"),
    path("foods/", FoodListView.as_view(), name="v1-foods"),
    path("foods/categories/", FoodCategoriesView.as_view(), name="v1-food-categories"),
    # Customer
    path("customer/orders/", CustomerOrderListCreateView.as_view(), name="v1-customer-orders"),
    path("customer/orders/<int:pk>/", CustomerOrderDetailView.as_view(), name="v1-customer-order-detail"),
    path("customer/orders/<int:pk>/cancel/", CustomerOrderCancelView.as_view(), name="v1-customer-order-cancel"),
    path("feedback/", FeedbackCreateView.as_view(), name="v1-feedback"),
    path("contact/", ContactCreateView.as_view(), name="v1-contact"),
    # Restaurant dashboard
    path("restaurant/dashboard/", RestaurantDashboardView.as_view(), name="v1-restaurant-dashboard"),
    path("restaurant/menu/", RestaurantMenuItemView.as_view(), name="v1-restaurant-menu"),
    path("restaurant/menu/<int:pk>/", RestaurantMenuItemView.as_view(), name="v1-restaurant-menu-item"),
    path("restaurant/menu/<int:pk>/toggle-stock/", RestaurantToggleStockView.as_view(), name="v1-restaurant-toggle-stock"),
    path("restaurant/orders/<int:pk>/status/", RestaurantOrderStatusView.as_view(), name="v1-restaurant-order-status"),
    path("restaurant/orders/<int:pk>/assign/", RestaurantOrderAssignView.as_view(), name="v1-restaurant-order-assign"),
    path("restaurant/orders/<int:pk>/", RestaurantOrderDeleteView.as_view(), name="v1-restaurant-order-delete"),
    # Delivery dashboard
    path("delivery/dashboard/", DeliveryDashboardView.as_view(), name="v1-delivery-dashboard"),
    path("delivery/orders/<int:pk>/status/", DeliveryOrderStatusView.as_view(), name="v1-delivery-order-status"),
    path("delivery/location/", DeliveryLocationUpdateView.as_view(), name="v1-delivery-location"),
]
