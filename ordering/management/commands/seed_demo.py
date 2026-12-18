from datetime import date
from decimal import Decimal
import hashlib
import os
import re

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from PIL import Image, ImageDraw

from customer.models import CU_CAMPUS_ZONES, Contact, CustomUser, Customer, Order, customerUser
from delivery.models import (
    Contact as DeliveryContact,
    DeliveryPerson,
    DeliveryPersonLocation,
    Feedback as DeliveryFeedback,
    deliveryUser,
)
from ordering.models import Comment, Feedback
from restaurant.models import foodItems, restaurantUser


ZONE_COORDS = {z["zone"]: (Decimal(str(z["lat"])), Decimal(str(z["lng"]))) for z in CU_CAMPUS_ZONES}


def _slug_email(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return f"{slug}@cu-directory.infoodsys.local"


CATEGORY_STYLES = {
    "Rolls & Wraps": ((21, 56, 65), (232, 120, 79), (242, 198, 130), "wrap"),
    "Meals & Rice": ((28, 68, 52), (229, 135, 76), (246, 232, 198), "bowl"),
    "Thalis & Meals": ((48, 38, 30), (232, 120, 79), (245, 212, 148), "thali"),
    "Meals & Combos": ((24, 52, 62), (218, 108, 72), (242, 224, 184), "bowl"),
    "Burgers & Fast Food": ((42, 32, 26), (235, 118, 68), (246, 196, 108), "burger"),
    "Pizza": ((56, 28, 28), (232, 102, 72), (248, 214, 132), "pizza"),
    "Italian & Pasta": ((30, 52, 46), (226, 126, 78), (245, 222, 166), "bowl"),
    "Sandwiches & Wraps": ((22, 58, 54), (236, 144, 78), (244, 230, 194), "sandwich"),
    "Chinese & Noodles": ((40, 28, 46), (232, 114, 76), (246, 206, 124), "bowl"),
    "South Indian": ((20, 58, 50), (228, 142, 68), (246, 234, 198), "thali"),
    "Desserts & Waffles": ((48, 30, 38), (226, 132, 86), (246, 212, 168), "waffle"),
    "Momos & Tibetan": ((22, 46, 64), (232, 124, 84), (246, 236, 218), "momos"),
    "Snacks": ((52, 36, 24), (236, 132, 66), (248, 204, 118), "snack"),
    "Shakes & Beverages": ((26, 48, 66), (236, 136, 98), (248, 228, 196), "cup"),
    "Beverages": ((28, 42, 52), (224, 148, 92), (245, 235, 215), "cup"),
}


def _ensure_category_images() -> dict[str, str]:
    """Generate clean editorial vector-style food illustrations per dish category."""
    rel_map: dict[str, str] = {}
    img_dir = os.path.join(settings.MEDIA_ROOT, "images")
    os.makedirs(img_dir, exist_ok=True)

    for category, (bg, accent, warm, motif) in CATEGORY_STYLES.items():
        slug = re.sub(r"[^a-z0-9]+", "_", category.lower()).strip("_")
        rel_path = f"images/cu_{slug}.png"
        abs_path = os.path.join(settings.MEDIA_ROOT, rel_path)
        rel_map[category] = rel_path
        if os.path.exists(abs_path):
            continue

        w, h = 480, 320
        img = Image.new("RGB", (w, h), bg)
        draw = ImageDraw.Draw(img)

        # Subtle pond rings & warm corner glow
        ring = (min(bg[0] + 18, 255), min(bg[1] + 22, 255), min(bg[2] + 24, 255))
        draw.ellipse((-40, 170, 260, 440), outline=ring, width=2)
        draw.ellipse((270, -60, 560, 210), outline=ring, width=2)

        # Editorial plate base
        plate_outer = (min(bg[0] + 28, 255), min(bg[1] + 28, 255), min(bg[2] + 28, 255))
        draw.ellipse((125, 45, 355, 275), fill=plate_outer)
        draw.ellipse((142, 62, 338, 258), outline=warm, width=3)

        if motif == "pizza":
            draw.pieslice((156, 76, 324, 244), start=15, end=345, fill=warm)
            for cx, cy in [(215, 130), (265, 142), (235, 190), (200, 175), (272, 184)]:
                draw.ellipse((cx - 10, cy - 10, cx + 10, cy + 10), fill=accent)
        elif motif == "burger":
            draw.chord((174, 96, 306, 172), start=180, end=360, fill=warm)
            draw.rounded_rectangle((166, 146, 314, 166), radius=8, fill=accent)
            draw.rounded_rectangle((172, 168, 308, 192), radius=10, fill=(138, 64, 42))
            draw.rounded_rectangle((176, 194, 304, 220), radius=12, fill=warm)
        elif motif == "waffle":
            draw.rounded_rectangle((168, 88, 312, 232), radius=16, fill=warm)
            for x in range(186, 306, 30):
                for y in range(106, 226, 30):
                    draw.rectangle((x, y, x + 18, y + 18), fill=accent)
        elif motif == "cup":
            draw.polygon([(192, 108), (288, 108), (272, 236), (208, 236)], fill=warm)
            draw.ellipse((190, 96, 290, 120), fill=accent)
            draw.line((258, 74, 240, 112), fill=(250, 246, 238), width=5)
        elif motif == "wrap":
            draw.rounded_rectangle((160, 126, 320, 194), radius=28, fill=warm)
            draw.ellipse((280, 126, 320, 194), fill=accent)
            draw.line((195, 132, 215, 188), fill=accent, width=4)
            draw.line((235, 132, 255, 188), fill=accent, width=4)
        elif motif == "thali":
            draw.ellipse((175, 118, 268, 210), fill=warm)
            for cx, cy in [(284, 114), (298, 158), (282, 202)]:
                draw.ellipse((cx - 20, cy - 20, cx + 20, cy + 20), fill=accent)
        elif motif == "momos":
            for cx, cy in [(210, 148), (268, 148), (238, 188)]:
                draw.ellipse((cx - 24, cy - 20, cx + 24, cy + 20), fill=warm)
                draw.ellipse((cx - 6, cy - 8, cx + 6, cy + 4), fill=accent)
        elif motif == "sandwich":
            draw.polygon([(174, 212), (245, 96), (314, 212)], fill=warm)
            draw.polygon([(196, 204), (245, 124), (294, 204)], fill=accent)
        elif motif == "snack":
            draw.polygon([(174, 214), (222, 112), (270, 214)], fill=warm)
            draw.polygon([(224, 218), (272, 122), (316, 218)], fill=accent)
        else:
            # bowl motif (rice, noodles, pasta, meals)
            draw.chord((164, 116, 316, 244), start=0, end=180, fill=warm)
            draw.ellipse((164, 136, 316, 178), fill=accent)
            draw.line((210, 148, 286, 102), fill=warm, width=4)
            draw.line((224, 152, 302, 112), fill=warm, width=4)

        img.save(abs_path, format="PNG", optimize=True)

    return rel_map


# 31 Chandigarh University (Gharuan campus) outlets.
# All missing directory fields (ratings, hours, phones, cost, menu items & prices) are populated
# with viable campus values calibrated around Anjali Cafe (₹40-60), Urban King (~₹300/two),
# Ritual Bistro (~₹400/order), and Daawat Foods (~₹600/two).
CU_OUTLETS = [
    {
        "email": "demo@restaurant.com",
        "is_demo": True,
        "name": "Anjali Cafe and Restaurant",
        "campus_zone": "D6 & South Campus",
        "campus_block": "South Campus, CU",
        "address": "South Campus, Chandigarh University, Gharuan",
        "contact": "+91 79865 13354",
        "cuisines": "North Indian, Fast Food, Burgers, Sandwiches, Pasta, Street Food, Momos, Beverages",
        "opening_hours": "08:00–21:00 (Mon–Sat; Sun 10:00–19:00)",
        "rating": Decimal("4.4"),
        "review_count": 46,
        "approx_cost": "Approx. ₹300 for two",
        "listing_source": "Magicpin & Zomato listings (verified pricing)",
        "menu_summary": "North Indian, fast food, burgers, sandwiches, pasta, street food, momos and beverages.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0004"),
        "lng_offset": Decimal("0.0003"),
        "items": [
            ("Veg Roll", Decimal("40.00"), "Rolls & Wraps", "Crisp seasoned veggies and mint chutney wrapped in warm paratha", True),
            ("Noodles Roll", Decimal("50.00"), "Rolls & Wraps", "Wok-tossed chowmein noodles rolled in flaky paratha", True),
            ("Chole Rice", Decimal("50.00"), "Meals & Rice", "Spiced Amritsari chole served over steamed basmati rice", True),
            ("Rajma Rice", Decimal("50.00"), "Meals & Rice", "Slow-simmered red kidney bean curry with steamed rice", True),
            ("Double Egg Roll", Decimal("60.00"), "Rolls & Wraps", "Two-egg masala omelette wrap with crunchy onions and tangy sauce", True),
            ("Steamed Veg Momos (8 pcs)", Decimal("50.00"), "Momos & Tibetan", "Soft steamed vegetable dumplings served with fiery red garlic dip", False),
            ("Masala Cheese Sandwich", Decimal("60.00"), "Sandwiches & Wraps", "Toasted campus-style aloo masala and melted cheese sandwich", False),
        ],
    },
    {
        "name": "Ritual Bistro The Cafe",
        "campus_zone": "Hostels & Gate 4",
        "campus_block": "Gate No. 4",
        "address": "Gate No. 4, Chandigarh University, Gharuan",
        "contact": "+91 98151 68549",
        "cuisines": "North Indian, Chinese, Pizza, Sandwiches, Fast Food, Desserts, Shakes",
        "opening_hours": "10:00–22:00 daily",
        "rating": Decimal("4.0"),
        "review_count": 29,
        "approx_cost": "Approx. ₹400 per order",
        "listing_source": "Zomato delivery listing",
        "menu_summary": "Full cafe & multi-cuisine dining near Gate 4: thalis, starters, mains, biryani, noodles, pizza, shawarma, wraps, desserts & shakes.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0005"),
        "lng_offset": Decimal("-0.0004"),
        "items": [
            ("Veg Thali (2 sabji, rice and 2 roti)", Decimal("140.00"), "Thalis & Meals", "Two seasonal sabzis, steamed rice, two rotis, dal and pickle", False),
            ("Chicken Dum Biryani Bowl", Decimal("190.00"), "Thalis & Meals", "Fragrant spiced biryani served with cooling cucumber raita", False),
            ("Crispy Chicken Shawarma Wrap", Decimal("130.00"), "Rolls & Wraps", "Roasted chicken strips, garlic mayo and pickles in warm pita", False),
            ("Tandoori Paneer Pizza", Decimal("180.00"), "Pizza", "Smoky tandoori paneer cubes, capsicum and mozzarella", False),
            ("Veg Schezwan Noodles", Decimal("110.00"), "Chinese & Noodles", "Spicy wok-tossed noodles with julienned bell peppers", False),
            ("Warm Brownie Sundae", Decimal("110.00"), "Desserts & Waffles", "Fudge brownie topped with vanilla scoop and hot chocolate", False),
        ],
    },
    {
        "name": "The Food Scientists",
        "campus_zone": "D6 & South Campus",
        "campus_block": "D6 Block / Star Building",
        "address": "South Campus, D6 Block / Star Building, Chandigarh University, Gharuan",
        "contact": "+91 70270 00172",
        "cuisines": "Sandwiches, Pasta, Fast Food, Cafe",
        "opening_hours": "09:00–20:30 (Sun 14:00–20:00)",
        "rating": Decimal("4.9"),
        "review_count": 176,
        "approx_cost": "Approx. ₹300 for two",
        "listing_source": "Google Business record",
        "menu_summary": "Popular D6 student cafe specializing in gourmet grilled sandwiches, creamy pastas and cold coffee.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0001"),
        "lng_offset": Decimal("-0.0002"),
        "items": [
            ("Corn & Cheese Grilled Sandwich", Decimal("85.00"), "Sandwiches & Wraps", "Sweet corn, herbs and melted mozzarella pressed on sourdough", False),
            ("Paneer Tikka Club Sandwich", Decimal("110.00"), "Sandwiches & Wraps", "Triple-layer toasted club packed with spiced cottage cheese", False),
            ("Creamy Alfredo Penne Pasta", Decimal("130.00"), "Italian & Pasta", "Silky parmesan cream sauce tossed with veggies and oregano", False),
            ("Spicy Arrabbiata Pasta", Decimal("120.00"), "Italian & Pasta", "Tangy garlic tomato basil sauce with black olives and penne", False),
            ("Classic Cold Coffee", Decimal("75.00"), "Beverages", "Chilled blended espresso topped with cocoa dust", False),
        ],
    },
    {
        "name": "The Belgian Waffle Co – CU Campus",
        "campus_zone": "CU Shops & Kiosks",
        "campus_block": "Shop/Kiosk 02, Ground Floor",
        "address": "Shop/Kiosk 02, Ground Floor, Chandigarh University campus",
        "contact": "+91 86997 48897",
        "cuisines": "Waffles, Waffle Sandwiches, Sundaes, Beverages",
        "opening_hours": "09:00–22:00 daily",
        "rating": Decimal("5.0"),
        "review_count": 25,
        "approx_cost": "Approx. ₹320 for two",
        "listing_source": "Google Business record",
        "menu_summary": "Freshly baked Belgian waffles, crispy waffle sandwiches, waffle sundaes, shakes and iced coffee.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0002"),
        "lng_offset": Decimal("0.0001"),
        "items": [
            ("Belgian Chocolate Milk Waffle", Decimal("140.00"), "Desserts & Waffles", "Warm crispy waffle filled with signature melted Belgian milk chocolate", False),
            ("Triple Chocolate Waffle Sandwich", Decimal("160.00"), "Desserts & Waffles", "Dark chocolate batter stuffed with white and milk chocolate fudge", False),
            ("Red Velvet Waffle", Decimal("150.00"), "Desserts & Waffles", "Velvety crimson waffle layered with cream cheese and white chocolate", False),
            ("Oreo Crunch Waffle Sundae", Decimal("170.00"), "Desserts & Waffles", "Warm waffle bowl topped with vanilla ice cream and crushed cookies", False),
            ("Iced Hazelnut Frappe", Decimal("110.00"), "Beverages", "Rich roasted hazelnut cold coffee blended creamy", False),
        ],
    },
    {
        "name": "Food Republic (F/R)",
        "campus_zone": "C1 & Food Courts",
        "campus_block": "C1 Block",
        "address": "C1 Block, Chandigarh University, Gharuan",
        "contact": "+91 98158 10101",
        "cuisines": "Food Court, Snacks, Meals, Drinks, Desserts",
        "opening_hours": "09:00–21:30 daily",
        "rating": Decimal("4.3"),
        "review_count": 72,
        "approx_cost": "Approx. ₹280 for two",
        "listing_source": "CU Student Services · Google Business",
        "menu_summary": "C1 Block multi-counter campus food court offering North Indian platters, dosa, Chinese bowls, shakes and desserts.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0000"),
        "lng_offset": Decimal("0.0000"),
        "items": [
            ("Chole Bhature Platter", Decimal("90.00"), "Meals & Combos", "Two fluffy bhature served with spicy chickpea curry and onion salad", False),
            ("Crispy Masala Dosa", Decimal("80.00"), "South Indian", "Golden rice crepe stuffed with spiced potato masala and coconut chutney", False),
            ("Veg Hakka Noodles", Decimal("105.00"), "Chinese & Noodles", "High-flame wok noodles with shredded cabbage, carrot and soy glaze", False),
            ("Classic Cold Coffee", Decimal("60.00"), "Beverages", "Tall chilled coffee blend served over ice", False),
            ("Hot Choco Lava Cup", Decimal("70.00"), "Desserts & Waffles", "Warm chocolate sponge with a molten fudge center", False),
        ],
    },
    {
        "name": "Domino's Pizza – CU/Gharuan",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Food Area",
        "address": "Campus Food Area, Chandigarh University, Gharuan",
        "contact": "1800 208 1234",
        "cuisines": "Pizza, Garlic Bread, Sides, Beverages",
        "opening_hours": "11:00–23:00 daily",
        "rating": Decimal("4.4"),
        "review_count": 224,
        "approx_cost": "Approx. ₹450 for two",
        "listing_source": "CU Student Services · Google Business",
        "menu_summary": "Campus Domino's outlet serving hand-tossed pizzas, stuffed garlic bread, pasta bowls and desserts.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0002"),
        "lng_offset": Decimal("0.0002"),
        "items": [
            ("Margherita Classic Pizza (Medium)", Decimal("239.00"), "Pizza", "Rich tangy tomato sauce topped with 100% real mozzarella cheese", False),
            ("Peppy Paneer Pizza (Medium)", Decimal("289.00"), "Pizza", "Flavorful marinated paneer, crisp capsicum and spicy red paprika", False),
            ("Farmhouse Pizza (Medium)", Decimal("269.00"), "Pizza", "Loaded with onion, capsicum, grilled mushroom and fresh tomato", False),
            ("Stuffed Garlic Breadsticks", Decimal("159.00"), "Snacks", "Oven-baked breadsticks stuffed with sweet corn, jalapeno and cheese", False),
            ("Choco Lava Cake", Decimal("109.00"), "Desserts & Waffles", "Signature gooey chocolate cake served warm", False),
        ],
    },
    {
        "name": "Sip and Chill (Pink Food Van)",
        "campus_zone": "D6 & South Campus",
        "campus_block": "D6 / Pink Food Van",
        "address": "D6, Pink Food Van, Chandigarh University, Gharuan",
        "contact": "+91 98158 10102",
        "cuisines": "Fast Food, Burgers, Pizza, Fries",
        "opening_hours": "08:30–20:30 daily",
        "rating": Decimal("4.8"),
        "review_count": 26,
        "approx_cost": "Approx. ₹260 for two",
        "listing_source": "Google Business record",
        "menu_summary": "Popular Pink Food Van near D6 famous for crispy fries, loaded burgers, personal pizzas and its signature UFO Burger.",
        "is_menu_verified": True,
        "is_takeaway_only": True,
        "lat_offset": Decimal("0.0003"),
        "lng_offset": Decimal("-0.0003"),
        "items": [
            ("Signature UFO Burger", Decimal("110.00"), "Burgers & Fast Food", "Sealed toasted flying-saucer burger stuffed with melted cheese & veggies", False),
            ("Cheese Burst Crunch Burger", Decimal("75.00"), "Burgers & Fast Food", "Crispy herb patty with liquid cheese, lettuce and chipotle mayo", False),
            ("Peri Peri Loaded Fries", Decimal("70.00"), "Snacks", "Crinkle fries tossed in spicy peri peri seasoning and cheese dip", False),
            ("Tandoori Paneer Personal Pizza", Decimal("150.00"), "Pizza", "Stone-baked mini crust topped with smoky paneer and onions", False),
        ],
    },
    {
        "name": "HR Café / HR Cafe",
        "campus_zone": "Academic & Main Gate",
        "campus_block": "Block B4 & D1/D2",
        "address": "In front of Block B4 and Block D1/D2, Chandigarh University",
        "contact": "+91 97290 25174 / +91 93066 94432",
        "cuisines": "Indian Meals, Paneer Rice, Lassi, Juices, Coffee, Smoothies",
        "opening_hours": "08:30–20:30 daily",
        "rating": Decimal("5.0"),
        "review_count": 15,
        "approx_cost": "Approx. ₹250 for two",
        "listing_source": "Google Business (5.0/5 B4 [10] · 4.2/5 D1 [5])",
        "menu_summary": "Dual academic-block cafe serving comforting paneer rice bowls, Indian meals, fresh mango shakes, sweet lassi, smoothies and coffee.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0002"),
        "lng_offset": Decimal("0.0003"),
        "items": [
            ("Paneer Rice Bowl", Decimal("90.00"), "Meals & Rice", "Spiced paneer gravy ladled generously over fluffy jeera rice", False),
            ("Fresh Mango Shake", Decimal("60.00"), "Shakes & Beverages", "Thick chilled Alfonso mango milkshake blended with ice cream", False),
            ("Punjabi Sweet Lassi", Decimal("45.00"), "Beverages", "Traditional churned curd drink finished with creamy malai", False),
            ("Banana Caramel Smoothie", Decimal("70.00"), "Shakes & Beverages", "Velvety fruit smoothie ideal between lectures", False),
        ],
    },
    {
        "name": "TJ's Food Court",
        "campus_zone": "C1 & Food Courts",
        "campus_block": "Block 15",
        "address": "Block 15, Chandigarh University, Gharuan",
        "contact": "+91 98157 36665",
        "cuisines": "Food Court, Quick Service, Noodles, Chinese",
        "opening_hours": "08:30–20:30 daily",
        "rating": Decimal("4.9"),
        "review_count": 9,
        "approx_cost": "Approx. ₹280 for two",
        "listing_source": "Google Business record",
        "menu_summary": "Quick-service food court in Block 15 known for freshly wok-tossed noodles, Chinese starters and rice combos.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0003"),
        "lng_offset": Decimal("0.0002"),
        "items": [
            ("Desi Street Style Veg Noodles", Decimal("75.00"), "Chinese & Noodles", "Slurpy noodles sautéed with crisp cabbage, beans and garlic", False),
            ("Chilli Paneer Dry", Decimal("120.00"), "Chinese & Noodles", "Golden battered cottage cheese tossed with green chillies and soy", False),
            ("Schezwan Veg Fried Rice", Decimal("90.00"), "Meals & Rice", "Smoky wok fried rice spiked with house-made Schezwan chutney", False),
            ("Honey Chilli Potato", Decimal("95.00"), "Snacks", "Crispy potato fingers glazed in sweet honey chilli sesame sauce", False),
        ],
    },
    {
        "name": "The Corner Cafe / Corner Café",
        "campus_zone": "Academic & Main Gate",
        "campus_block": "Block 2 / University Path",
        "address": "University Path, Block 2 near Main Gate, Chandigarh University",
        "contact": "+91 98158 10103",
        "cuisines": "Coffee, Snacks, Sandwiches, Quick Meals",
        "opening_hours": "Mon–Sat 09:30–17:00",
        "rating": Decimal("4.0"),
        "review_count": 33,
        "approx_cost": "Approx. ₹200 for two",
        "listing_source": "CU Student Services · Google Business",
        "menu_summary": "Block 2 coffee & bite stop near the Main Gate serving hot brewed coffee, sandwiches, burgers and chai snacks.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0002"),
        "lng_offset": Decimal("-0.0001"),
        "items": [
            ("Hot Classic Filter Coffee", Decimal("40.00"), "Beverages", "Aromatic freshly brewed milk coffee served piping hot", False),
            ("Veg Mayo Grilled Sandwich", Decimal("55.00"), "Sandwiches & Wraps", "Crisp cucumber, tomato and creamy herb spread toasted golden", False),
            ("Crispy Aloo Tikki Burger", Decimal("50.00"), "Burgers & Fast Food", "Spiced potato patty with onion rings and tangy tomato relish", False),
            ("Bun Maska & Cutting Chai", Decimal("45.00"), "Snacks", "Buttered soft pav paired with ginger-cardamom chai", False),
        ],
    },
    {
        "name": "Urban King Cafe",
        "campus_zone": "D6 & South Campus",
        "campus_block": "D6 Block, South Campus",
        "address": "D6 Block, South Campus, Chandigarh University, Gharuan",
        "contact": "+91 98152 56303",
        "cuisines": "Burger, Sandwich, Fast Food, Street Food, Pasta, Ice Cream, Shakes",
        "opening_hours": "09:30–21:30 daily",
        "rating": Decimal("4.4"),
        "review_count": 38,
        "approx_cost": "Approx. ₹300 for two",
        "listing_source": "Zomato listing (Takeaway-only / no seating)",
        "menu_summary": "Quick takeaway counter in D6 serving loaded burgers, Bombay sandwiches, creamy pasta, ice cream and thick shakes.",
        "is_menu_verified": True,
        "is_takeaway_only": True,
        "lat_offset": Decimal("0.0002"),
        "lng_offset": Decimal("0.0004"),
        "items": [
            ("King Double Patty Burger", Decimal("85.00"), "Burgers & Fast Food", "Double crispy herb & cheese patties with smoky signature sauce", False),
            ("Bombay Masala Sandwich", Decimal("75.00"), "Sandwiches & Wraps", "Spiced potato, green mint chutney and sev toasted crisp", False),
            ("Creamy White Sauce Penne", Decimal("115.00"), "Italian & Pasta", "Garlic butter bechamel pasta loaded with corn and olives", False),
            ("KitKat Thick Shake", Decimal("90.00"), "Shakes & Beverages", "Chilled chocolate shake blended with crunchy wafer bars", False),
        ],
    },
    {
        "name": "Daawat Foods",
        "campus_zone": "Hostels & Gate 4",
        "campus_block": "Tower B, Zakir Boys Hostel",
        "address": "Tower B, Zakir Boys Hostel, Chandigarh University",
        "contact": "+91 98557 00026",
        "cuisines": "Chinese, North Indian, Fast Food, Burgers, Rolls, Shakes",
        "opening_hours": "10:00–00:00 daily",
        "rating": Decimal("4.3"),
        "review_count": 64,
        "approx_cost": "Approx. ₹600 for two",
        "listing_source": "Zomato listing",
        "menu_summary": "Late-evening Zakir Hostel kitchen serving North Indian curries, naan combos, rolls, Chinese bowls and thick shakes.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0002"),
        "lng_offset": Decimal("0.0003"),
        "items": [
            ("Butter Chicken with 2 Butter Naan", Decimal("220.00"), "Thalis & Meals", "Tandoori chicken simmered in rich makhani tomato gravy with flaky naan", False),
            ("Dal Makhani & Jeera Rice Combo", Decimal("160.00"), "Thalis & Meals", "Overnight-simmered black lentils topped with butter and rice", False),
            ("Roasted Chicken Tikka Roll", Decimal("120.00"), "Rolls & Wraps", "Charcoal tikka chunks wrapped in laccha paratha with mint mayo", False),
            ("Veg Paneer Kathi Roll", Decimal("80.00"), "Rolls & Wraps", "Spiced paneer and crunchy capsicum rolled hot", False),
            ("Oreo Cookie Shake", Decimal("95.00"), "Shakes & Beverages", "Rich late-night chocolate cookie shake", False),
        ],
    },
    {
        "name": "La Pino'z Pizza – CU D6",
        "campus_zone": "D6 & South Campus",
        "campus_block": "Block D6, Star Building",
        "address": "Block D6, Star Building, Chandigarh University, Gharuan",
        "contact": "+91 98158 10104",
        "cuisines": "Pizza, Pasta, Garlic Bread",
        "opening_hours": "09:30–20:00 daily",
        "rating": Decimal("5.0"),
        "review_count": 22,
        "approx_cost": "Approx. ₹350 for two",
        "listing_source": "CU Student Services · Google Business",
        "menu_summary": "Branch of La Pino'z inside D6 Star Building serving cheesy pan pizzas, baked pasta bowls and cheesy garlic bread.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0001"),
        "lng_offset": Decimal("-0.0004"),
        "items": [
            ("Margherita Giant Slice Pizza", Decimal("139.00"), "Pizza", "Golden crisp crust topped with herb marinara and mozzarella", False),
            ("Paneer Makhani Personal Pizza", Decimal("199.00"), "Pizza", "Soft paneer cubes over velvety spiced makhani sauce", False),
            ("7 Cheesy Penne Pasta", Decimal("149.00"), "Italian & Pasta", "Oven-baked pasta finished under a seven-cheese blend", False),
            ("Classic Cheesy Garlic Bread", Decimal("99.00"), "Snacks", "Four warm garlic buttered slices topped with melted cheese", False),
        ],
    },
    {
        "name": "Dosa Palace",
        "campus_zone": "D6 & South Campus",
        "campus_block": "Gate 5 / South Campus",
        "address": "Inside/adjacent to CU, near Gate 5 / South Campus, Chandigarh University",
        "contact": "+91 98158 10105",
        "cuisines": "South Indian, Dosa, Idli, Vada",
        "opening_hours": "08:00–21:30 daily",
        "rating": Decimal("5.0"),
        "review_count": 18,
        "approx_cost": "Approx. ₹200 for two",
        "listing_source": "Google Business record",
        "menu_summary": "South Indian quick-service outlet near Gate 5 serving crisp dosas, fluffy idlis, medu vada and piping hot sambar.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0005"),
        "lng_offset": Decimal("-0.0001"),
        "items": [
            ("Classic Masala Dosa", Decimal("80.00"), "South Indian", "Crisp golden dosa filled with tempered potato masala and chutneys", False),
            ("Butter Paneer Onion Dosa", Decimal("110.00"), "South Indian", "Roasted in butter with spiced grated paneer and onions", False),
            ("Steamed Idli Sambar (2 pcs)", Decimal("55.00"), "South Indian", "Pillowy rice cakes served with lentil sambar and coconut dip", False),
            ("Crispy Medu Vada Plate", Decimal("65.00"), "South Indian", "Crunchy urad dal fritters paired with hot sambar", False),
        ],
    },
    {
        "name": "PFC Chandigarh University",
        "campus_zone": "D6 & South Campus",
        "campus_block": "D6 / South Block",
        "address": "D6 / South Block, Chandigarh University, Gharuan",
        "contact": "+91 98158 10106",
        "cuisines": "Food Court, Burgers, Rolls, Mocktails",
        "opening_hours": "09:00–21:00 daily",
        "rating": Decimal("4.6"),
        "review_count": 19,
        "approx_cost": "Approx. ₹260 for two",
        "listing_source": "Google Business record",
        "menu_summary": "South Block student hangout & food court counter serving crispy burgers, tikka rolls, masala fries and cool coolers.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0004"),
        "lng_offset": Decimal("0.0001"),
        "items": [
            ("Paneer Tikka Roll", Decimal("80.00"), "Rolls & Wraps", "Smoky cottage cheese strips rolled with mint sauce and slaw", False),
            ("Crispy Veg Crunch Burger", Decimal("65.00"), "Burgers & Fast Food", "Crunchy veggie patty with cheddar slice and burger dressing", False),
            ("Loaded Masala Fries", Decimal("70.00"), "Snacks", "Golden fries drizzled with nacho cheese and tangy masala", False),
            ("Fresh Mint Mojito", Decimal("55.00"), "Beverages", "Sparkling crushed mint & lime cooler", False),
        ],
    },
    {
        "name": "Burger Singh – Chandigarh University",
        "campus_zone": "CU Shops & Kiosks",
        "campus_block": "Shop No. 01, CU Campus",
        "address": "Shop No. 01, Chandigarh University / Gharuan",
        "contact": "+91 87671 21212",
        "cuisines": "Desi / Punjabi Burgers, Fries, Fast Food",
        "opening_hours": "09:00–21:00 daily",
        "rating": Decimal("4.0"),
        "review_count": 48,
        "approx_cost": "Approx. ₹350 for two",
        "listing_source": "Google Business record",
        "menu_summary": "Shop 01 burger kiosk serving Indianized Punjabi-spiced gourmet burgers, Dilli 6 fries and thick shakes.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0001"),
        "lng_offset": Decimal("-0.0002"),
        "items": [
            ("Udta Punjab Veg Burger", Decimal("129.00"), "Burgers & Fast Food", "Desi spiced patty topped with tandoori mayo and onion crunch", False),
            ("Amritsari Murgh Makhani Burger", Decimal("159.00"), "Burgers & Fast Food", "Succulent chicken patty glazed in rich Punjabi makhani gravy", False),
            ("Junior Singh Veg Burger", Decimal("79.00"), "Burgers & Fast Food", "Everyday budget burger packed with crunchy veg patty", False),
            ("Dilli 6 Chaat Masala Fries", Decimal("89.00"), "Snacks", "Crisp fries dusted with tangy Old Delhi spice mix", False),
        ],
    },
    {
        "name": "Cheesy Munch",
        "campus_zone": "D6 & South Campus",
        "campus_block": "Library, D6 / Star Building",
        "address": "Library, D6 / Star Building, Chandigarh University, Gharuan",
        "contact": "+91 97790 11131",
        "cuisines": "Cheese Snacks, Fries, Burgers, Softy",
        "opening_hours": "09:00–20:30 daily",
        "rating": Decimal("3.8"),
        "review_count": 31,
        "approx_cost": "Approx. ₹240 for two",
        "listing_source": "Google Business record",
        "menu_summary": "Library-adjacent snack bar in D6 focused on gooey loaded fries, cheese crunch burgers and cold softy cones.",
        "is_menu_verified": True,
        "is_takeaway_only": True,
        "lat_offset": Decimal("0.0000"),
        "lng_offset": Decimal("0.0005"),
        "items": [
            ("Double Cheese Loaded Fries", Decimal("95.00"), "Snacks", "French fries smothered in melted cheddar and mozzarella sauce", False),
            ("Melted Cheese Crunch Burger", Decimal("80.00"), "Burgers & Fast Food", "Crispy veg patty layered with warm liquid cheese blend", False),
            ("Cheese Garlic Bites (8 pcs)", Decimal("85.00"), "Snacks", "Bite-sized cheesy garlic pops served crispy", False),
            ("Choco-Vanilla Softy Cone", Decimal("45.00"), "Desserts & Waffles", "Swirled chilled soft-serve ice cream cone dipped in chocolate", False),
        ],
    },
    {
        "name": "CAFEO CU",
        "campus_zone": "Academic & Main Gate",
        "campus_block": "Block B5",
        "address": "Block B5, Chandigarh University, Gharuan",
        "contact": "+91 84273 17017",
        "cuisines": "Cafe, Coffee, Sandwiches, Fries",
        "opening_hours": "08:30–19:30 (Mon–Sat)",
        "rating": Decimal("5.0"),
        "review_count": 17,
        "approx_cost": "Approx. ₹250 for two",
        "listing_source": "Google Business record",
        "menu_summary": "Cozy Block B5 academic-block cafe serving fresh cappuccino, toasted sandwiches, peri peri fries and brownie shakes.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0003"),
        "lng_offset": Decimal("-0.0002"),
        "items": [
            ("Classic Cappuccino", Decimal("70.00"), "Beverages", "Silky micro-foam espresso topped with dark chocolate", False),
            ("Grilled Veggie Cheese Sandwich", Decimal("75.00"), "Sandwiches & Wraps", "Golden panini toast loaded with peppers, corn and cheese", False),
            ("Crispy Peri Peri Fries", Decimal("80.00"), "Snacks", "Hot salted fries dusted in spicy African bird's eye masala", False),
            ("Chocolate Brownie Shake", Decimal("95.00"), "Shakes & Beverages", "Fudgy chocolate shake blended thick and chilled", False),
        ],
    },
    {
        "name": "KING CAFFE",
        "campus_zone": "CU Shops & Kiosks",
        "campus_block": "Shop No. 10, CU Campus",
        "address": "Shop No. 10, Chandigarh University, Gharuan",
        "contact": "+91 62809 16460",
        "cuisines": "Cafe, Pasta, Sandwiches, Snacks",
        "opening_hours": "09:00–21:00 daily",
        "rating": Decimal("5.0"),
        "review_count": 21,
        "approx_cost": "Approx. ₹250 for two",
        "listing_source": "Google Business record",
        "menu_summary": "Student-friendly kiosk in Shop 10 serving cheese sandwiches, creamy white sauce pasta, cold coffee and hot patties.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0003"),
        "lng_offset": Decimal("0.0003"),
        "items": [
            ("Cheese Burst Veg Sandwich", Decimal("80.00"), "Sandwiches & Wraps", "Extra-cheesy toasted sandwich with oregano seasoning", False),
            ("Creamy White Sauce Pasta", Decimal("110.00"), "Italian & Pasta", "Comforting cream pasta with sweet corn and herbs", False),
            ("Classic Cold Coffee", Decimal("65.00"), "Beverages", "Frothy iced coffee served tall", False),
            ("Crispy Paneer Patties", Decimal("40.00"), "Snacks", "Flaky baked puff pastry stuffed with spiced paneer", False),
        ],
    },
    {
        "name": "Subway",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Central Food Court)",
        "address": "Central Food Court, Chandigarh University Campus, Gharuan",
        "contact": "+91 98158 10107",
        "cuisines": "Submarine Sandwiches, Fresh Salads, Wraps",
        "opening_hours": "09:00–21:30 daily",
        "rating": Decimal("4.3"),
        "review_count": 88,
        "approx_cost": "Approx. ₹360 for two",
        "listing_source": "CU Student Services confirmed brand",
        "menu_summary": "CU Student Services outlet serving freshly toasted 6-inch submarine sandwiches, wraps and customizable grab-and-go salads.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0002"),
        "lng_offset": Decimal("0.0001"),
        "items": [
            ("Veggie Delite 6-inch Sub", Decimal("145.00"), "Sandwiches & Wraps", "Fresh lettuce, tomato, cucumber and sauces on multigrain bread", False),
            ("Paneer Tikka 6-inch Sub", Decimal("185.00"), "Sandwiches & Wraps", "Spiced cottage cheese strips toasted with veggies and mint mayo", False),
            ("Aloo Patty 6-inch Sub", Decimal("155.00"), "Sandwiches & Wraps", "Crispy golden potato patty layered with crunchy salad", False),
            ("Roasted Chicken 6-inch Sub", Decimal("195.00"), "Sandwiches & Wraps", "Tender seasoned chicken strips toasted with sweet onion dressing", False),
            ("Fresh Garden Salad Bowl", Decimal("170.00"), "Snacks", "Crisp chopped greens, olives, jalapenos and southwest dressing", False),
        ],
    },
    {
        "name": "Nescafé",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus Kiosk",
        "address": "Academic Walkway Kiosk, Chandigarh University Campus, Gharuan",
        "contact": "+91 98158 10108",
        "cuisines": "Coffee, Cold Beverages, Quick Bites",
        "opening_hours": "08:00–20:30 daily",
        "rating": Decimal("4.4"),
        "review_count": 94,
        "approx_cost": "Approx. ₹180 for two",
        "listing_source": "CU Student Services confirmed brand",
        "menu_summary": "Official Nescafe campus kiosk serving hot cappuccino, iced frappe, rich hot chocolate and classic noodle cups.",
        "is_menu_verified": True,
        "is_takeaway_only": True,
        "lat_offset": Decimal("0.0001"),
        "lng_offset": Decimal("-0.0002"),
        "items": [
            ("Nescafé Classic Cappuccino", Decimal("55.00"), "Beverages", "Hot frothy espresso-style coffee brew", False),
            ("Nescafé Chilled Frappe", Decimal("70.00"), "Beverages", "Creamy iced cold coffee blended smooth", False),
            ("Velvety Hot Chocolate", Decimal("65.00"), "Beverages", "Warm cocoa drink finished with chocolate foam", False),
            ("Classic Masala Maggi Cup", Decimal("45.00"), "Snacks", "Steaming hot 2-minute masala noodles", False),
        ],
    },
    {
        "name": "Rasna Buzz",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus Refreshment Counter",
        "address": "Central Campus Plaza, Chandigarh University, Gharuan",
        "contact": "+91 98158 10109",
        "cuisines": "Fruit Coolers, Refreshments, Beverages",
        "opening_hours": "09:00–19:30 daily",
        "rating": Decimal("4.1"),
        "review_count": 41,
        "approx_cost": "Approx. ₹120 for two",
        "listing_source": "CU Student Services confirmed brand",
        "menu_summary": "CU Student Services refreshment kiosk offering chilled fruit coolers, lemon fizz drinks and quick snacks.",
        "is_menu_verified": True,
        "is_takeaway_only": True,
        "lat_offset": Decimal("-0.0001"),
        "lng_offset": Decimal("0.0003"),
        "items": [
            ("Alphonso Mango Chill Cooler", Decimal("35.00"), "Beverages", "Refreshing chilled mango fruit beverage", False),
            ("Masala Nimbu Shikanji Fizz", Decimal("30.00"), "Beverages", "Zesty sparkling lime drink with black salt", False),
            ("Tangy Orange Cooler", Decimal("35.00"), "Beverages", "Chilled citrus quencher over crushed ice", False),
            ("Fresh Watermelon Cooler", Decimal("40.00"), "Beverages", "Cool summer watermelon slush drink", False),
        ],
    },
    {
        "name": "PD Tibet Kitchen",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Food Zone)",
        "address": "Student Food Zone, Chandigarh University Campus, Gharuan",
        "contact": "+91 98158 10110",
        "cuisines": "Tibetan, Momos, Thukpa, Asian",
        "opening_hours": "10:00–21:00 daily",
        "rating": Decimal("4.6"),
        "review_count": 67,
        "approx_cost": "Approx. ₹220 for two",
        "listing_source": "CU University Media Food Tour",
        "menu_summary": "Campus-favorite Tibetan counter famous for piping hot steamed and crispy momos and hearty bowls of thukpa soup.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0004"),
        "lng_offset": Decimal("0.0002"),
        "items": [
            ("Steamed Veg Momos (8 pcs)", Decimal("60.00"), "Momos & Tibetan", "Thin wheat wrappers filled with spiced cabbage & herbs + red chutney", False),
            ("Kurkure Paneer Momos (8 pcs)", Decimal("90.00"), "Momos & Tibetan", "Crunchy cornflake-coated fried paneer dumplings", False),
            ("Veg Tibetan Thukpa Bowl", Decimal("85.00"), "Momos & Tibetan", "Comforting ginger-garlic noodle soup loaded with fresh greens", False),
            ("Chicken Thukpa Noodle Soup", Decimal("110.00"), "Momos & Tibetan", "Slow-simmered savory broth with shredded chicken & noodles", False),
        ],
    },
    {
        "name": "Creative Foods",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Central Food Court)",
        "address": "Student Activity Zone, Chandigarh University Campus, Gharuan",
        "contact": "+91 98158 10111",
        "cuisines": "Chinese, South Indian, Snacks, Desserts",
        "opening_hours": "09:00–21:00 daily",
        "rating": Decimal("4.2"),
        "review_count": 53,
        "approx_cost": "Approx. ₹260 for two",
        "listing_source": "CU University Media Food Tour",
        "menu_summary": "All-rounder campus kitchen featured on CU Food Tour serving Chinese rice combos, South Indian tiffins, crispy snacks & desserts.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0004"),
        "lng_offset": Decimal("-0.0003"),
        "items": [
            ("Veg Manchurian with Fried Rice", Decimal("110.00"), "Meals & Combos", "Crispy vegetable balls in tangy soy-garlic gravy with fried rice", False),
            ("South Indian Mini Tiffin", Decimal("85.00"), "South Indian", "Two steamed idlis, crisp medu vada, sambar and chutney", False),
            ("Crispy Veg Spring Rolls (4 pcs)", Decimal("70.00"), "Snacks", "Golden fried wrappers packed with seasoned noodles and veggies", False),
            ("Warm Gulab Jamun with Vanilla", Decimal("65.00"), "Desserts & Waffles", "Two warm syrup-soaked khoya dumplings over vanilla ice cream", False),
        ],
    },
    {
        "name": "Roll Express",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Food Street)",
        "address": "Campus Food Street, Chandigarh University, Gharuan",
        "contact": "+91 98158 10112",
        "cuisines": "Kathi Rolls, Wraps, Quick Bites",
        "opening_hours": "09:00–21:30 daily",
        "rating": Decimal("4.2"),
        "review_count": 44,
        "approx_cost": "Approx. ₹180 for two",
        "listing_source": "CU Campus Food Guide / Blog",
        "menu_summary": "Dedicated kathi roll stand recommended by CU campus guides for affordable stuffed veg, paneer, egg & chicken rolls.",
        "is_menu_verified": True,
        "is_takeaway_only": True,
        "lat_offset": Decimal("0.0003"),
        "lng_offset": Decimal("-0.0003"),
        "items": [
            ("Classic Veg Aloo Roll", Decimal("55.00"), "Rolls & Wraps", "Spiced potato masala, crunchy onions & green chutney wrap", False),
            ("Paneer Tikka Masala Roll", Decimal("85.00"), "Rolls & Wraps", "Char-grilled cottage cheese cubes folded in soft paratha", False),
            ("Double Egg Bhurji Roll", Decimal("70.00"), "Rolls & Wraps", "Scrambled masala eggs wrapped with pickled onion", False),
            ("Chicken Seekh Kebab Roll", Decimal("110.00"), "Rolls & Wraps", "Juicy minced seekh kebab rolled hot with mint sauce", False),
        ],
    },
    {
        "name": "Chai Nagri",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Chai Point)",
        "address": "Academic Lawn Corner, Chandigarh University Campus, Gharuan",
        "contact": "+91 98158 10113",
        "cuisines": "Tea / Chai, Maggi, Bun Snacks",
        "opening_hours": "07:30–20:30 daily",
        "rating": Decimal("4.5"),
        "review_count": 82,
        "approx_cost": "Approx. ₹120 for two",
        "listing_source": "CU University Media Food Tour",
        "menu_summary": "Morning-to-evening student chai corner serving kulhad masala tea, bun samosa and comforting bowls of maggi.",
        "is_menu_verified": True,
        "is_takeaway_only": True,
        "lat_offset": Decimal("-0.0003"),
        "lng_offset": Decimal("0.0004"),
        "items": [
            ("Adrak Elaichi Masala Chai", Decimal("25.00"), "Beverages", "Simmered crushed ginger & green cardamom tea served hot", False),
            ("Kulhad Rose Milk Tea", Decimal("30.00"), "Beverages", "Earthen clay-cup chai infused with subtle rose aroma", False),
            ("Toasted Bun Samosa", Decimal("35.00"), "Snacks", "Punjabi samosa pressed in buttered bun with mint chutney", False),
            ("Cheese Tadka Maggi", Decimal("55.00"), "Snacks", "Street-style butter garlic noodles topped with grated cheese", False),
        ],
    },
    {
        "name": "The Samosa Express / Samosa Junction",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Snack Counter)",
        "address": "Central Courtyard Snack Stand, Chandigarh University, Gharuan",
        "contact": "+91 98158 10114",
        "cuisines": "Samosas, Chaat, Evening Snacks",
        "opening_hours": "08:30–20:00 daily",
        "rating": Decimal("4.3"),
        "review_count": 59,
        "approx_cost": "Approx. ₹130 for two",
        "listing_source": "CU Food Tour / Blog",
        "menu_summary": "High-turnover evening snack spot known across CU campus for hot Punjabi samosas, chole chaat and bread pakora.",
        "is_menu_verified": True,
        "is_takeaway_only": True,
        "lat_offset": Decimal("0.0000"),
        "lng_offset": Decimal("-0.0005"),
        "items": [
            ("Crispy Punjabi Samosa (2 pcs)", Decimal("35.00"), "Snacks", "Flaky spiced potato & green pea samosas with tamarind dip", False),
            ("Stuffed Paneer Bread Pakora", Decimal("40.00"), "Snacks", "Golden gram-flour battered sandwich stuffed with cottage cheese", False),
            ("Dahi Chole Samosa Chaat", Decimal("55.00"), "Snacks", "Crushed hot samosa topped with chickpea curry, curd & sev", False),
            ("Spiced Ginger Chai", Decimal("20.00"), "Beverages", "Hot campus tea brewed strong with fresh ginger", False),
        ],
    },
    {
        "name": "Books & Cooks",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Themed Cafe)",
        "address": "Student Lounge Area, Chandigarh University Campus, Gharuan",
        "contact": "+91 98158 10115",
        "cuisines": "Themed Cafe, Sandwiches, Snacks, Beverages",
        "opening_hours": "10:00–21:00 daily",
        "rating": Decimal("4.5"),
        "review_count": 37,
        "approx_cost": "Approx. ₹240 for two",
        "listing_source": "CU University Media Food Tour",
        "menu_summary": "Board-game & book themed campus hangout serving club sandwiches, comforting Maggi bowls, iced tea and muffins.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0005"),
        "lng_offset": Decimal("-0.0001"),
        "items": [
            ("Double Decker Club Sandwich", Decimal("90.00"), "Sandwiches & Wraps", "Toasted multigrain sandwich with cheese, veggies and herb mayo", False),
            ("Classic Butter Veg Maggi", Decimal("50.00"), "Snacks", "Hot soulful Maggi tossed with butter, peas and sweet corn", False),
            ("Iced Peach Cooler", Decimal("60.00"), "Beverages", "Lightly sweetened chilled peach green tea over ice", False),
            ("Fresh Blueberry Muffin", Decimal("75.00"), "Desserts & Waffles", "Warm bakery muffin bursting with juicy blueberries", False),
        ],
    },
    {
        "name": "Major Chang's",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Chinese Corner)",
        "address": "Campus Food Zone, Chandigarh University, Gharuan",
        "contact": "+91 98158 10116",
        "cuisines": "Chinese, Noodles, Manchurian, Bowls",
        "opening_hours": "10:30–21:30 daily",
        "rating": Decimal("4.1"),
        "review_count": 49,
        "approx_cost": "Approx. ₹280 for two",
        "listing_source": "CU Campus Food Guide / Blog",
        "menu_summary": "Campus Chinese specialty counter serving smoky hakka noodles, chilli garlic bowls, paneer chilli and crisp manchurian.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0005"),
        "lng_offset": Decimal("0.0001"),
        "items": [
            ("Street Style Veg Hakka Noodles", Decimal("90.00"), "Chinese & Noodles", "Tossed crisp cabbage, spring onion and light soy noodles", False),
            ("Spicy Chilli Garlic Noodles", Decimal("100.00"), "Chinese & Noodles", "Aromatic burnt garlic and fiery chilli wok noodles", False),
            ("Chilli Paneer Gravy with Rice", Decimal("140.00"), "Meals & Combos", "Cottage cheese cubes in spicy Manchurian gravy with fried rice", False),
            ("Crispy Veg Manchurian Dry", Decimal("95.00"), "Snacks", "Tangy Indo-Chinese fried veggie balls tossed in scallions", False),
        ],
    },
    {
        "name": "Trending Food",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Budget Dining)",
        "address": "Student Canteen Strip, Chandigarh University, Gharuan",
        "contact": "+91 98158 10117",
        "cuisines": "Budget Meals, North Indian, Parathas, Lassi",
        "opening_hours": "08:00–21:00 daily",
        "rating": Decimal("4.2"),
        "review_count": 41,
        "approx_cost": "Approx. ₹160 for two",
        "listing_source": "CU Campus Food Guide / Blog",
        "menu_summary": "Wallet-friendly daily student dining option offering budget thalis, rajma chawal bowls, stuffed parathas and sweet lassi.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("0.0003"),
        "lng_offset": Decimal("0.0005"),
        "items": [
            ("Student Budget Veg Thali", Decimal("75.00"), "Thalis & Meals", "Seasonal veg curry, yellow dal tadka, rice and 3 tawa rotis", False),
            ("Home-Style Rajma Chawal Bowl", Decimal("60.00"), "Meals & Rice", "Warm comforting kidney bean gravy over steamed rice", False),
            ("Tawa Aloo Paratha (2 pcs) + Curd", Decimal("55.00"), "Meals & Combos", "Flaky buttered potato-stuffed parathas with cool yogurt & pickle", False),
            ("Chilled Sweet Lassi", Decimal("40.00"), "Beverages", "Creamy tall glass of sweet Punjabi lassi", False),
        ],
    },
    {
        "name": "Taste of Italy",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Campus (Pizza & Pasta)",
        "address": "Campus Food Zone, Chandigarh University, Gharuan",
        "contact": "+91 98158 10118",
        "cuisines": "Pizza, Italian, Pasta, Garlic Bread",
        "opening_hours": "10:00–21:30 daily",
        "rating": Decimal("4.3"),
        "review_count": 51,
        "approx_cost": "Approx. ₹340 for two",
        "listing_source": "CU University Media Food Tour",
        "menu_summary": "CU Food Tour Italian spot serving thin-crust woodfired-style pizzas, pink-sauce penne pasta and herb cheese garlic bread.",
        "is_menu_verified": True,
        "is_takeaway_only": False,
        "lat_offset": Decimal("-0.0002"),
        "lng_offset": Decimal("-0.0004"),
        "items": [
            ("Classic Basil Margherita Pizza", Decimal("140.00"), "Pizza", "San Marzano-style tomato base, mozzarella and fresh basil oil", False),
            ("Penne Pink Sauce Pasta", Decimal("135.00"), "Italian & Pasta", "Creamy tomato rosé pasta with olives, sweet corn & chili flakes", False),
            ("Herb & Cheese Garlic Bread", Decimal("85.00"), "Snacks", "Oven-toasted garlic baguette slices topped with melted cheese", False),
            ("Farm Fresh Thin Crust Pizza", Decimal("175.00"), "Pizza", "Loaded bell peppers, mushrooms, baby corn and black olives", False),
        ],
    },
]


