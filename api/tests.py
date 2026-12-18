"""Tests for the versioned REST API used by the React frontend."""

import shutil
import tempfile
from unittest.mock import patch

from django.contrib.auth.tokens import default_token_generator
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APIClient

from customer.models import Contact, CustomUser, Order, customerUser
from delivery.models import deliveryUser
from ordering.models import Feedback
from restaurant.models import foodItems, restaurantUser

TINY_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01"
    b"\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)


class TempMediaMixin:
    """Keep uploaded test images out of the real media directory."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._media_dir = tempfile.mkdtemp(prefix="infoodsys-test-media-")
        cls._media_override = override_settings(MEDIA_ROOT=cls._media_dir)
        cls._media_override.enable()

    @classmethod
    def tearDownClass(cls):
        cls._media_override.disable()
        shutil.rmtree(cls._media_dir, ignore_errors=True)
        super().tearDownClass()


class BaseAPITestCase(TempMediaMixin, TestCase):
    def setUp(self):
        self.customer_profile = customerUser.objects.create(
            username="cust@example.com",
            email="cust@example.com",
            name="Test Customer",
            campus_zone="Hostels & Gate 4",
            campus_block="Zakir Boys Hostel",
            address="Tower B, Room 312, CU",
            is_user=True,
            latitude=30.7712,
            longitude=76.5734,
        )
        self.customer_profile.set_password("secret123")
        self.customer_profile.save()

        self.restaurant_profile = restaurantUser.objects.create(
            username="rest@example.com",
            email="rest@example.com",
            password="x",
            restaurantName="Test Kitchen",
            address="D6 Block, South Campus, CU",
            restaurantContact="+919876543210",
            campus_zone="D6 & South Campus",
            campus_block="D6 Block / Star Building",
            cuisines="South Indian, Fast Food",
            rating="4.8",
            review_count=42,
            is_menu_verified=True,
            is_restaurant=True,
            latitude=30.7676,
            longitude=76.5742,
        )
        self.restaurant_profile.set_password("secret123")
        self.restaurant_profile.save()

        self.delivery_profile = deliveryUser.objects.create(
            username="rider@example.com",
            email="rider@example.com",
            password="x",
            name="Test Rider",
            address="Main Gate, CU",
            campus_zone="CU Central Campus",
            campus_block="CU Food Area",
            is_delivery=True,
            latitude=30.7688,
            longitude=76.5754,
        )
        self.delivery_profile.set_password("secret123")
        self.delivery_profile.save()

        self.food = foodItems.objects.create(
            name="Masala Dosa",
            price="120.00",
            category="South Indian",
            restaurantName=self.restaurant_profile,
            image=SimpleUploadedFile("dosa.png", TINY_PNG, content_type="image/png"),
        )

        self.client = APIClient()

    def login(self, email, password="secret123"):
        response = self.client.post(
            "/api/v1/auth/login/", {"email": email, "password": password}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {response.data['token']}")
        return response.data

    def logout(self):
        self.client.credentials()


class AuthAPITests(BaseAPITestCase):
    def test_login_all_roles(self):
        customer = self.login("cust@example.com")
        self.assertEqual(customer["user"]["role"], "customer")
        self.assertEqual(customer["user"]["name"], "Test Customer")
        self.logout()

        restaurant = self.login("rest@example.com")
        self.assertEqual(restaurant["user"]["role"], "restaurant")
        self.assertEqual(restaurant["user"]["restaurantName"], "Test Kitchen")
        self.logout()

        delivery = self.login("rider@example.com")
        self.assertEqual(delivery["user"]["role"], "delivery")
        self.assertEqual(delivery["user"]["name"], "Test Rider")

    def test_login_rejects_wrong_role_and_bad_password(self):
        response = self.client.post(
            "/api/v1/auth/login/",
            {"email": "cust@example.com", "password": "secret123", "role": "restaurant"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

        response = self.client.post(
            "/api/v1/auth/login/",
            {"email": "cust@example.com", "password": "wrong", "role": "customer"},
            format="json",
        )
        self.assertEqual(response.status_code, 401)

    def test_register_customer_restaurant_delivery(self):
        response = self.client.post(
            "/api/v1/auth/register/customer/",
            {
                "name": "New Customer",
                "email": "new@example.com",
                "password": "secret123",
                "phone": "9876543210",
                "address": "Tower B, Room 12",
                "campus_zone": "Hostels & Gate 4",
                "campus_block": "Zakir Boys Hostel",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["user"]["role"], "customer")
        self.assertEqual(response.data["user"]["campus_zone"], "Hostels & Gate 4")
        self.assertTrue(CustomUser.objects.filter(email="new@example.com").exists())

        response = self.client.post(
            "/api/v1/auth/register/restaurant/",
            {
                "restaurantName": "Fresh Bites CU",
                "email": "fresh@example.com",
                "password": "secret123",
                "restaurantContact": "+919876543210",
                "address": "Ground Floor, C1",
                "campus_zone": "C1 & Food Courts",
                "campus_block": "C1 Block",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["user"]["role"], "restaurant")

        response = self.client.post(
            "/api/v1/auth/register/delivery/",
            {
                "name": "New Rider",
                "email": "rider2@example.com",
                "password": "secret123",
                "address": "Main Gate",
                "campus_zone": "Academic & Main Gate",
                "campus_block": "Block 2 / University Path",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["user"]["role"], "delivery")

        outside = self.client.post(
            "/api/v1/auth/register/customer/",
            {
                "name": "External User",
                "email": "outside@example.com",
                "password": "secret123",
                "address": "Outside CU",
                "campus_zone": "Chennai",
                "campus_block": "Anna Nagar",
            },
            format="json",
        )
        self.assertEqual(outside.status_code, 400)

        duplicate = self.client.post(
            "/api/v1/auth/register/customer/",
            {
                "name": "Duplicate",
                "email": "new@example.com",
                "password": "secret123",
                "address": "Tower B",
                "campus_zone": "Hostels & Gate 4",
                "campus_block": "Zakir Boys Hostel",
            },
            format="json",
        )
        self.assertEqual(duplicate.status_code, 409)

    def test_me_and_profile_update(self):
        self.login("cust@example.com")
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["user"]["email"], "cust@example.com")

        response = self.client.patch(
            "/api/v1/auth/me/",
            {
                "name": "Updated Name",
                "campus_zone": "D6 & South Campus",
                "campus_block": "D6 Block / Star Building",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["user"]["name"], "Updated Name")
        self.assertEqual(response.data["user"]["campus_block"], "D6 Block / Star Building")

    def test_forgot_and_reset_password(self):
        response = self.client.post(
            "/api/v1/auth/forgot-password/", {"email": "cust@example.com"}, format="json"
        )
        self.assertEqual(response.status_code, 200)

        uid = urlsafe_base64_encode(force_bytes(self.customer_profile.pk))
        token = default_token_generator.make_token(self.customer_profile)
        response = self.client.post(
            "/api/v1/auth/reset-password/",
            {"uid": uid, "token": token, "password": "brandnew123"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)

        self.client.credentials()
        response = self.client.post(
            "/api/v1/auth/login/",
            {"email": "cust@example.com", "password": "brandnew123"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

    def test_logout_invalidates_token(self):
        self.login("cust@example.com")
        response = self.client.post("/api/v1/auth/logout/")
        self.assertEqual(response.status_code, 200)
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 401)


class CatalogAPITests(BaseAPITestCase):
    def test_campus_zones_endpoint(self):
        response = self.client.get("/api/v1/locations/zones/")
        self.assertEqual(response.status_code, 200)
        zone_names = [z["name"] for z in response.data]
        self.assertIn("D6 & South Campus", zone_names)
        self.assertIn("Hostels & Gate 4", zone_names)
        self.assertEqual(self.client.get("/api/v1/locations/states/").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/locations/cities/").status_code, 404)

    def test_foods_listing_search_filter_sort(self):
        response = self.client.get("/api/v1/foods/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["name"], "Masala Dosa")
        self.assertEqual(response.data["results"][0]["restaurant_name"], "Test Kitchen")

        response = self.client.get("/api/v1/foods/?search=biryani")
        self.assertEqual(response.data["count"], 0)

        response = self.client.get("/api/v1/foods/?category=South Indian&ordering=price_asc")
        self.assertEqual(response.data["count"], 1)

        response = self.client.get("/api/v1/foods/categories/")
        self.assertEqual(response.data, ["South Indian"])

    def test_restaurants_listing_and_detail(self):
        response = self.client.get("/api/v1/restaurants/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["food_count"], 1)

        response = self.client.get(f"/api/v1/restaurants/{self.restaurant_profile.pk}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["menu"]), 1)


class CustomerOrderFlowTests(BaseAPITestCase):
    def test_place_order_detail_and_cancel(self):
        self.login("cust@example.com")
        response = self.client.post(
            "/api/v1/customer/orders/",
            {"items": [{"food_id": self.food.id, "quantity": 2}], "note": "Extra spicy"},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        order = response.data["orders"][0]
        self.assertEqual(order["status"], "PENDING")
        self.assertEqual(order["sum_of_price"], 240.0)
        self.assertIn("Masala Dosa (x2)", order["item"])
        self.assertEqual(order["restaurant"]["name"], "Test Kitchen")

        response = self.client.get("/api/v1/customer/orders/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)

        response = self.client.get(f"/api/v1/customer/orders/{order['id']}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["current_step"], 0)
        self.assertEqual(len(response.data["status_steps"]), 4)

        response = self.client.post(f"/api/v1/customer/orders/{order['id']}/cancel/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["order"]["status"], "CANCELLED")

        response = self.client.post(f"/api/v1/customer/orders/{order['id']}/cancel/")
        self.assertEqual(response.status_code, 400)

    def test_cannot_order_out_of_stock_item_or_empty_cart(self):
        self.login("cust@example.com")
        response = self.client.post("/api/v1/customer/orders/", {"items": []}, format="json")
        self.assertEqual(response.status_code, 400)

        self.food.is_out_of_stock = True
        self.food.save()
        response = self.client.post(
            "/api/v1/customer/orders/",
            {"items": [{"food_id": self.food.id, "quantity": 1}]},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("out of stock", response.data["detail"])

    def test_order_groups_items_by_restaurant(self):
        other_restaurant = restaurantUser.objects.create(
            username="other@example.com",
            email="other@example.com",
            password="x",
            restaurantName="Other Kitchen",
            address="Other Block",
            restaurantContact="+919876543211",
            campus_zone="C1 & Food Courts",
            campus_block="C1 Block",
            is_restaurant=True,
        )
        other_food = foodItems.objects.create(
            name="Veg Biryani",
            price="180.00",
            category="Biryani",
            restaurantName=other_restaurant,
            image=SimpleUploadedFile("biryani.png", TINY_PNG, content_type="image/png"),
        )
        self.login("cust@example.com")
        response = self.client.post(
            "/api/v1/customer/orders/",
            {
                "items": [
                    {"food_id": self.food.id, "quantity": 1},
                    {"food_id": other_food.id, "quantity": 2},
                ]
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.data["orders"]), 2)

        unpriced = foodItems.objects.create(
            name="Unlisted Counter Special",
            price=None,
            category="Snacks",
            restaurantName=other_restaurant,
            is_price_verified=False,
        )
        unpriced_res = self.client.post(
            "/api/v1/customer/orders/",
            {"items": [{"food_id": unpriced.id, "quantity": 1}]},
            format="json",
        )
        self.assertEqual(unpriced_res.status_code, 400)
        self.assertIn("not listed", unpriced_res.data["detail"])

    def test_long_multi_item_order_exceeding_100_chars(self):
        extra_foods = [
            foodItems.objects.create(
                name=f"Chef Special Signature Biryani Platter Extra Long Dish {i}",
                price="199.00",
                category="Specialties",
                restaurantName=self.restaurant_profile,
                image=SimpleUploadedFile(f"f{i}.png", TINY_PNG, content_type="image/png"),
            )
            for i in range(3)
        ]
        self.login("cust@example.com")
        response = self.client.post(
            "/api/v1/customer/orders/",
            {"items": [{"food_id": f.id, "quantity": 1} for f in extra_foods]},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertGreater(len(response.data["orders"][0]["item"]), 100)

    def test_feedback_and_contact(self):
        self.login("cust@example.com")
        response = self.client.post(
            "/api/v1/feedback/", {"stars": 5, "comments": "Loved it!"}, format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Feedback.objects.count(), 1)

        response = self.client.post(
            "/api/v1/contact/",
            {"name": "Jane", "email": "jane@example.com", "subject": "Hello"},
            format="json",
            HTTP_AUTHORIZATION="",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Contact.objects.count(), 1)


class RestaurantDashboardTests(BaseAPITestCase):
    def setUp(self):
        super().setUp()
        self.order = Order.objects.create(
            customer=self.customer_profile,
            item="Masala Dosa (x1)",
            quantity=1,
            category="South Indian",
            sum_of_price="120.00",
            order_no="ORDER00001",
            restaurant_name="Test Kitchen",
        )

    def test_dashboard_stats(self):
        self.login("rest@example.com")
        response = self.client.get("/api/v1/restaurant/dashboard/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["stats"]["total_orders"], 1)
        self.assertEqual(response.data["stats"]["total_menu_items"], 1)
        self.assertEqual(response.data["menu"][0]["name"], "Masala Dosa")
        self.assertEqual(len(response.data["delivery_persons"]), 1)

    def test_customer_cannot_access_restaurant_dashboard(self):
        self.login("cust@example.com")
        response = self.client.get("/api/v1/restaurant/dashboard/")
        self.assertEqual(response.status_code, 403)

    def test_menu_crud_and_stock_toggle(self):
        self.login("rest@example.com")
        image = SimpleUploadedFile("new.png", TINY_PNG, content_type="image/png")
        response = self.client.post(
            "/api/v1/restaurant/menu/",
            {"name": "Paneer Tikka", "price": "220", "category": "Starters", "image": image},
            format="multipart",
        )
        self.assertEqual(response.status_code, 201, response.data)
        item_id = response.data["id"]

        response = self.client.patch(
            f"/api/v1/restaurant/menu/{item_id}/",
            {"name": "Grilled Paneer Tikka", "price": "240"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["name"], "Grilled Paneer Tikka")
        self.assertEqual(response.data["price"], 240.0)

        response = self.client.post(f"/api/v1/restaurant/menu/{item_id}/toggle-stock/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["is_out_of_stock"])

        response = self.client.delete(f"/api/v1/restaurant/menu/{item_id}/")
        self.assertEqual(response.status_code, 204)
        self.assertFalse(foodItems.objects.filter(pk=item_id).exists())

    def test_order_status_assign_and_delete(self):
        self.login("rest@example.com")
        response = self.client.patch(
            f"/api/v1/restaurant/orders/{self.order.id}/status/",
            {"status": "CONFIRMED"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "CONFIRMED")

        response = self.client.post(
            f"/api/v1/restaurant/orders/{self.order.id}/assign/",
            {"delivery_user_id": self.delivery_profile.pk},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.delivery_person, "Test Rider")

        response = self.client.delete(f"/api/v1/restaurant/orders/{self.order.id}/")
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Order.objects.filter(pk=self.order.id).exists())


class DeliveryDashboardTests(BaseAPITestCase):
    def setUp(self):
        super().setUp()
        self.order = Order.objects.create(
            customer=self.customer_profile,
            item="Masala Dosa (x1)",
            quantity=1,
            category="South Indian",
            sum_of_price="120.00",
            order_no="ORDER00002",
            restaurant_name="Test Kitchen",
            delivery_person="Test Rider",
            status="CONFIRMED",
        )

    def test_dashboard_and_status_flow(self):
        self.login("rider@example.com")
        response = self.client.get("/api/v1/delivery/dashboard/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["stats"]["active"], 1)
        self.assertEqual(response.data["orders"][0]["order_no"], "ORDER00002")

        response = self.client.patch(
            f"/api/v1/delivery/orders/{self.order.id}/status/",
            {"status": "OUT_FOR_DELIVERY"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["order"]["status"], "OUT_FOR_DELIVERY")

        response = self.client.patch(
            f"/api/v1/delivery/orders/{self.order.id}/status/",
            {"status": "DELIVERED"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "DELIVERED")

    def test_location_update(self):
        self.login("rider@example.com")
        response = self.client.post(
            "/api/v1/delivery/location/",
            {"latitude": 13.05, "longitude": 80.25},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.delivery_profile.refresh_from_db()
        self.assertAlmostEqual(float(self.delivery_profile.latitude), 13.05, places=4)

        response = self.client.post(
            "/api/v1/delivery/location/", {"latitude": "abc", "longitude": 80}, format="json"
        )
        self.assertEqual(response.status_code, 400)


class FrontendServingTests(TestCase):
    def test_health_endpoint_works_for_render_probes(self):
        response = self.client.get("/health", HTTP_HOST="10.0.0.1:10000")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_spa_route_serves_react_shell(self):
        response = self.client.get("/browse")
        self.assertEqual(response.status_code, 200)
        content = b"".join(response.streaming_content) if response.streaming else response.content
        self.assertIn(b'<div id="root"></div>', content)

    def test_unknown_api_route_is_not_html(self):
        response = self.client.get("/api/v1/does-not-exist/")
        self.assertEqual(response.status_code, 404)


class SeedDemoCommandTests(TempMediaMixin, TestCase):
    def test_seed_demo_reset_populates_all_cu_outlets_and_fields(self):
        call_command("seed_demo", reset=True)
        outlets = restaurantUser.objects.filter(is_restaurant=True)
        self.assertEqual(outlets.count(), 31)
        self.assertEqual(outlets.filter(rating__isnull=True).count(), 0)
        self.assertEqual(outlets.filter(review_count=0).count(), 0)
        self.assertEqual(outlets.filter(approx_cost="").count(), 0)
        self.assertEqual(outlets.filter(opening_hours="").count(), 0)
        self.assertEqual(outlets.filter(restaurantContact="").count(), 0)
        self.assertTrue(
            outlets.filter(restaurantName="Anjali Cafe and Restaurant").exists()
        )
        self.assertEqual(foodItems.objects.filter(price__isnull=True).count(), 0)
        self.assertEqual(foodItems.objects.filter(image="").count(), 0)
        self.assertGreaterEqual(foodItems.objects.count(), 120)
        self.assertEqual(customerUser.objects.count(), 3)
        self.assertEqual(deliveryUser.objects.count(), 3)
        self.assertEqual(Order.objects.count(), 6)
        verified_items = foodItems.objects.filter(
            restaurantName__restaurantName="Anjali Cafe and Restaurant",
            is_price_verified=True,
        )
        self.assertEqual(verified_items.count(), 5)
