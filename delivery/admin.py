from django.contrib import admin
from delivery.models import deliveryUser

class DeliveryUserAdmin(admin.ModelAdmin):
    list_display = ['name', 'campus_zone', 'campus_block', 'address']
    list_filter = ['campus_zone']

admin.site.register(deliveryUser, DeliveryUserAdmin)
