import re
from django.core.exceptions import ValidationError
from django.db import models
from django.contrib.auth.models import AbstractUser


CU_CAMPUS_COORDS = (30.7688, 76.5754)

CU_CAMPUS_ZONES = [
    {
        "zone": "D6 & South Campus",
        "description": "D6 Block, Star Building, South Campus & Gate 5",
        "blocks": [
            "D6 Block / Star Building",
            "D6 / South Block",
            "D6 / Pink Food Van",
            "Library, D6 / Star Building",
            "D6 Block, South Campus",
            "Gate 5 / South Campus",
            "South Campus, CU",
        ],
        "lat": 30.7676,
        "lng": 76.5742,
    },
    {
        "zone": "C1 & Food Courts",
        "description": "Major food-court blocks across C1 and Block 15",
        "blocks": [
            "C1 Block",
            "Block 15",
        ],
        "lat": 30.7695,
        "lng": 76.5758,
    },
    {
        "zone": "Academic & Main Gate",
        "description": "Block 2 University Path, Block B4/B5 and D1–D2",
        "blocks": [
            "Block 2 / University Path",
            "Block B4 & D1/D2",
            "Block B5",
        ],
        "lat": 30.7704,
        "lng": 76.5767,
    },
    {
        "zone": "CU Shops & Kiosks",
        "description": "Campus retail kiosks and numbered shops",
        "blocks": [
            "Shop No. 01, CU Campus",
            "Shop/Kiosk 02, Ground Floor",
            "Shop No. 10, CU Campus",
        ],
        "lat": 30.7691,
        "lng": 76.5748,
    },
    {
        "zone": "Hostels & Gate 4",
        "description": "Zakir Boys Hostel, student hostels and Gate No. 4",
        "blocks": [
            "Tower B, Zakir Boys Hostel",
            "Gate No. 4",
            "Zakir Boys Hostel",
            "Sukhna Girls Hostel",
            "Govind / Shivalik Hostels",
        ],
        "lat": 30.7712,
        "lng": 76.5734,
    },
    {
        "zone": "CU Central Campus",
        "description": "Central CU eating joints and Student Services outlets",
        "blocks": [
            "CU Food Area",
            "CU Campus (Block Unspecified)",
            "CU Campus (Food Tour)",
            "CU Campus (Food Guide)",
            "CU Campus (Food Tour / Blog)",
        ],
        "lat": 30.7688,
        "lng": 76.5754,
    },
]


class CustomUser(AbstractUser):
    is_user = models.BooleanField(default=False)
    is_restaurant = models.BooleanField(default=False)
    is_delivery = models.BooleanField(default=False)

class customerUser(CustomUser):
    name = models.CharField(max_length=80)
    campus_zone = models.CharField(max_length=80, default="Hostels & Gate 4")
    campus_block = models.CharField(max_length=120, default="CU Campus")
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    address = models.CharField(max_length=255)
    customer = models.OneToOneField('Customer', on_delete=models.CASCADE, null=True, blank=True)

    def __str__(self):
        return f"{self.name} - {self.campus_block} ({self.campus_zone})"
    
class Contact(models.Model):
    name = models.CharField(max_length=200)
    email = models.EmailField()
    subject = models.TextField()

    def __str__(self):
        return self.name
    
class Customer(models.Model):
    name = models.CharField(max_length=100)
    address = models.CharField(max_length=255)
    phone_number = models.CharField(max_length=15)
    email = models.EmailField()
    password = models.CharField(max_length=255, default=1)  # Add password field

    def __str__(self):
        return self.name
    
    def clean(self):
        # Validate phone number
        if not re.match(r'^\d{10,15}$', self.phone_number):
            raise ValidationError('Phone number must be between 10 and 15 digits.')
    
    def view_menu(self):
        pass

    def make_payment(self):
        pass

    def add_to_cart(self):
        pass

    def delete_from_cart(self):
        pass

class Order(models.Model):
    customer = models.ForeignKey(customerUser, on_delete=models.CASCADE, related_name='orders')
    item = models.TextField()
    quantity = models.IntegerField()
    category = models.CharField(max_length=255)
    sum_of_price = models.DecimalField(max_digits=10, decimal_places=2)
    order_no = models.CharField(max_length=20, unique=True)
    status = models.CharField(max_length=20, choices=[
        ('PENDING', 'Pending'),
        ('CONFIRMED', 'Confirmed'),
        ('OUT_FOR_DELIVERY', 'Out for Delivery'),
        ('DELIVERED', 'Delivered'),
        ('CANCELLED', 'Cancelled')
    ], default='PENDING')
    delivery_person = models.CharField(max_length=100, null=True, blank=True)
    
    restaurant_name = models.CharField(max_length=120)
    comments = models.TextField(null=True, blank=True)
    date_time = models.DateTimeField(auto_now_add=True)

    @property
    def get_status_choices(self):
        return self._meta.get_field('status').choices

    @staticmethod
    def get_orders_for_restaurant(restaurant_name):
        return Order.objects.filter(restaurant_name=restaurant_name)

    @staticmethod
    def get_orders_for_delivery_person(delivery_person_name):
        return Order.objects.filter(delivery_person=delivery_person_name)

    def __str__(self):
        return f"Order {self.order_no} - {self.customer.name}"
