"""Static demo catalogue: categories, stores and product lines used by the seed.

Brands and stores are fictional. Photos are from Unsplash.
"""

from __future__ import annotations


def img(photo_id: str) -> str:
    return f"https://images.unsplash.com/photo-{photo_id}?auto=format&fit=crop&w=900&q=80"


P = {
    # electronics
    "phone_hand": "1511707171634-5f897ff02aa9",
    "phone_wood": "1592899677977-9c10ca588bbd",
    "phone_android": "1598327105666-5b89351aff97",
    "phone_violet": "1610945265064-0e34e5519bbf",
    "laptop_desk": "1496181133206-80ce9b88a853",
    "laptop_violet": "1517336714731-489689fd1ca8",
    "laptop_glow": "1525547719571-a2d4ac8945e2",
    "laptop_silver": "1588872657578-7efd1f1555ed",
    "headphones_yellow": "1505740420928-5e560c06d30e",
    "headphones_white": "1583394838336-acd977736f90",
    "earbuds_red": "1546435770-a3e426bf472b",
    "earbuds_white": "1606220588913-b3aacb4d2f46",
    "earbuds_case": "1590658268037-6bf12165a8df",
    "watch_white": "1523275335684-37898b6baf30",
    "watch_apps": "1579586337278-3befd40fd17a",
    "watch_black": "1546868871-7041f2a55e12",
    "speaker_portable": "1545454675-3531b543be5d",
    "speaker_shelf": "1545454675-3531b543be5d",
    "camera_instant": "1516035069371-29a1b244cc32",
    "camera_dslr": "1516035069371-29a1b244cc32",
    "mouse": "1527864550417-7fd91fc51a46",
    "keyboard": "1587829741301-dc798b83add3",
    "tablet": "1544244015-0df4b3ffc6b0",
    # fashion
    "tee_white": "1521572163474-6864f9cf17ab",
    "tee_print": "1576566588028-4147f3842f27",
    "jeans": "1542272604-787c3835535d",
    "jacket_leather": "1551028719-00167b16eac5",
    "jacket_bomber": "1591047139829-d91aecb6caea",
    "dress_red": "1595777457583-95e059d581b8",
    "sneaker_red": "1608667508764-33cf0726b13a",
    "sneaker_tan": "1626947346165-4c2288dadc2a",
    "sneaker_grey": "1608667508764-33cf0726b13a",
    "sneaker_lime": "1603808033192-082d6919d3e1",
    "sneaker_white": "1622760807800-66cf1466fc08",
    "handbag_red": "1584917865442-de89df76afd3",
    "backpack": "1553062407-98eeb64c6a62",
    "crossbody": "1600857062241-98e5dba7f214",
    "sunglasses_black": "1572635196237-14b3f281503f",
    "sunglasses_round": "1511499767150-a48a237f0083",
    "cap": "1521369909029-2afed882baee",
    "sweatshirt": "1620799140408-edc6dcb6d633",
    "tee_black": "1618354691373-d851c5c3a990",
    "shirt_formal": "1620012253295-c15cc3e65df4",
    "outfit_flatlay": "1556905055-8f358a7a47b2",
    # home
    "sofa_green": "1555041469-a586c61ea9bc",
    "chair_yellow": "1586023492125-27b2c045efd7",
    "armchair_white": "1567538096630-e0c55bd6374c",
    "stool": "1503602642458-232111445657",
    "floor_lamp": "1507473885765-e6ed057f782c",
    "pendant_lamp": "1513506003901-1e6a229e2d15",
    "mug_white": "1514228742587-6b1558fcca3d",
    "ceramic_cups": "1610701596007-11502861dcfa",
    "sofa_brown": "1578500494198-246f612d3b3d",
    "pillow": "1584100936595-c0654b55a2e2",
    "blender": "1585515320310-259814833e62",
    "kitchen": "1556911220-bff31c812dba",
    "living_room": "1616486338812-3dadae4b4ace",
    "chair_white": "1517705008128-361805f42e86",
    # beauty
    "skincare_tube": "1631729371254-42c2892f0e6e",
    "cream_tube": "1620916566398-39f1143ab7be",
    "skincare_pair": "1608248597279-f99d160bfcbc",
    "makeup_flatlay": "1596462502278-27bfdc403348",
    "makeup_kit": "1512496015851-a90fb38ba796",
    "skincare_box": "1571781926291-c477ebfd024b",
    "perfume_amber": "1588405748880-12d1d2a59f75",
    "perfume_shelf": "1615634260167-c8cdede054de",
    "skincare_bottles": "1611930022073-b7a4ba5fcccd",
    "serum": "1608571423902-eed4a5ad8108",
    "skincare_flatlay": "1612817288484-6f916006741a",
    # sports
    "gym_lift": "1517836357463-d25dfeac3438",
    "battle_ropes": "1599058917212-d750089bc07e",
    "workout_mat": "1571019613454-1cb2f99b2d8b",
    "yoga_mats": "1601925260368-ae2f83cf8b7f",
    "yoga_mat_dark": "1592432678016-e910b452f9a2",
    "bike_city": "1485965120184-e220f721d03e",
    "bike_road": "1532298229144-0ec0c57515c7",
    "tent": "1504280390367-361c6d9f38f4",
    "bottle": "1602143407151-7111542de6e8",
    "football": "1551958219-acbc608c6377",
    "yoga_pose": "1575052814086-f385e2e2ad1b",
    # kids
    "toy_robots": "1596461404969-9ae70f2830c1",
    "toy_train": "1587654780291-39c9404d746b",
    "toy_bricks": "1545558014-8692077e9b5c",
    "toy_baby": "1515488042361-ee00e0ddd4e4",
    # grocery
    "coffee_bag": "1559056199-641a0ac8b55e",
    "coffee_beans": "1447933601403-0c6688de566e",
    "latte": "1495474472287-4d71bcdd2085",
    "olive_oil": "1474979266404-7eaacbcd87c5",
    "honey": "1558642452-9d2a7deb7f62",
    "tea_pot": "1564890369478-c89ca6d9cde9",
    "tea_cup": "1571934811356-5cc061b6821f",
    "chocolates": "1599599810769-bcde5a160d32",
    "chocolate_bar": "1606312619070-d48b4c652a52",
    # stationery
    "books": "1512820790803-83ca734da794",
    "notebook": "1531346878377-a5be20888e57",
    "planner": "1501618669935-18b6ecb13d6d",
    "markers": "1456735190827-d1262f71b8a3",
}

