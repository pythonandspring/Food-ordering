from django.db import models
from datetime import date, timedelta
from customer.models import CustomUser

class deliveryUser(CustomUser):
    name = models.CharField(max_length=80)
    campus_zone = models.CharField(max_length=80, default="CU Central Campus")
    campus_block = models.CharField(max_length=120, default="CU Campus")
    address = models.TextField()
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    def __str__(self):
        return self.name  # Use name for display

class Feedback(models.Model):
    stars = models.IntegerField()
    comments = models.TextField()

class Contact(models.Model):
    name = models.CharField(max_length=200)
    email = models.EmailField()
    subject = models.TextField()

    def __str__(self):
        return self.name

class DeliveryPerson(models.Model):
    DELIVERY_STATUS_CHOICES = [
        ('active', 'Active'),
        ('inactive', 'Inactive'),
        ('on-duty', 'On Duty'),
        ('off-duty', 'Off Duty'),
        ('delivering', 'Delivering'),
    ]

    first_name = models.CharField(max_length=255)
    last_name = models.CharField(max_length=255)
    email = models.EmailField(unique=True)
    phone_number = models.CharField(max_length=20)
    vehicle_type = models.CharField(max_length=50, blank=True, null=True)
    license_number = models.CharField(max_length=50, blank=True, null=True)
    status = models.CharField(max_length=10, choices=DELIVERY_STATUS_CHOICES, default='inactive')
    current_location = models.CharField(max_length=255, blank=True, null=True)
    rating = models.DecimalField(max_digits=3, decimal_places=2, blank=True, null=True)
    date_joined = models.DateTimeField(auto_now_add=True)
    available_for_delivery = models.BooleanField(default=True)
    bank_account_details = models.CharField(max_length=255, blank=True, null=True)
    address = models.CharField(max_length=255, blank=True, null=True)
    profile_picture_url = models.URLField(blank=True, null=True)
    emergency_contact_name = models.CharField(max_length=255, blank=True, null=True)
    emergency_contact_phone = models.CharField(max_length=20, blank=True, null=True)
    vehicle_registration_date = models.DateField(blank=True, null=True)
    last_login = models.DateTimeField(blank=True, null=True)
    note = models.TextField(blank=True, null=True)

    def __str__(self):
        return f'{self.first_name} {self.last_name}'

class DeliveryPersonLocation(models.Model):
    delivery_person = models.OneToOneField(DeliveryPerson, on_delete=models.CASCADE)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    last_updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Location for {self.delivery_person.first_name} {self.delivery_person.last_name}"
