from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.db import transaction
from django.db.models import Q
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from customer.models import CU_CAMPUS_ZONES, CustomUser, Customer, customerUser
from delivery.models import deliveryUser
from restaurant.models import restaurantUser

from .serializers import get_user_role, serialize_user
from .utils import resolve_campus_coords, safe_send_mail


VALID_CAMPUS_ZONES = {z["zone"].lower(): z["zone"] for z in CU_CAMPUS_ZONES}


def _resolve_campus_zone(value):
    if value in (None, ""):
        return None
    raw = str(value).strip().lower()
    return VALID_CAMPUS_ZONES.get(raw)


def _error_response(errors, status_code=status.HTTP_400_BAD_REQUEST):
    if isinstance(errors, str):
        errors = {"detail": errors}
    return Response(errors, status=status_code)


def _token_response(user, message="Success"):
    token, _ = Token.objects.get_or_create(user=user)
    return Response(
        {
            "token": token.key,
            "user": serialize_user(user),
            "message": message,
        }
    )


class CustomerRegisterView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        data = request.data
        errors = {}
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        phone = str(data.get("phone", "")).strip()
        address = str(data.get("address", "")).strip()
        campus_block = str(data.get("campus_block", "")).strip()
        campus_zone = _resolve_campus_zone(data.get("campus_zone"))

        if not name:
            errors["name"] = "Name is required."
        if not email or "@" not in email:
            errors["email"] = "A valid email is required."
        if len(password) < 6:
            errors["password"] = "Password must be at least 6 characters."
        if not address:
            errors["address"] = "Hostel room or campus landmark is required."
        if not campus_block:
            errors["campus_block"] = "Campus block or hostel is required."
        if not campus_zone:
            errors["campus_zone"] = "Please choose a Chandigarh University campus zone."

        if errors:
            return _error_response(errors)

        if CustomUser.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).exists():
            return _error_response({"email": "An account with this email already exists."}, 409)

        lat, lng = resolve_campus_coords(campus_zone, campus_block)
        if data.get("latitude") is not None and data.get("longitude") is not None:
            lat = data.get("latitude")
            lng = data.get("longitude")

        customer = Customer.objects.create(
            name=name,
            address=address,
            phone_number=phone or "0000000000",
            email=email,
        )
        user = customerUser(
            username=email,
            email=email,
            name=name,
            campus_zone=campus_zone,
            campus_block=campus_block,
            address=address,
            latitude=lat,
            longitude=lng,
            is_user=True,
            customer=customer,
        )
        user.set_password(password)
        user.save()

        safe_send_mail(
            f"Welcome to InFOODsys CU, {name}!",
            f"Hi {name}, your Chandigarh University account is ready. Order from campus outlets now.",
            [email],
        )
        return _token_response(user, "Account created successfully.")