# slug, English, Arabic, lucide icon, commission, sub-categories (slug, English, Arabic)
CATEGORIES = [
    ("electronics", "Electronics", "إلكترونيات", "smartphone", 0.07, [
        ("phones", "Phones", "هواتف"),
        ("laptops", "Laptops", "لابتوبات"),
        ("audio", "Audio", "سماعات وصوتيات"),
        ("wearables", "Wearables", "ساعات ذكية"),
        ("cameras", "Cameras", "كاميرات"),
        ("computer-accessories", "Computer accessories", "ملحقات الكمبيوتر"),
    ]),
    ("fashion", "Fashion", "أزياء", "shirt", 0.15, [
        ("men", "Men", "رجالي"),
        ("women", "Women", "نسائي"),
        ("shoes", "Shoes", "أحذية"),
        ("bags", "Bags", "حقائب"),
        ("accessories", "Accessories", "إكسسوارات"),
    ]),
    ("home", "Home & Kitchen", "المنزل والمطبخ", "sofa", 0.12, [
        ("furniture", "Furniture", "أثاث"),
        ("lighting", "Lighting", "إضاءة"),
        ("kitchen", "Kitchen", "المطبخ"),
        ("decor", "Decor & bedding", "ديكور ومفروشات"),
    ]),
    ("beauty", "Beauty", "الجمال والعناية", "sparkles", 0.14, [
        ("skincare", "Skincare", "العناية بالبشرة"),
        ("fragrance", "Fragrance", "عطور"),
        ("makeup", "Makeup", "مكياج"),
    ]),
    ("sports", "Sports & Outdoors", "رياضة ورحلات", "dumbbell", 0.11, [
        ("fitness", "Fitness", "لياقة بدنية"),
        ("cycling", "Cycling", "دراجات"),
        ("outdoor", "Outdoor", "رحلات وتخييم"),
    ]),
    ("kids", "Toys & Kids", "ألعاب وأطفال", "baby", 0.12, [("toys", "Toys", "ألعاب")]),
    ("grocery", "Gourmet & Coffee", "قهوة ومأكولات فاخرة", "coffee", 0.09, [
        ("coffee-tea", "Coffee & tea", "قهوة وشاي"),
        ("pantry", "Pantry & sweets", "مونة وحلويات"),
    ]),
    ("books", "Books & Stationery", "كتب وقرطاسية", "pen-tool", 0.1, [("stationery", "Stationery", "قرطاسية")]),
]  # fmt: skip

# slug, English, Arabic, tagline EN, tagline AR, city, brand colour, banner photo, sub-categories it sells,
# vendor (name, e-mail), shipping fee, free shipping over, ships in days
STORES = [
    ("nova-electronics", "Nova Electronics", "نوفا للإلكترونيات", "Phones, laptops and the gear around them", "هواتف ولابتوبات وكل ما يلزمها", "Amman", "#4f46e5", "laptop_glow", ["phones", "laptops", "computer-accessories"], ("Omar Haddad", "vendor@tijara.dev"), 0, None, 1),
    ("soundhouse", "SoundHouse", "بيت الصوت", "Hear, wear and capture more", "اسمع والبس والتقط أكثر", "Amman", "#0f766e", "headphones_yellow", ["audio", "wearables", "cameras"], ("Rami Khoury", "rami@tijara.dev"), 2.0, 60, 2),
    ("rawabi-fashion", "Rawabi Fashion", "روابي للأزياء", "Everyday style, made to last", "أناقة يومية تدوم", "Amman", "#be185d", "outfit_flatlay", ["men", "women"], ("Lina Saleh", "lina@tijara.dev"), 2.5, 40, 2),
    ("step-up", "Step Up", "ستيب أب", "Sneakers, bags and the finishing touch", "أحذية وحقائب ولمسة أخيرة", "Irbid", "#ea580c", "sneaker_white", ["shoes", "bags", "accessories"], ("Yazan Obeidat", "yazan@tijara.dev"), 2.5, 50, 3),
    ("bayt-living", "Bayt Living", "بيت للأثاث", "Furniture and light for calm homes", "أثاث وإضاءة لبيوت هادئة", "Amman", "#a16207", "living_room", ["furniture", "lighting"], ("Dana Masri", "dana@tijara.dev"), 7.5, 300, 5),
    ("matbakhi", "Matbakhi", "مطبخي", "Kitchen and table essentials", "أساسيات المطبخ والمائدة", "Zarqa", "#b91c1c", "kitchen", ["kitchen", "decor"], ("Huda Nimri", "huda@tijara.dev"), 2.5, 35, 2),
    ("dead-sea-glow", "Dead Sea Glow", "توهّج البحر الميت", "Mineral skincare from the lowest place on earth", "عناية بالبشرة من أخفض بقعة على الأرض", "Aqaba", "#0e7490", "skincare_bottles", ["skincare"], ("Sara Haddadin", "sara@tijara.dev"), 2.0, 30, 2),
    ("oud-and-musk", "Oud & Musk", "عود ومسك", "Fragrance and colour", "عطور وألوان", "Amman", "#7c2d12", "perfume_shelf", ["fragrance", "makeup"], ("Nour Abbadi", "nour@tijara.dev"), 2.0, 45, 1),
    ("peak-sports", "Peak Sports", "قمّة للرياضة", "Train, ride and explore", "تمرّن واركب واستكشف", "Amman", "#15803d", "gym_lift", ["fitness", "cycling", "outdoor"], ("Khaled Zoubi", "khaled@tijara.dev"), 3.0, 75, 3),
    ("little-stars", "Little Stars", "نجوم صغيرة", "Toys that grow with them", "ألعاب تكبر معهم", "Irbid", "#d97706", "toy_bricks", ["toys"], ("Rana Hijazi", "rana@tijara.dev"), 2.0, 30, 2),
    ("mocha-roastery", "Mocha Roastery", "محمصة موكا", "Fresh roasts and Jordanian pantry classics", "تحميص طازج ومونة أردنية أصيلة", "Amman", "#78350f", "coffee_beans", ["coffee-tea", "pantry"], ("Tariq Shami", "tariq@tijara.dev"), 1.5, 25, 1),
    ("qalam", "Qalam", "قلم", "Paper, pens and planning", "ورق وأقلام وتخطيط", "Salt", "#1d4ed8", "markers", ["stationery"], ("Maha Qasem", "maha@tijara.dev"), 1.5, 20, 2),
]  # fmt: skip

