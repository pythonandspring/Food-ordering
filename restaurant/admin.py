from django.contrib import admin
from restaurant.models import restaurantUser, foodItems


class RestaurantAdmin(admin.ModelAdmin):
    list_display = ['restaurantName', 'campus_zone', 'campus_block', 'rating', 'restaurantContact', 'email']
    list_filter = ['campus_zone', 'is_menu_verified', 'is_takeaway_only']
    search_fields = ['restaurantName', 'campus_block', 'cuisines', 'address']


admin.site.register(restaurantUser, RestaurantAdmin)


class FoodItemsAdmin(admin.ModelAdmin):
    list_display = ['name', 'price', 'is_price_verified', 'category', 'restaurantName', 'is_out_of_stock']
    list_filter = ['category', 'is_price_verified', 'is_out_of_stock']
    search_fields = ['name', 'restaurantName__restaurantName']


admin.site.register(foodItems, FoodItemsAdmin)
