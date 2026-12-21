"""Text normalisation shared by search, recommendations and review analysis.

Arabic and English are handled side by side: Arabic is normalised (diacritics, tatweel and the
alef / yaa / taa-marbuta variants) and lightly stemmed; English is lower-cased and de-pluralised.
Synonyms map words from both languages onto one concept, so "هاتف" finds a "smartphone".
"""

from __future__ import annotations

import re

_DIACRITICS = re.compile("[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]")
_TOKEN = re.compile(r"[a-z0-9]+|[\u0621-\u064a]+")
_ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
_AR_PREFIXES = ("وال", "بال", "فال", "كال", "لل", "ال")
_AR_SUFFIXES = ("ات", "ون", "ين", "ها", "ية", "ه")

STOPWORDS = {
    "a", "an", "and", "the", "for", "with", "of", "in", "on", "to", "my", "me", "i", "is", "it", "this", "that",
    "be", "are", "was", "very", "so", "but", "or", "at", "by", "from", "as", "its", "has", "have", "just",
    "في", "من", "على", "الى", "إلى", "الي", "مع", "عن", "او", "أو", "و", "هذا", "هذه", "ذلك", "كان", "انا", "أنا",
    "هو", "هي", "ما", "ان", "إن", "أن", "لي", "كل", "جدا", "جدًا", "بس",
}  # fmt: skip

# Concept groups: every word in a group also indexes (and queries) the group's first word.
SYNONYMS: list[tuple[str, ...]] = [
    ("phone", "smartphone", "mobile", "cellphone", "هاتف", "جوال", "موبايل", "تلفون", "تليفون", "خلوي"),
    ("laptop", "ultrabook", "macbook", "لابتوب", "حاسوب", "كمبيوتر", "حاسب", "لاب"),
    ("headphone", "headset", "earphone", "earbud", "سماعه", "سماعات"),
    ("speaker", "soundbar", "سبيكر", "مكبر"),
    ("watch", "smartwatch", "ساعه", "ساعات"),
    ("camera", "كاميرا", "كاميرات"),
    ("tablet", "ipad", "تابلت", "لوحي"),
    ("keyboard", "كيبورد", "لوحه"),
    ("mouse", "ماوس", "فاره"),
    ("shirt", "tshirt", "tee", "top", "قميص", "تيشيرت", "بلوزه"),
    ("jeans", "denim", "جينز", "بنطلون", "بنطال"),
    ("jacket", "coat", "hoodie", "sweatshirt", "جاكيت", "معطف", "هودي", "جاكيتات"),
    ("dress", "فستان", "فساتين"),
    ("shoe", "sneaker", "trainer", "footwear", "حذاء", "احذيه", "بوط", "كوتشي", "سنيكرز"),
    ("bag", "handbag", "backpack", "purse", "شنطه", "حقيبه", "حقائب", "شنط"),
    ("sunglasses", "glasses", "نظاره", "نظارات"),
    ("cap", "hat", "قبعه", "كاب"),
    ("sofa", "couch", "كنبه", "اريكه", "كنب"),
    ("chair", "stool", "armchair", "كرسي", "كراسي"),
    ("lamp", "light", "lighting", "اضاءه", "مصباح", "لمبه", "ابجوره"),
    ("mug", "cup", "كوب", "مج", "فنجان", "اكواب"),
    ("blender", "mixer", "خلاط"),
    ("cookware", "pan", "pot", "طنجره", "مقلاه", "قدر"),
    ("pillow", "cushion", "مخده", "وساده"),
    ("perfume", "fragrance", "cologne", "scent", "oud", "عطر", "عطور", "عود", "برفان"),
    ("skincare", "serum", "cream", "moisturizer", "lotion", "كريم", "سيروم", "مرطب", "بشره"),
    ("makeup", "cosmetic", "lipstick", "مكياج", "ميكاب", "احمر"),
    ("gym", "fitness", "workout", "training", "رياضه", "لياقه", "جيم", "تمارين"),
    ("yoga", "mat", "يوغا", "سجاده"),
    ("bike", "bicycle", "cycling", "دراجه", "بسكليت", "سيكل"),
    ("tent", "camping", "خيمه", "تخييم", "رحلات"),
    ("bottle", "flask", "قنينه", "مطاره", "زجاجه"),
    ("ball", "football", "soccer", "كره", "طابه"),
    ("toy", "game", "kids", "children", "لعبه", "العاب", "اطفال", "ولاد"),
    ("coffee", "espresso", "قهوه", "بن", "اسبريسو"),
    ("tea", "شاي"),
    ("chocolate", "شوكولاته", "شوكولا"),
    ("honey", "عسل"),
    ("oil", "olive", "زيت", "زيتون"),
    ("notebook", "journal", "دفتر", "مفكره"),
    ("pen", "marker", "pencil", "قلم", "اقلام"),
    ("gift", "هديه", "هدايا"),
    ("wireless", "bluetooth", "لاسلكي", "بلوتوث"),
    ("leather", "جلد", "جلدي"),
    ("cotton", "قطن", "قطني"),
]