class RestaurantRegisterView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        data = request.data
        errors = {}
        restaurant_name = str(data.get("restaurantName", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        contact = str(data.get("restaurantContact", "")).strip()
        address = str(data.get("address", "")).strip()
        campus_block = str(data.get("campus_block", "")).strip()
        campus_zone = _resolve_campus_zone(data.get("campus_zone"))

        if not restaurant_name:
            errors["restaurantName"] = "Outlet name is required."
        if not email or "@" not in email:
            errors["email"] = "A valid email is required."
        if len(password) < 6:
            errors["password"] = "Password must be at least 6 characters."
        if not contact:
            errors["restaurantContact"] = "Contact number is required."
        if not address:
            errors["address"] = "Campus location details are required."
        if not campus_block:
            errors["campus_block"] = "Campus block is required."
        if not campus_zone:
            errors["campus_zone"] = "Please choose a Chandigarh University campus zone."

        if errors:
            return _error_response(errors)

        if CustomUser.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).exists():
            return _error_response({"email": "An account with this email already exists."}, 409)

        lat, lng = resolve_campus_coords(campus_zone, campus_block)
        if data.get("latitude") is not None and data.get("longitude") is not None:
            lat = data.get("latitude")
            lng = data.get("longitude")

        user = restaurantUser(
            username=email,
            email=email,
            restaurantName=restaurant_name,
            restaurantContact=contact,
            address=address,
            campus_zone=campus_zone,
            campus_block=campus_block,
            cuisines=str(data.get("cuisines", "")).strip(),
            opening_hours=str(data.get("opening_hours", "")).strip(),
            approx_cost=str(data.get("approx_cost", "")).strip(),
            latitude=lat,
            longitude=lng,
            is_restaurant=True,
        )
        user.set_password(password)
        user.save()

        safe_send_mail(
            f"Welcome to InFOODsys CU, {restaurant_name}!",
            "Your CU outlet account is ready. Add your campus menu and start receiving orders.",
            [email],
        )
        return _token_response(user, "Outlet account created successfully.")


class DeliveryRegisterView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        data = request.data
        errors = {}
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        address = str(data.get("address", "")).strip()
        campus_block = str(data.get("campus_block", "")).strip()
        campus_zone = _resolve_campus_zone(data.get("campus_zone"))

        if not name:
            errors["name"] = "Name is required."
        if not email or "@" not in email:
            errors["email"] = "A valid email is required."
        if len(password) < 6:
            errors["password"] = "Password must be at least 6 characters."
        if not address:
            errors["address"] = "Base campus spot is required."
        if not campus_block:
            errors["campus_block"] = "Campus block is required."
        if not campus_zone:
            errors["campus_zone"] = "Please choose a Chandigarh University campus zone."

        if errors:
            return _error_response(errors)

        if CustomUser.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).exists():
            return _error_response({"email": "An account with this email already exists."}, 409)

        lat, lng = resolve_campus_coords(campus_zone, campus_block)
        if data.get("latitude") is not None and data.get("longitude") is not None:
            lat = data.get("latitude")
            lng = data.get("longitude")

        user = deliveryUser(
            username=email,
            email=email,
            name=name,
            address=address,
            campus_zone=campus_zone,
            campus_block=campus_block,
            latitude=lat,
            longitude=lng,
            is_delivery=True,
        )
        user.set_password(password)
        user.save()

        safe_send_mail(
            f"Welcome to InFOODsys CU, {name}!",
            "Your CU campus delivery account is ready. Log in to view your deliveries.",
            [email],
        )
        return _token_response(user, "Delivery account created successfully.")


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get("email") or request.data.get("username") or "").strip()
        password = str(request.data.get("password") or "")
        expected_role = request.data.get("role")

        if not email or not password:
            return _error_response("Email and password are required.")

        user = authenticate(request, username=email, password=password)
        if user is None:
            # Username may differ from email for legacy accounts.
            candidate = CustomUser.objects.filter(email__iexact=email).first()
            if candidate:
                user = authenticate(request, username=candidate.username, password=password)

        if user is None:
            return _error_response("Invalid email or password.", 401)

        role = get_user_role(user)
        if expected_role and expected_role != role and not user.is_superuser:
            return _error_response(
                f"This account is registered as a {role}, not a {expected_role}.",
                403,
            )

        return _token_response(user, "Logged in successfully.")


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response({"message": "Logged out successfully."})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"user": serialize_user(request.user)})

    def patch(self, request):
        user = request.user
        data = request.data
        role = get_user_role(user)

        campus_zone = _resolve_campus_zone(data.get("campus_zone"))
        if "campus_zone" in data and data.get("campus_zone") and not campus_zone:
            return _error_response(
                {"campus_zone": "Please choose a valid Chandigarh University campus zone."}
            )

        if role == "customer":
            profile = user.customeruser
            for field in ("name", "address", "campus_block"):
                if field in data:
                    setattr(profile, field, str(data[field]).strip())
            if campus_zone:
                profile.campus_zone = campus_zone
            if "latitude" in data:
                profile.latitude = data["latitude"]
            if "longitude" in data:
                profile.longitude = data["longitude"]
            if ("campus_zone" in data or "campus_block" in data) and (
                "latitude" not in data and "longitude" not in data
            ):
                profile.latitude, profile.longitude = resolve_campus_coords(
                    profile.campus_zone, profile.campus_block
                )
            profile.save()
            if profile.customer_id:
                if "phone" in data:
                    profile.customer.phone_number = str(data["phone"]).strip()
                profile.customer.name = profile.name
                profile.customer.address = profile.address
                profile.customer.save()
        elif role == "restaurant":
            profile = user.restaurantuser
            for field in (
                "restaurantName",
                "address",
                "restaurantContact",
                "campus_block",
                "cuisines",
                "opening_hours",
                "approx_cost",
                "menu_summary",
            ):
                if field in data:
                    setattr(profile, field, str(data[field]).strip())
            if campus_zone:
                profile.campus_zone = campus_zone
            if ("campus_zone" in data or "campus_block" in data) and (
                "latitude" not in data and "longitude" not in data
            ):
                profile.latitude, profile.longitude = resolve_campus_coords(
                    profile.campus_zone, profile.campus_block
                )
            profile.save()
        elif role == "delivery":
            profile = user.deliveryuser
            for field in ("name", "address", "campus_block"):
                if field in data:
                    setattr(profile, field, str(data[field]).strip())
            if campus_zone:
                profile.campus_zone = campus_zone
            if "latitude" in data:
                profile.latitude = data["latitude"]
            if "longitude" in data:
                profile.longitude = data["longitude"]
            elif "campus_zone" in data or "campus_block" in data:
                profile.latitude, profile.longitude = resolve_campus_coords(
                    profile.campus_zone, profile.campus_block
                )
            profile.save()

        return Response({"user": serialize_user(user), "message": "Profile updated."})


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        user = CustomUser.objects.filter(email__iexact=email).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = request.build_absolute_uri(
                f"/reset-password?uid={uid}&token={token}"
            )
            safe_send_mail(
                "Reset your InFOODsys password",
                f"Use this link to reset your password: {reset_url}",
                [user.email],
            )
        return Response(
            {
                "message": "If an account exists for that email, a reset link has been sent."
            }
        )


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        uid = request.data.get("uid")
        token = request.data.get("token")
        new_password = str(request.data.get("password") or request.data.get("new_password") or "")
        if len(new_password) < 6:
            return _error_response({"password": "Password must be at least 6 characters."})
        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = CustomUser.objects.get(pk=user_id)
        except Exception:
            return _error_response({"detail": "Invalid reset link."})

        if not default_token_generator.check_token(user, token):
            return _error_response({"detail": "This reset link is invalid or has expired."})

        user.set_password(new_password)
        user.save()
        Token.objects.filter(user=user).delete()
        return Response({"message": "Password has been reset. You can now log in."})
