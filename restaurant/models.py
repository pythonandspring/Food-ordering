from django.db import models
from customer.models import CustomUser

class restaurantUser(CustomUser):
    restaurantName = models.CharField(max_length=120)
    campus_zone = models.CharField(max_length=80, default="CU Central Campus")
    campus_block = models.CharField(max_length=120, default="CU Campus")
    address = models.TextField()
    restaurantContact = models.CharField(max_length=80, blank=True, default="")
    cuisines = models.CharField(max_length=255, blank=True, default="")
    opening_hours = models.CharField(max_length=160, blank=True, default="")
    rating = models.DecimalField(max_digits=3, decimal_places=1, null=True, blank=True)
    review_count = models.PositiveIntegerField(default=0)
    approx_cost = models.CharField(max_length=80, blank=True, default="")
    listing_source = models.CharField(max_length=160, blank=True, default="")
    menu_summary = models.TextField(blank=True, default="")
    is_menu_verified = models.BooleanField(default=False)
    is_takeaway_only = models.BooleanField(default=False)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    def __str__(self):
        return f"{self.restaurantName} ({self.campus_block})"

class foodItems(models.Model):
    name = models.CharField(max_length=255) # Name of the food item
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True) # Null when directory lacks verified price
    image = models.ImageField(upload_to='images/', blank=True, null=True) # Image of the food item
    category = models.CharField(max_length=255, default="Campus Specials")  # Category of the food item
    description = models.CharField(max_length=255, blank=True, default="")
    is_price_verified = models.BooleanField(default=False)
    restaurantName = models.ForeignKey(restaurantUser, related_name='food_items', on_delete=models.CASCADE)
    is_out_of_stock = models.BooleanField(default=False)

class Restaurant(models.Model):
    name = models.CharField(max_length=100)
    address = models.CharField(max_length=255, default="Unknown Address")
    phone_number = models.CharField(max_length=15, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)

class Cart(models.Model):
    number_of_products = models.IntegerField()
    product1 = models.CharField(max_length=100, null=True, blank=True)
    product2 = models.CharField(max_length=100, null=True, blank=True)
    product3 = models.CharField(max_length=100, null=True, blank=True)
    price = models.FloatField()
    total = models.FloatField()

    def __str__(self):
        return str(self.id)

class Product(models.Model):
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=100)
    subcategory = models.CharField(max_length=100)

    def __str__(self):
        return str(self.id)

class Payment(models.Model):
    customer_id = models.CharField(max_length=100)
    name = models.CharField(max_length=100)
    card_type = models.CharField(max_length=50)
    card_no = models.CharField(max_length=20)
    def __str__(self):
        return self.name