PENDING_STORE = ("zaytouna", "Zaytouna Organics", "زيتونة العضوية", "Organic olive oil and za'atar from Ajloun", "زيت زيتون وزعتر عضوي من عجلون", "Ajloun", "#4d7c0f", "olive_oil", ["pantry"], ("Faisal Rawashdeh", "faisal@tijara.dev"), 2.0, 30, 3)  # fmt: skip

# Variant axes per sub-category: name → list of (value, price delta)
AXES: dict[str, dict[str, list[tuple[str, float]]]] = {
    "phones": {"Color": [("Black", 0), ("Silver", 0), ("Blue", 0)], "Storage": [("128 GB", 0), ("256 GB", 60), ("512 GB", 150)]},
    "laptops": {"Memory": [("16 GB", 0), ("32 GB", 120)], "Storage": [("512 GB", 0), ("1 TB", 90)]},
    "audio": {"Color": [("Black", 0), ("White", 0)]},
    "wearables": {"Color": [("Black", 0), ("Silver", 0)], "Band": [("S/M", 0), ("M/L", 0)]},
    "cameras": {"Color": [("Black", 0), ("White", 0)]},
    "computer-accessories": {"Color": [("Black", 0), ("White", 0)]},
    "men": {"Size": [("S", 0), ("M", 0), ("L", 0), ("XL", 0)]},
    "women": {"Size": [("XS", 0), ("S", 0), ("M", 0), ("L", 0)]},
    "shoes": {"Size": [("40", 0), ("41", 0), ("42", 0), ("43", 0), ("44", 0), ("45", 0)]},
    "bags": {"Color": [("Black", 0), ("Brown", 0)]},
    "accessories": {"Color": [("Black", 0), ("Brown", 0)]},
    "furniture": {"Color": [("Green", 0), ("Grey", 0), ("Beige", 20)]},
    "lighting": {"Finish": [("Black", 0), ("White", 0), ("Brass", 15)]},
    "kitchen": {"Color": [("White", 0), ("Black", 0)]},
    "decor": {"Size": [("Standard", 0), ("Large", 6)]},
    "skincare": {"Size": [("30 ml", 0), ("50 ml", 6)]},
    "fragrance": {"Size": [("50 ml", 0), ("100 ml", 25)]},
    "makeup": {"Shade": [("Light", 0), ("Medium", 0), ("Deep", 0)]},
    "fitness": {"Color": [("Black", 0), ("Green", 0)]},
    "cycling": {"Frame": [("S", 0), ("M", 0), ("L", 0)]},
    "outdoor": {"Color": [("Green", 0), ("Grey", 0)]},
    "toys": {},
    "coffee-tea": {"Weight": [("250 g", 0), ("500 g", 6), ("1 kg", 14)]},
    "pantry": {"Size": [("Regular", 0), ("Family", 5)]},
    "stationery": {"Color": [("Black", 0), ("Blue", 0)]},
}  # fmt: skip