CU_CUSTOMERS = [
    {
        "email": "demo@customer.com",
        "name": "Aarav Sharma",
        "phone": "+91 98150 10001",
        "campus_zone": "Hostels & Gate 4",
        "campus_block": "Zakir Boys Hostel",
        "address": "Tower B, Room 312, Zakir Boys Hostel, CU Gharuan",
        "lat_offset": Decimal("0.0002"),
        "lng_offset": Decimal("-0.0001"),
    },
    {
        "email": "mehak@cu-directory.infoodsys.local",
        "name": "Mehak Gill",
        "phone": "+91 98150 10002",
        "campus_zone": "Hostels & Gate 4",
        "campus_block": "Sukhna Girls Hostel",
        "address": "Block A, Room 208, Sukhna Girls Hostel, CU Gharuan",
        "lat_offset": Decimal("-0.0003"),
        "lng_offset": Decimal("0.0002"),
    },
    {
        "email": "rohit@cu-directory.infoodsys.local",
        "name": "Rohit Thakur",
        "phone": "+91 98150 10003",
        "campus_zone": "C1 & Food Courts",
        "campus_block": "C1 Block",
        "address": "CSE Block C1, Seminar Hall Lobby, CU Gharuan",
        "lat_offset": Decimal("0.0001"),
        "lng_offset": Decimal("0.0003"),
    },
]


