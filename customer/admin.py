from django.contrib import admin
from customer.models import customerUser, Contact, Order

class UserAdmin(admin.ModelAdmin):
    list_display = ['name', 'email', 'campus_zone', 'campus_block', 'address']
    search_fields = ('name', 'email', 'campus_block', 'address')
    list_filter = ('campus_zone',)

admin.site.register(customerUser, UserAdmin)
admin.site.register(Contact)

class OrderAdmin(admin.ModelAdmin):
    list_display = ['order_no', 'customer', 'item', 'quantity', 'sum_of_price', 'status', 'restaurant_name', 'delivery_person', 'date_time']
    search_fields = ('order_no', 'customer__name', 'restaurant_name', 'delivery_person')
    list_filter = ('status', 'restaurant_name', 'date_time', 'delivery_person')

admin.site.register(Order, OrderAdmin)