# sub-category → product lines: (title EN, title AR, brand, base price, photos, attributes, tags)
PRODUCTS: dict[str, list[tuple]] = {
    "phones": [
        ("Nova X12 smartphone", "هاتف نوفا X12", "Nova", 329, ["phone_hand", "phone_wood"], {"Screen": "6.4\" OLED", "Camera": "50 MP", "Battery": "4,500 mAh"}, "5g android"),
        ("Nova X12 Pro smartphone", "هاتف نوفا X12 برو", "Nova", 549, ["phone_violet", "phone_hand"], {"Screen": "6.7\" OLED 120 Hz", "Camera": "108 MP", "Battery": "5,000 mAh"}, "5g flagship"),
        ("Zenith Z9 smartphone", "هاتف زينيث Z9", "Zenith", 699, ["phone_wood", "phone_violet"], {"Screen": "6.6\" AMOLED", "Camera": "64 MP triple", "Battery": "4,800 mAh"}, "5g flagship"),
        ("Zenith Z9 Lite smartphone", "هاتف زينيث Z9 لايت", "Zenith", 239, ["phone_android", "phone_hand"], {"Screen": "6.5\" LCD", "Camera": "48 MP", "Battery": "5,000 mAh"}, "budget"),
        ("Aurex A5 smartphone", "هاتف أوريكس A5", "Aurex", 189, ["phone_android"], {"Screen": "6.5\" LCD", "Camera": "50 MP", "Battery": "6,000 mAh"}, "budget long battery"),
        ("Aurex A7 Ultra smartphone", "هاتف أوريكس A7 ألترا", "Aurex", 879, ["phone_violet", "phone_wood"], {"Screen": "6.8\" AMOLED 144 Hz", "Camera": "200 MP", "Battery": "5,500 mAh"}, "5g flagship camera"),
        ("Kite S3 compact smartphone", "هاتف كايت S3 المدمج", "Kite", 269, ["phone_hand", "phone_android"], {"Screen": "6.1\" OLED", "Camera": "48 MP", "Battery": "4,000 mAh"}, "compact"),
    ],
    "laptops": [
        ("Zenith Book 14 laptop", "لابتوب زينيث بوك 14", "Zenith", 649, ["laptop_desk", "laptop_silver"], {"Processor": "8-core", "Display": "14\" 2.2K", "Weight": "1.3 kg"}, "ultrabook work"),
        ("Zenith Book Pro 16 laptop", "لابتوب زينيث بوك برو 16", "Zenith", 1290, ["laptop_violet", "laptop_glow"], {"Processor": "12-core", "Display": "16\" 3K 120 Hz", "Weight": "2.0 kg"}, "creator pro"),
        ("Vertex Air 13 laptop", "لابتوب فيرتكس إير 13", "Vertex", 579, ["laptop_glow", "laptop_desk"], {"Processor": "8-core", "Display": "13.3\" FHD", "Weight": "1.1 kg"}, "light student"),
        ("Vertex Studio 15 laptop", "لابتوب فيرتكس ستوديو 15", "Vertex", 999, ["laptop_violet", "laptop_silver"], {"Processor": "10-core", "Display": "15.6\" OLED", "Graphics": "Dedicated 8 GB"}, "gaming creator"),
        ("Nova Slim 14 laptop", "لابتوب نوفا سليم 14", "Nova", 529, ["laptop_silver", "laptop_desk"], {"Processor": "6-core", "Display": "14\" FHD", "Weight": "1.4 kg"}, "office student"),
        ("Aurex Creator 16 laptop", "لابتوب أوريكس كرييتور 16", "Aurex", 1490, ["laptop_glow", "laptop_violet"], {"Processor": "14-core", "Display": "16\" mini-LED", "Graphics": "Dedicated 12 GB"}, "creator gaming pro"),
    ],
    "audio": [
        ("Pulse Studio wireless ANC headphones", "سماعات بلس ستوديو لاسلكية بعزل الضوضاء", "Pulse", 149, ["headphones_white", "headphones_yellow"], {"Battery": "35 h", "Noise cancelling": "Active"}, "bluetooth noise cancelling"),
        ("Pulse Over-Ear wireless headphones", "سماعات بلس لاسلكية فوق الأذن", "Pulse", 79, ["headphones_yellow", "headphones_white"], {"Battery": "40 h", "Connection": "Bluetooth 5.3"}, "bluetooth"),
        ("Pulse Buds Pro earbuds", "سماعات بلس بودز برو", "Pulse", 99, ["earbuds_white", "earbuds_case"], {"Battery": "8 h + 24 h case", "Noise cancelling": "Active"}, "true wireless earbuds"),
        ("Lumo Buds Lite earbuds", "سماعات لومو بودز لايت", "Lumo", 29, ["earbuds_case", "earbuds_white"], {"Battery": "6 h + 18 h case", "Water resistance": "IPX4"}, "true wireless budget"),
        ("Kite Sport wireless earbuds", "سماعات كايت سبورت اللاسلكية", "Kite", 45, ["earbuds_red", "earbuds_case"], {"Battery": "9 h", "Water resistance": "IPX5"}, "sport running gym"),
        ("Lumo Boom portable speaker", "سماعة لومو بوم المحمولة", "Lumo", 59, ["speaker_portable"], {"Battery": "12 h", "Water resistance": "IPX7"}, "bluetooth outdoor"),
        ("Vertex bookshelf speakers (pair)", "سماعات فيرتكس للرف (زوج)", "Vertex", 189, ["speaker_shelf"], {"Power": "2 × 40 W", "Inputs": "Bluetooth, optical, RCA"}, "hifi home audio"),
    ],
    "wearables": [
        ("Orbit Watch 4 smartwatch", "ساعة أوربت 4 الذكية", "Orbit", 219, ["watch_black", "watch_apps"], {"Display": "1.9\" AMOLED", "Battery": "2 days", "Sensors": "Heart rate, SpO2, GPS"}, "fitness tracker"),
        ("Orbit Watch 4 Sport smartwatch", "ساعة أوربت 4 سبورت الذكية", "Orbit", 249, ["watch_apps", "watch_black"], {"Display": "1.9\" AMOLED", "Battery": "3 days", "Water resistance": "5 ATM"}, "fitness running"),
        ("Zenith Fit Round smartwatch", "ساعة زينيث فيت الدائرية", "Zenith", 139, ["watch_white"], {"Display": "1.4\" AMOLED", "Battery": "10 days", "Sensors": "Heart rate, sleep"}, "fitness tracker"),
        ("Kite Band 3 fitness tracker", "سوار كايت 3 لتتبع اللياقة", "Kite", 39, ["watch_white", "watch_black"], {"Battery": "14 days", "Water resistance": "5 ATM"}, "fitness band budget"),
    ],
    "cameras": [
        ("Lumo Snap instant camera", "كاميرا لومو سناب الفورية", "Lumo", 89, ["camera_instant"], {"Film": "Instant square", "Flash": "Auto"}, "polaroid gift"),
        ("Aurex M50 mirrorless camera", "كاميرا أوريكس M50 بدون مرآة", "Aurex", 749, ["camera_dslr"], {"Sensor": "24 MP APS-C", "Video": "4K 30p"}, "photography vlog"),
        ("Aurex M90 mirrorless camera kit", "طقم كاميرا أوريكس M90 بدون مرآة", "Aurex", 1190, ["camera_dslr"], {"Sensor": "33 MP full frame", "Video": "4K 60p"}, "photography pro"),
    ],
    "computer-accessories": [
        ("Vertex silent wireless mouse", "ماوس فيرتكس لاسلكي صامت", "Vertex", 19, ["mouse"], {"Connection": "2.4 GHz + Bluetooth", "Battery": "18 months"}, "wireless office"),
        ("Vertex low-profile wireless keyboard", "لوحة مفاتيح فيرتكس لاسلكية نحيفة", "Vertex", 45, ["keyboard"], {"Layout": "Arabic / English", "Battery": "Rechargeable"}, "wireless office arabic"),
        ("Nova Tab 11 tablet", "تابلت نوفا 11", "Nova", 299, ["tablet"], {"Display": "11\" 2.5K", "Storage": "128 GB"}, "tablet drawing"),
        ("Nova Tab 11 keyboard folio", "غطاء نوفا تاب 11 مع لوحة مفاتيح", "Nova", 59, ["keyboard", "tablet"], {"Compatible with": "Nova Tab 11"}, "tablet case"),
    ],
    "men": [
        ("Rawabi essential cotton T-shirt", "تيشيرت روابي القطني الأساسي", "Rawabi", 9, ["tee_white", "tee_black"], {"Material": "100% cotton", "Fit": "Regular"}, "tshirt basic"),
        ("Rawabi heavyweight black tee", "تيشيرت روابي الأسود الثقيل", "Rawabi", 12, ["tee_black", "tee_white"], {"Material": "240 gsm cotton", "Fit": "Relaxed"}, "tshirt"),
        ("Urban Petra graphic tee", "تيشيرت أوربان بترا المطبوع", "Urban Petra", 14, ["tee_print"], {"Material": "Cotton", "Print": "Screen print"}, "tshirt graphic"),
        ("Strada slim-fit jeans", "جينز سترادا ضيق", "Strada", 29, ["jeans", "outfit_flatlay"], {"Material": "Stretch denim", "Fit": "Slim"}, "denim pants"),
        ("Strada leather biker jacket", "جاكيت سترادا الجلدي", "Strada", 119, ["jacket_leather"], {"Material": "Genuine leather", "Lining": "Quilted"}, "leather jacket winter"),
        ("Urban Petra bomber jacket", "جاكيت أوربان بترا بومبر", "Urban Petra", 49, ["jacket_bomber"], {"Material": "Nylon", "Lining": "Satin"}, "jacket"),
        ("Rawabi oxford shirt", "قميص روابي أكسفورد", "Rawabi", 24, ["shirt_formal"], {"Material": "Cotton oxford", "Collar": "Button-down"}, "shirt formal office"),
        ("Urban Petra fleece sweatshirt", "سويت شيرت أوربان بترا الصوفي", "Urban Petra", 22, ["sweatshirt"], {"Material": "Cotton fleece"}, "sweatshirt winter"),
    ],
    "women": [
        ("Qamar flowing maxi dress", "فستان قمر الطويل الانسيابي", "Qamar", 45, ["dress_red"], {"Material": "Chiffon", "Length": "Maxi"}, "dress evening"),
        ("Linen & Co relaxed linen shirt", "قميص لينن آند كو الكتان", "Linen & Co", 27, ["outfit_flatlay", "tee_white"], {"Material": "100% linen"}, "shirt summer"),
        ("Sahara knit cardigan", "كارديغان صحارى المحبوك", "Sahara", 32, ["sweatshirt", "outfit_flatlay"], {"Material": "Wool blend"}, "cardigan winter"),
        ("Qamar wide-leg jeans", "جينز قمر الواسع", "Qamar", 34, ["jeans"], {"Material": "Denim", "Fit": "Wide leg"}, "denim pants"),
        ("Sahara cotton everyday tee", "تيشيرت صحارى القطني اليومي", "Sahara", 10, ["tee_white"], {"Material": "Organic cotton"}, "tshirt basic"),
    ],
    "shoes": [
        ("Stride Runner 2 running shoes", "حذاء سترايد رنر 2 للجري", "Stride", 69, ["sneaker_red", "sneaker_lime"], {"Upper": "Engineered mesh", "Drop": "8 mm"}, "running sneakers"),
        ("Stride Court classic sneakers", "حذاء سترايد كورت الكلاسيكي", "Stride", 55, ["sneaker_white", "sneaker_grey"], {"Upper": "Leather", "Sole": "Rubber cupsole"}, "sneakers casual white"),
        ("Aero Lite training shoes", "حذاء إيرو لايت للتمارين", "Aero", 59, ["sneaker_lime", "sneaker_red"], {"Upper": "Knit", "Weight": "240 g"}, "gym training sneakers"),
        ("Trek suede sneakers", "حذاء تريك الشمواه", "Trek", 49, ["sneaker_tan"], {"Upper": "Suede", "Sole": "Gum rubber"}, "sneakers casual"),
        ("Aero Street knit sneakers", "حذاء إيرو ستريت المحبوك", "Aero", 45, ["sneaker_grey", "sneaker_white"], {"Upper": "Knit", "Insole": "Memory foam"}, "sneakers walking"),
    ],
    "bags": [
        ("Lina structured leather handbag", "حقيبة لينا الجلدية", "Lina", 79, ["handbag_red"], {"Material": "Genuine leather", "Strap": "Detachable"}, "handbag women"),
        ("Lina everyday crossbody bag", "حقيبة لينا الكروس اليومية", "Lina", 42, ["crossbody"], {"Material": "Vegan leather"}, "crossbody women"),
        ("Nomad 22 L daily backpack", "حقيبة ظهر نوماد اليومية 22 لتر", "Nomad", 35, ["backpack"], {"Capacity": "22 L", "Laptop sleeve": "15.6\""}, "backpack laptop school"),
    ],
    "accessories": [
        ("Strada classic sunglasses", "نظارة سترادا الشمسية الكلاسيكية", "Strada", 25, ["sunglasses_black"], {"Lenses": "Polarised UV400"}, "sunglasses"),
        ("Strada round metal sunglasses", "نظارة سترادا الدائرية المعدنية", "Strada", 29, ["sunglasses_round"], {"Lenses": "UV400", "Frame": "Metal"}, "sunglasses"),
        ("Urban Petra twill cap", "قبعة أوربان بترا", "Urban Petra", 9, ["cap"], {"Material": "Cotton twill", "Fit": "Adjustable"}, "cap hat"),
    ],
    "furniture": [
        ("Nordic Nest velvet 3-seater sofa", "كنبة نورديك نِست مخمل لثلاثة أشخاص", "Nordic Nest", 549, ["sofa_green", "living_room"], {"Width": "210 cm", "Frame": "Solid wood"}, "sofa living room"),
        ("Oak & Ash modular sofa", "كنبة أوك آند آش المعيارية", "Oak & Ash", 690, ["sofa_brown", "living_room"], {"Width": "240 cm", "Fabric": "Performance weave"}, "sofa living room"),
        ("Nordic Nest accent armchair", "كرسي نورديك نِست المنفرد", "Nordic Nest", 179, ["chair_yellow", "armchair_white"], {"Seat height": "44 cm"}, "chair armchair"),
        ("Bayt bouclé lounge chair", "كرسي بيت بوكليه للاسترخاء", "Bayt", 219, ["armchair_white"], {"Fabric": "Bouclé", "Legs": "Oak"}, "chair armchair"),
        ("Oak & Ash wooden bar stool", "كرسي بار أوك آند آش الخشبي", "Oak & Ash", 45, ["stool"], {"Height": "65 cm", "Material": "Beech"}, "stool kitchen"),
        ("Bayt moulded dining chair", "كرسي سفرة بيت المقولب", "Bayt", 39, ["chair_white"], {"Material": "Polypropylene + beech legs"}, "chair dining"),
    ],
    "lighting": [
        ("Luma arc floor lamp", "مصباح أرضي لوما المقوّس", "Luma", 89, ["floor_lamp"], {"Height": "165 cm", "Bulb": "E27"}, "lamp floor"),
        ("Luma dome pendant light", "إضاءة لوما المعلقة", "Luma", 49, ["pendant_lamp"], {"Diameter": "38 cm", "Bulb": "E27"}, "lamp pendant ceiling"),
        ("Bayt reading floor lamp", "مصباح بيت للقراءة", "Bayt", 69, ["floor_lamp", "living_room"], {"Height": "150 cm", "Dimmable": "Yes"}, "lamp reading"),
    ],
    "kitchen": [
        ("Fakhar stoneware mug set (4)", "طقم أكواب فخّار الحجرية (4)", "Fakhar", 18, ["ceramic_cups", "mug_white"], {"Capacity": "350 ml", "Dishwasher safe": "Yes"}, "mug cup set gift"),
        ("Fakhar classic white mug", "كوب فخّار الأبيض الكلاسيكي", "Fakhar", 5, ["mug_white"], {"Capacity": "300 ml"}, "mug cup"),
        ("Chef's Table high-speed blender", "خلاط طاولة الشيف عالي السرعة", "Chef's Table", 79, ["blender"], {"Power": "1,200 W", "Jar": "1.8 L"}, "blender smoothie"),
        ("Chef's Table 10-piece cookware set", "طقم أواني طاولة الشيف 10 قطع", "Chef's Table", 129, ["kitchen"], {"Coating": "Ceramic non-stick", "Induction": "Yes"}, "cookware pots pans"),
        ("Moda Home espresso cup set", "طقم فناجين إسبريسو مودا هوم", "Moda Home", 15, ["ceramic_cups"], {"Pieces": "6 cups + saucers"}, "cup espresso gift"),
    ],
    "decor": [
        ("Moda Home hotel pillow", "مخدة مودا هوم الفندقية", "Moda Home", 14, ["pillow"], {"Fill": "Microfibre", "Size": "50 × 70 cm"}, "pillow bedding"),
        ("Bayt linen cushion cover", "غطاء وسادة بيت الكتان", "Bayt", 9, ["pillow", "living_room"], {"Material": "Linen", "Size": "45 × 45 cm"}, "cushion decor"),
        ("Fakhar hand-thrown ceramic set", "طقم فخّار الخزفي المشغول يدويًا", "Fakhar", 26, ["ceramic_cups"], {"Pieces": "4"}, "ceramic decor gift"),
    ],
    "skincare": [
        ("Dead Sea Glow mineral moisturiser", "مرطب توهّج البحر الميت المعدني", "Dead Sea Glow", 16, ["cream_tube", "skincare_pair"], {"Skin type": "All", "Key ingredient": "Dead Sea minerals"}, "cream moisturizer face"),
        ("Dead Sea Glow mud mask", "قناع طين توهّج البحر الميت", "Dead Sea Glow", 12, ["skincare_pair", "skincare_bottles"], {"Skin type": "Oily / combination"}, "mask mud face"),
        ("Pure Botanica vitamin C serum", "سيروم بيور بوتانيكا بفيتامين سي", "Pure Botanica", 22, ["serum", "skincare_flatlay"], {"Concentration": "15% vitamin C"}, "serum brightening face"),
        ("Pure Botanica gentle cleanser", "غسول بيور بوتانيكا اللطيف", "Pure Botanica", 11, ["skincare_tube", "skincare_box"], {"Skin type": "Sensitive"}, "cleanser face wash"),
        ("Dead Sea Glow body butter", "زبدة الجسم من توهّج البحر الميت", "Dead Sea Glow", 13, ["skincare_bottles", "skincare_flatlay"], {"Key ingredient": "Shea + Dead Sea salt"}, "body cream"),
        ("Velvet SPF 50 daily sunscreen", "واقي شمس فيلفت اليومي SPF 50", "Velvet", 15, ["skincare_box", "skincare_tube"], {"Protection": "SPF 50 PA++++"}, "sunscreen spf face"),
    ],
    "fragrance": [
        ("Oud & Musk Royal Oud eau de parfum", "عطر عود ومسك رويال عود", "Oud & Musk", 65, ["perfume_amber", "perfume_shelf"], {"Notes": "Oud, rose, amber", "Concentration": "EDP"}, "perfume oud oriental gift"),
        ("Arabian Nights white musk", "مسك أبيض ليالي عربية", "Arabian Nights", 29, ["perfume_shelf"], {"Notes": "White musk, jasmine"}, "perfume musk"),
        ("Amber House Saffron & Amber", "عطر بيت العنبر زعفران وعنبر", "Amber House", 54, ["perfume_amber"], {"Notes": "Saffron, amber, sandalwood", "Concentration": "EDP"}, "perfume oriental gift"),
        ("Oud & Musk Citrus Breeze", "عطر عود ومسك نسمة الحمضيات", "Oud & Musk", 39, ["perfume_shelf", "perfume_amber"], {"Notes": "Bergamot, neroli, cedar", "Concentration": "EDT"}, "perfume fresh summer"),
    ],
    "makeup": [
        ("Velvet matte lipstick", "أحمر شفاه فيلفت المطفي", "Velvet", 9, ["makeup_flatlay"], {"Finish": "Matte", "Wear": "12 h"}, "lipstick makeup"),
        ("Velvet everyday makeup kit", "طقم مكياج فيلفت اليومي", "Velvet", 35, ["makeup_kit", "makeup_flatlay"], {"Pieces": "8"}, "makeup kit gift"),
        ("Velvet soft-focus foundation", "كريم أساس فيلفت الناعم", "Velvet", 18, ["makeup_kit"], {"Coverage": "Medium", "Finish": "Natural"}, "foundation makeup"),
    ],
    "fitness": [
        ("Peak adjustable dumbbell (24 kg)", "دمبل قمّة القابل للتعديل (24 كغ)", "Peak", 149, ["gym_lift"], {"Range": "2.5–24 kg"}, "dumbbell weights gym home"),
        ("Flex battle rope (12 m)", "حبل فلكس للتمارين (12 م)", "Flex", 39, ["battle_ropes"], {"Length": "12 m", "Diameter": "38 mm"}, "rope gym training"),
        ("Flex non-slip yoga mat", "سجادة فلكس لليوغا مانعة للانزلاق", "Flex", 19, ["yoga_mats", "yoga_pose"], {"Thickness": "6 mm", "Material": "TPE"}, "yoga mat"),
        ("Flex pro cork yoga mat", "سجادة فلكس برو الفلين لليوغا", "Flex", 35, ["yoga_mat_dark", "yoga_mats"], {"Thickness": "5 mm", "Material": "Cork + rubber"}, "yoga mat"),
        ("Peak home workout mat", "سجادة قمّة للتمارين المنزلية", "Peak", 15, ["workout_mat"], {"Size": "183 × 61 cm"}, "mat gym home"),
    ],
    "cycling": [
        ("Velo City 7-speed bike", "دراجة فيلو سيتي بسبع سرعات", "Velo", 289, ["bike_city"], {"Gears": "7-speed", "Wheels": "700c"}, "bike city commute"),
        ("Velo Aero road bike", "دراجة فيلو إيرو للطرق", "Velo", 790, ["bike_road"], {"Frame": "Aluminium", "Gears": "2 × 11"}, "bike road racing"),
    ],
    "outdoor": [
        ("Trailhead 4-person dome tent", "خيمة تريلهيد لأربعة أشخاص", "Trailhead", 89, ["tent"], {"Capacity": "4 people", "Waterproof": "3,000 mm"}, "tent camping wadi rum"),
        ("Trailhead insulated steel bottle", "مطارة تريلهيد الحرارية", "Trailhead", 15, ["bottle"], {"Capacity": "750 ml", "Keeps cold": "24 h"}, "bottle water"),
        ("Peak match football", "كرة قمّة للمباريات", "Peak", 19, ["football"], {"Size": "5", "Stitching": "Thermal bonded"}, "football ball"),
    ],
    "toys": [
        ("Brickly creative bricks (500 pcs)", "مكعبات بريكلي الإبداعية (500 قطعة)", "Brickly", 25, ["toy_bricks"], {"Age": "4+", "Pieces": "500"}, "bricks building kids"),
        ("Woody wooden train set", "طقم قطار وودي الخشبي", "Woody", 29, ["toy_train"], {"Age": "3+", "Material": "Beech wood"}, "train wooden kids"),
        ("Little Stars robot collection", "مجموعة روبوتات نجوم صغيرة", "Little Stars", 22, ["toy_robots"], {"Age": "5+"}, "robots kids collection"),
        ("Little Stars baby play set", "طقم ألعاب نجوم صغيرة للرضّع", "Little Stars", 19, ["toy_baby"], {"Age": "0–2"}, "baby soft toys"),
        ("Brickly city builder kit", "طقم بريكلي لبناء المدينة", "Brickly", 39, ["toy_bricks"], {"Age": "6+", "Pieces": "820"}, "bricks building kids"),
    ],
    "coffee-tea": [
        ("Mocha Ethiopia Yirgacheffe beans", "بن موكا إثيوبيا يرغاشيفي", "Mocha", 9, ["coffee_bag", "coffee_beans"], {"Roast": "Light", "Notes": "Jasmine, citrus"}, "coffee beans specialty"),
        ("Mocha house espresso blend", "خلطة موكا للإسبريسو", "Mocha", 7, ["coffee_beans", "latte"], {"Roast": "Medium-dark", "Notes": "Chocolate, caramel"}, "coffee espresso"),
        ("Mocha Arabic coffee with cardamom", "قهوة موكا عربية بالهيل", "Mocha", 6, ["coffee_beans", "coffee_bag"], {"Roast": "Light", "Spice": "Cardamom"}, "coffee arabic qahwa cardamom"),
        ("Jordan Valley sage tea", "شاي بالمرمية من وادي الأردن", "Jordan Valley", 4, ["tea_cup", "tea_pot"], {"Type": "Black tea + sage"}, "tea sage"),
        ("Jordan Valley chamomile infusion", "منقوع البابونج من وادي الأردن", "Jordan Valley", 4, ["tea_pot", "tea_cup"], {"Type": "Herbal"}, "tea herbal"),
    ],
    "pantry": [
        ("Jordan Valley extra virgin olive oil", "زيت زيتون بكر ممتاز من وادي الأردن", "Jordan Valley", 12, ["olive_oil"], {"Harvest": "2026", "Acidity": "< 0.5%"}, "olive oil"),
        ("Sidr wildflower honey", "عسل سدر بالأزهار البرية", "Sidr", 15, ["honey"], {"Weight": "500 g", "Origin": "Ajloun"}, "honey natural"),
        ("Cacao Lab dark chocolate bar 70%", "لوح شوكولاتة كاكاو لاب داكنة 70%", "Cacao Lab", 3.5, ["chocolate_bar"], {"Cocoa": "70%"}, "chocolate dark"),
        ("Cacao Lab pralines gift box", "علبة هدايا شوكولاتة كاكاو لاب", "Cacao Lab", 14, ["chocolates", "chocolate_bar"], {"Pieces": "24"}, "chocolate gift box"),
    ],
    "stationery": [
        ("Qalam dotted A5 notebook", "دفتر قلم المنقّط A5", "Qalam", 6, ["notebook"], {"Pages": "192", "Paper": "100 gsm"}, "notebook journal bullet"),
        ("Paperline 24 dual-tip markers", "أقلام بيبرلاين ثنائية الرأس (24)", "Paperline", 12, ["markers"], {"Colours": "24"}, "markers pens drawing"),
        ("Qalam weekly planner 2027", "مخطط قلم الأسبوعي 2027", "Qalam", 9, ["planner", "notebook"], {"Layout": "Week on two pages"}, "planner journal"),
        ("Paperline reading set (3 journals)", "طقم دفاتر بيبرلاين (3)", "Paperline", 11, ["books", "notebook"], {"Pieces": "3"}, "notebook gift"),
    ],
}  # fmt: skip

ARABIC_FIRST = ["أحمد", "محمد", "عمر", "يزن", "ليث", "زيد", "سامي", "رامي", "خالد", "فادي", "هاني", "مالك", "نور", "سارة", "ليلى", "رنا", "دانا", "هبة", "ريم", "جنى", "مريم", "تالا", "لين", "سلمى"]  # fmt: skip
LATIN_FIRST = ["Ahmad", "Mohammad", "Omar", "Yazan", "Laith", "Zaid", "Sami", "Rami", "Khaled", "Fadi", "Hani", "Malek", "Nour", "Sara", "Layla", "Rana", "Dana", "Hiba", "Reem", "Jana", "Maryam", "Tala", "Leen", "Salma"]  # fmt: skip
LAST = ["Haddad", "Khoury", "Masri", "Nimri", "Zoubi", "Obeidat", "Abbadi", "Shami", "Hijazi", "Qasem", "Saleh", "Awamleh", "Rawashdeh", "Tamimi", "Majali", "Odeh"]  # fmt: skip
CITIES = [("Amman", 0.62), ("Irbid", 0.12), ("Zarqa", 0.1), ("Aqaba", 0.06), ("Salt", 0.05), ("Madaba", 0.05)]