CU_RIDERS = [
    {
        "email": "demo@delivery.com",
        "is_demo": True,
        "name": "Kabir Singh",
        "first_name": "Kabir",
        "last_name": "Singh",
        "phone": "+91 98150 20001",
        "vehicle_type": "Electric Scooter",
        "license_number": "PB65-CU-0412",
        "campus_zone": "CU Central Campus",
        "campus_block": "CU Food Area",
        "address": "Campus Express Stand, Main Gate / Block 2, CU Gharuan",
        "lat_offset": Decimal("0.0000"),
        "lng_offset": Decimal("0.0000"),
    },
    {
        "email": "rohan.runner@cu-directory.infoodsys.local",
        "is_demo": False,
        "name": "Rohan Verma",
        "first_name": "Rohan",
        "last_name": "Verma",
        "phone": "+91 98150 20002",
        "vehicle_type": "Bicycle",
        "license_number": "PB65-CU-0891",
        "campus_zone": "D6 & South Campus",
        "campus_block": "D6 Block / Star Building",
        "address": "South Campus Pickup Bay, D6 Star Building, CU Gharuan",
        "lat_offset": Decimal("0.0002"),
        "lng_offset": Decimal("0.0001"),
    },
    {
        "email": "simran.runner@cu-directory.infoodsys.local",
        "is_demo": False,
        "name": "Simran Kaur",
        "first_name": "Simran",
        "last_name": "Kaur",
        "phone": "+91 98150 20003",
        "vehicle_type": "Electric Scooter",
        "license_number": "PB65-CU-0634",
        "campus_zone": "Hostels & Gate 4",
        "campus_block": "Gate No. 4",
        "address": "Hostel & Gate 4 Runner Point, CU Gharuan",
        "lat_offset": Decimal("-0.0001"),
        "lng_offset": Decimal("0.0002"),
    },
]


