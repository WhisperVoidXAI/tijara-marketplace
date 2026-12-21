"""Request bodies. Responses are plain dictionaries built in ``serializers``."""

from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, field_validator

from .models import CouponKind, PaymentMethod, ProductStatus, Role, StoreStatus


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)
    phone: str | None = Field(default=None, max_length=30)
    city: str | None = Field(default=None, max_length=60)


class StoreApplyIn(BaseModel):
    """Sign up as a vendor: creates the account and a store waiting for approval."""

    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)
    phone: str | None = Field(default=None, max_length=30)
    store_name_en: str = Field(min_length=2, max_length=120)
    store_name_ar: str = Field(min_length=2, max_length=120)
    city: str = Field(default="Amman", max_length=60)


class CartLine(BaseModel):
    variant_id: int
    quantity: int = Field(ge=1, le=20)


class QuoteIn(BaseModel):
    items: list[CartLine] = Field(max_length=60)
    coupon: str | None = Field(default=None, max_length=30)


class AddressIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=30)
    city: str = Field(min_length=2, max_length=60)
    area: str = Field(min_length=2, max_length=120)
    street: str = Field(min_length=2, max_length=200)
    notes: str | None = Field(default=None, max_length=300)


class CheckoutIn(QuoteIn):
    address: AddressIn
    payment_method: PaymentMethod


class VariantIn(BaseModel):
    id: int | None = None
    options: dict[str, str] = Field(default_factory=dict)
    price_delta: float = Field(default=0, ge=-10000, le=10000)
    stock: int = Field(default=0, ge=0, le=100000)


class ProductIn(BaseModel):
    category_id: int
    title_en: str = Field(min_length=3, max_length=200)
    title_ar: str = Field(min_length=2, max_length=200)
    brand: str = Field(default="", max_length=80)
    description_en: str = Field(default="", max_length=5000)
    description_ar: str = Field(default="", max_length=5000)
    price: float = Field(gt=0, le=100000)
    compare_at: float | None = Field(default=None, gt=0, le=100000)
    images: list[str] = Field(default_factory=list, max_length=8)
    attributes: dict[str, str] = Field(default_factory=dict)
    tags: list[str] = Field(default_factory=list, max_length=20)
    status: ProductStatus = ProductStatus.active
    variants: list[VariantIn] = Field(min_length=1, max_length=60)

    @field_validator("images")
    @classmethod
    def _https_only(cls, images: list[str]) -> list[str]:
        for url in images:
            if not url.startswith("https://"):
                raise ValueError("Images must be https URLs")
        return images


class ProductPatch(BaseModel):
    status: ProductStatus | None = None
    price: float | None = Field(default=None, gt=0, le=100000)
    compare_at: float | None = Field(default=None, ge=0, le=100000)


class StockIn(BaseModel):
    stock: int = Field(ge=0, le=100000)


class ShipIn(BaseModel):
    carrier: str | None = Field(default=None, max_length=40)
    tracking_number: str | None = Field(default=None, max_length=40)


class NoteIn(BaseModel):
    note: str | None = Field(default=None, max_length=300)


class ReviewIn(BaseModel):
    item_id: int
    rating: int = Field(ge=1, le=5)
    title: str = Field(default="", max_length=120)
    body: str = Field(default="", max_length=3000)


class ReplyIn(BaseModel):
    reply: str = Field(min_length=2, max_length=1000)


class ReturnIn(BaseModel):
    item_id: int
    reason: str = Field(pattern="^(damaged|not_as_described|wrong_item|size|changed_mind|other)$")
    note: str = Field(default="", max_length=500)


class ResolveIn(BaseModel):
    approve: bool


class CouponIn(BaseModel):
    code: str = Field(min_length=3, max_length=30, pattern=r"^[A-Za-z0-9_-]+$")
    kind: CouponKind
    value: float = Field(gt=0, le=10000)
    min_subtotal: float = Field(default=0, ge=0)
    max_discount: float | None = Field(default=None, gt=0)
    usage_limit: int | None = Field(default=None, ge=1)
    ends_at: datetime | None = None

    @field_validator("value")
    @classmethod
    def _percent_range(cls, v: float, info) -> float:
        if info.data.get("kind") == CouponKind.percent and v > 90:
            raise ValueError("A percentage coupon cannot exceed 90%")
        return v


class CouponPatch(BaseModel):
    active: bool


class StoreSettingsIn(BaseModel):
    tagline_en: str = Field(default="", max_length=200)
    tagline_ar: str = Field(default="", max_length=200)
    shipping_fee: float = Field(ge=0, le=100)
    free_shipping_over: float | None = Field(default=None, ge=0, le=10000)
    ships_in_days: int = Field(ge=0, le=30)


class StoreStatusIn(BaseModel):
    status: StoreStatus


class CommissionIn(BaseModel):
    commission_rate: float = Field(ge=0, le=0.5)


class UserAdminIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)
    role: Role


class UserPatch(BaseModel):
    active: bool | None = None


class DescribeIn(BaseModel):
    title_en: str = Field(min_length=3, max_length=200)
    title_ar: str = Field(default="", max_length=200)
    brand: str = Field(default="", max_length=80)
    category_id: int
    attributes: dict[str, str] = Field(default_factory=dict)


class PriceCheckIn(BaseModel):
    title_en: str = Field(min_length=3, max_length=200)
    category_id: int
    price: float = Field(gt=0)
    product_id: int | None = None