COLORS: dict[str, tuple[str, ...]] = {
    "Black": ("black", "اسود", "سوداء", "سودا"),
    "White": ("white", "ابيض", "بيضاء", "بيضا"),
    "Red": ("red", "احمر", "حمراء", "حمرا"),
    "Blue": ("blue", "navy", "ازرق", "زرقاء", "كحلي"),
    "Green": ("green", "اخضر", "خضراء", "زيتي"),
    "Grey": ("grey", "gray", "silver", "رمادي", "فضي", "سكني"),
    "Brown": ("brown", "tan", "camel", "بني", "جملي"),
    "Pink": ("pink", "زهري", "وردي"),
    "Beige": ("beige", "بيج", "كريمي"),
    "Gold": ("gold", "ذهبي"),
}


def normalize(text: str) -> str:
    text = text.lower().translate(_ARABIC_DIGITS)
    text = _DIACRITICS.sub("", text).replace("\u0640", "")
    text = re.sub("[إأآٱ]", "ا", text)
    return text.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")


def _stem_ar(token: str) -> str:
    for prefix in _AR_PREFIXES:
        if token.startswith(prefix) and len(token) - len(prefix) >= 3:
            token = token[len(prefix) :]
            break
    for suffix in _AR_SUFFIXES:
        if token.endswith(suffix) and len(token) - len(suffix) >= 3:
            return token[: -len(suffix)]
    return token


def _stem_en(token: str) -> str:
    if len(token) <= 3 or token.isdigit():
        return token
    if token.endswith("ies") and len(token) > 4:
        return token[:-3] + "y"
    if token.endswith(("ches", "shes", "sses", "xes")):
        return token[:-2]
    if token.endswith("s") and not token.endswith(("ss", "us", "is")):
        return token[:-1]
    return token


def stem(token: str) -> str:
    return _stem_ar(token) if "\u0621" <= token[0] <= "\u064a" else _stem_en(token)


def _build_concepts() -> dict[str, str]:
    """word → concept token. Concept tokens start with "~" so they never collide with a real word:
    an exact word match then scores higher than a synonym-only match."""
    concepts: dict[str, str] = {}
    for group in SYNONYMS:
        head = "~" + stem(normalize(group[0]))
        for word in group:
            for form in {normalize(word), stem(normalize(word))}:
                concepts.setdefault(form, head)
    return concepts


CONCEPTS = _build_concepts()
COLOR_WORDS = {normalize(w): name for name, words in COLORS.items() for w in words}


def raw_tokens(text: str) -> list[str]:
    return _TOKEN.findall(normalize(text))


def tokens(text: str, *, keep_stopwords: bool = False) -> list[str]:
    """Normalised, stemmed tokens, each followed by its concept when it has one."""
    out: list[str] = []
    for tok in raw_tokens(text):
        if not keep_stopwords and tok in STOPWORDS:
            continue
        stemmed = stem(tok)
        out.append(stemmed)
        concept = CONCEPTS.get(tok) or CONCEPTS.get(stemmed)
        if concept:
            out.append(concept)
    return out


def edit_distance(a: str, b: str, limit: int = 2) -> int:
    """Damerau–Levenshtein distance with an early exit once it exceeds ``limit``."""
    if abs(len(a) - len(b)) > limit:
        return limit + 1
    prev2: list[int] = []
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i] + [0] * len(b)
        for j, cb in enumerate(b, 1):
            cost = 0 if ca == cb else 1
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
            if i > 1 and j > 1 and ca == b[j - 2] and a[i - 2] == cb:
                cur[j] = min(cur[j], prev2[j - 2] + 1)
        if min(cur) > limit:
            return limit + 1
        prev2, prev = prev, cur
    return prev[-1]