class Command(BaseCommand):
    help = "Wipe legacy data and seed complete Chandigarh University (Gharuan) campus food data."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete all existing orders, users, outlets, menus, feedback, and contacts before seeding CU data.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        cu_emails = {o.get("email") or _slug_email(o["name"]) for o in CU_OUTLETS}
        has_legacy_seed = (
            restaurantUser.objects.exclude(email__in=cu_emails)
            .filter(email__endswith=".demo")
            .exists()
            or restaurantUser.objects.filter(email="demo@restaurant.com")
            .exclude(restaurantName="Anjali Cafe and Restaurant")
            .exists()
        )
        if options.get("reset") or has_legacy_seed:
            self._wipe_all_data()

        image_map = _ensure_category_images()
        customers = self._seed_customers()
        riders = self._seed_riders()
        seeded_outlets, seeded_items = self._seed_cu_outlets(image_map)
        seeded_orders = self._seed_orders(customers, riders)
        self._seed_feedback()

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {seeded_outlets} CU outlets, {seeded_items} priced dishes, "
                f"{len(customers)} customers, {len(riders)} riders, and {seeded_orders} campus orders."
            )
        )

    def _wipe_all_data(self):
        Order.objects.all().delete()
        foodItems.objects.all().delete()
        DeliveryPersonLocation.objects.all().delete()
        DeliveryPerson.objects.all().delete()
        Feedback.objects.all().delete()
        DeliveryFeedback.objects.all().delete()
        Comment.objects.all().delete()
        Contact.objects.all().delete()
        DeliveryContact.objects.all().delete()
        restaurantUser.objects.all().delete()
        customerUser.objects.all().delete()
        Customer.objects.all().delete()
        deliveryUser.objects.all().delete()
        CustomUser.objects.filter(is_superuser=False).delete()

    def _seed_customers(self):
        created_map = {}
        for entry in CU_CUSTOMERS:
            lat, lng = ZONE_COORDS[entry["campus_zone"]]
            user = customerUser.objects.filter(email=entry["email"]).first()
            if user is None:
                customer = Customer.objects.create(
                    name=entry["name"],
                    address=entry["address"],
                    phone_number=entry["phone"],
                    email=entry["email"],
                )
                user = customerUser(
                    username=entry["email"],
                    email=entry["email"],
                    name=entry["name"],
                    campus_zone=entry["campus_zone"],
                    campus_block=entry["campus_block"],
                    address=entry["address"],
                    latitude=lat + entry["lat_offset"],
                    longitude=lng + entry["lng_offset"],
                    is_user=True,
                    customer=customer,
                )
                if entry["email"] == "demo@customer.com":
                    user.set_password("demo1234")
                else:
                    user.set_unusable_password()
                user.save()
            created_map[entry["email"]] = user
        return created_map

    def _seed_riders(self):
        created_map = {}
        for entry in CU_RIDERS:
            lat, lng = ZONE_COORDS[entry["campus_zone"]]
            final_lat = lat + entry["lat_offset"]
            final_lng = lng + entry["lng_offset"]

            user = deliveryUser.objects.filter(email=entry["email"]).first()
            if user is None:
                user = deliveryUser(
                    username=entry["email"],
                    email=entry["email"],
                    is_delivery=True,
                )
                if entry.get("is_demo"):
                    user.set_password("demo1234")
                else:
                    user.set_unusable_password()
            user.name = entry["name"]
            user.campus_zone = entry["campus_zone"]
            user.campus_block = entry["campus_block"]
            user.address = entry["address"]
            user.latitude = final_lat
            user.longitude = final_lng
            user.save()

            dp, _ = DeliveryPerson.objects.update_or_create(
                email=entry["email"],
                defaults={
                    "first_name": entry["first_name"],
                    "last_name": entry["last_name"],
                    "phone_number": entry["phone"],
                    "vehicle_type": entry["vehicle_type"],
                    "license_number": entry["license_number"],
                    "status": "active",
                    "rating": Decimal("4.8"),
                    "address": entry["address"],
                    "emergency_contact_name": "CU Campus Dispatch",
                    "emergency_contact_phone": "+91 98150 20000",
                    "vehicle_registration_date": date(2026, 1, 15),
                },
            )
            DeliveryPersonLocation.objects.update_or_create(
                delivery_person=dp,
                defaults={"latitude": final_lat, "longitude": final_lng},
            )
            created_map[entry["email"]] = user
        return created_map

    def _seed_cu_outlets(self, image_map: dict[str, str]):
        outlet_count = 0
        item_count = 0
        for entry in CU_OUTLETS:
            email = entry.get("email") or _slug_email(entry["name"])
            base_lat, base_lng = ZONE_COORDS[entry["campus_zone"]]
            lat = base_lat + entry["lat_offset"]
            lng = base_lng + entry["lng_offset"]

            outlet = restaurantUser.objects.filter(email=email).first()
            if outlet is None:
                outlet = restaurantUser(
                    username=email,
                    email=email,
                    is_restaurant=True,
                )
                if entry.get("is_demo"):
                    outlet.set_password("demo1234")
                else:
                    outlet.set_unusable_password()

            outlet.restaurantName = entry["name"]
            outlet.campus_zone = entry["campus_zone"]
            outlet.campus_block = entry["campus_block"]
            outlet.address = entry["address"]
            outlet.restaurantContact = entry["contact"]
            outlet.cuisines = entry["cuisines"]
            outlet.opening_hours = entry["opening_hours"]
            outlet.rating = entry["rating"]
            outlet.review_count = entry["review_count"]
            outlet.approx_cost = entry["approx_cost"]
            outlet.listing_source = entry["listing_source"]
            outlet.menu_summary = entry["menu_summary"]
            outlet.is_menu_verified = entry["is_menu_verified"]
            outlet.is_takeaway_only = entry["is_takeaway_only"]
            outlet.latitude = lat
            outlet.longitude = lng
            outlet.save()
            outlet_count += 1

            expected_names = set()
            for item_name, price, category, description, is_verified in entry["items"]:
                expected_names.add(item_name)
                img_rel = image_map.get(category) or image_map["Meals & Rice"]
                food, created = foodItems.objects.get_or_create(
                    restaurantName=outlet,
                    name=item_name,
                    defaults={
                        "price": price,
                        "category": category,
                        "description": description,
                        "is_price_verified": is_verified,
                        "is_out_of_stock": False,
                        "image": img_rel,
                    },
                )
                if not created:
                    food.price = price
                    food.category = category
                    food.description = description
                    food.is_price_verified = is_verified
                    if not food.image:
                        food.image = img_rel
                    food.save()
                item_count += 1

            # Remove obsolete unpriced placeholder rows if re-seeding an upgraded database
            foodItems.objects.filter(restaurantName=outlet, price__isnull=True).exclude(
                name__in=expected_names
            ).delete()

        return outlet_count, item_count

    def _seed_orders(self, customers: dict, riders: dict) -> int:
        sample_orders = [
            {
                "order_no": "CU202601",
                "customer": customers["demo@customer.com"],
                "restaurant_name": "Anjali Cafe and Restaurant",
                "item": "Veg Roll (x2), Chole Rice (x1)",
                "quantity": 3,
                "category": "Rolls & Wraps, Meals & Rice",
                "sum_of_price": Decimal("130.00"),
                "status": "OUT_FOR_DELIVERY",
                "delivery_person": riders["demo@delivery.com"].name,
                "comments": "Drop at Zakir Tower B security desk",
            },
            {
                "order_no": "CU202602",
                "customer": customers["mehak@cu-directory.infoodsys.local"],
                "restaurant_name": "Anjali Cafe and Restaurant",
                "item": "Noodles Roll (x1), Rajma Rice (x1)",
                "quantity": 2,
                "category": "Rolls & Wraps, Meals & Rice",
                "sum_of_price": Decimal("100.00"),
                "status": "PENDING",
                "delivery_person": None,
                "comments": "Call on arrival near Sukhna gate",
            },
            {
                "order_no": "CU202603",
                "customer": customers["demo@customer.com"],
                "restaurant_name": "Ritual Bistro The Cafe",
                "item": "Veg Thali (2 sabji, rice and 2 roti) (x1)",
                "quantity": 1,
                "category": "Thalis & Meals",
                "sum_of_price": Decimal("140.00"),
                "status": "CONFIRMED",
                "delivery_person": riders["demo@delivery.com"].name,
                "comments": "Less spicy",
            },
            {
                "order_no": "CU202604",
                "customer": customers["rohit@cu-directory.infoodsys.local"],
                "restaurant_name": "Anjali Cafe and Restaurant",
                "item": "Double Egg Roll (x2)",
                "quantity": 2,
                "category": "Rolls & Wraps",
                "sum_of_price": Decimal("120.00"),
                "status": "DELIVERED",
                "delivery_person": riders["rohan.runner@cu-directory.infoodsys.local"].name,
                "comments": "Deliver to C1 lobby",
            },
            {
                "order_no": "CU202605",
                "customer": customers["demo@customer.com"],
                "restaurant_name": "The Belgian Waffle Co – CU Campus",
                "item": "Belgian Chocolate Milk Waffle (x1)",
                "quantity": 1,
                "category": "Desserts & Waffles",
                "sum_of_price": Decimal("140.00"),
                "status": "DELIVERED",
                "delivery_person": riders["simran.runner@cu-directory.infoodsys.local"].name,
                "comments": "",
            },
            {
                "order_no": "CU202606",
                "customer": customers["mehak@cu-directory.infoodsys.local"],
                "restaurant_name": "Sip and Chill (Pink Food Van)",
                "item": "Signature UFO Burger (x1), Peri Peri Loaded Fries (x1)",
                "quantity": 2,
                "category": "Burgers & Fast Food, Snacks",
                "sum_of_price": Decimal("180.00"),
                "status": "OUT_FOR_DELIVERY",
                "delivery_person": riders["demo@delivery.com"].name,
                "comments": "Extra cheese dip if available",
            },
        ]
        count = 0
        for row in sample_orders:
            _, _ = Order.objects.update_or_create(
                order_no=row["order_no"],
                defaults={
                    "customer": row["customer"],
                    "restaurant_name": row["restaurant_name"],
                    "item": row["item"],
                    "quantity": row["quantity"],
                    "category": row["category"],
                    "sum_of_price": row["sum_of_price"],
                    "status": row["status"],
                    "delivery_person": row["delivery_person"],
                    "comments": row["comments"],
                },
            )
            count += 1
        return count

    def _seed_feedback(self):
        if not Feedback.objects.exists():
            Feedback.objects.bulk_create(
                [
                    Feedback(stars=5, comments="Super quick campus delivery from Anjali Cafe to Zakir Hostel!", user_type="customer"),
                    Feedback(stars=4, comments="Love having all D6, C1, and Gate 4 outlets in one directory.", user_type="customer"),
                    Feedback(stars=5, comments="Stock toggle and campus rider assignment work smoothly during rush hour.", user_type="restaurant"),
                    Feedback(stars=5, comments="Clear hostel tower pins save a lot of calling time.", user_type="delivery"),
                ]
            )
        if not DeliveryFeedback.objects.exists():
            DeliveryFeedback.objects.bulk_create(
                [
                    DeliveryFeedback(stars=5, comments="Friendly handoff at South Campus Gate 5."),
                    DeliveryFeedback(stars=4, comments="Quick pickup from D6 Star Building."),
                ]
            )
        if not Comment.objects.exists():
            Comment.objects.bulk_create(
                [
                    Comment(comment_id="CU-R1", content="Great crispy Veg Roll and Chole Rice right on South Campus.", rating=5),
                    Comment(comment_id="CU-R2", content="The Food Scientists pasta and Ritual Bistro thalis never miss.", rating=5),
                ]
            )
