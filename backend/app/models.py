"""Domain model.

A customer's checkout creates one ``Order``. It is split into one ``StoreOrder`` per vendor, and
each store order is fulfilled, shipped, paid out and returned on its own. Money is stored in
Jordanian dinars, rounded to two decimals at every step (see ``services.money``).
"""

import enum
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Enum, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    """Naive local time; the marketplace works in a single (Amman) timezone."""
    return datetime.now().replace(microsecond=0)


class Role(enum.StrEnum):
    admin = "admin"
    vendor = "vendor"
    customer = "customer"


class StoreStatus(enum.StrEnum):
    pending = "pending"
    approved = "approved"
    suspended = "suspended"


class ProductStatus(enum.StrEnum):
    draft = "draft"
    active = "active"
    archived = "archived"


class PaymentMethod(enum.StrEnum):
    card = "card"
    cliq = "cliq"
    cod = "cod"


class PaymentStatus(enum.StrEnum):
    paid = "paid"
    pending = "pending"  # cash on delivery, collected when the last parcel arrives
    refunded = "refunded"
    partially_refunded = "partially_refunded"


class FulfilmentStatus(enum.StrEnum):
    on_hold = "on_hold"  # waiting for a manual risk review
    pending = "pending"
    processing = "processing"
    shipped = "shipped"
    delivered = "delivered"
    cancelled = "cancelled"


# Parcels that are not (yet) sales: excluded from revenue, GMV, balances and demand.
NOT_SALES = (FulfilmentStatus.cancelled, FulfilmentStatus.on_hold)


class ReturnStatus(enum.StrEnum):
    requested = "requested"
    refunded = "refunded"
    rejected = "rejected"


class PayoutStatus(enum.StrEnum):
    requested = "requested"
    paid = "paid"


class CouponKind(enum.StrEnum):
    percent = "percent"
    fixed = "fixed"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    phone: Mapped[str | None] = mapped_column(String(30))
    city: Mapped[str | None] = mapped_column(String(60))
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[Role] = mapped_column(Enum(Role))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    store: Mapped["Store | None"] = relationship(back_populates="owner", uselist=False)


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id"), index=True)
    name_en: Mapped[str] = mapped_column(String(80))
    name_ar: Mapped[str] = mapped_column(String(80))
    icon: Mapped[str] = mapped_column(String(40), default="package")
    commission_rate: Mapped[float] = mapped_column(Float, default=0.1)
    position: Mapped[int] = mapped_column(Integer, default=0)

    parent: Mapped["Category | None"] = relationship(remote_side="Category.id")


class Store(Base):
    __tablename__ = "stores"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name_en: Mapped[str] = mapped_column(String(120))
    name_ar: Mapped[str] = mapped_column(String(120))
    tagline_en: Mapped[str] = mapped_column(String(200), default="")
    tagline_ar: Mapped[str] = mapped_column(String(200), default="")
    city: Mapped[str] = mapped_column(String(60), default="Amman")
    color: Mapped[str] = mapped_column(String(9), default="#6d28d9")
    banner: Mapped[str | None] = mapped_column(String(300))
    status: Mapped[StoreStatus] = mapped_column(Enum(StoreStatus), default=StoreStatus.pending, index=True)
    shipping_fee: Mapped[float] = mapped_column(Float, default=2.5)
    free_shipping_over: Mapped[float | None] = mapped_column(Float, default=40)
    ships_in_days: Mapped[int] = mapped_column(Integer, default=2)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    owner: Mapped[User] = relationship(back_populates="store")


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("stores.id"), index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    sku: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    brand: Mapped[str] = mapped_column(String(80), default="")
    title_en: Mapped[str] = mapped_column(String(200))
    title_ar: Mapped[str] = mapped_column(String(200))
    description_en: Mapped[str] = mapped_column(Text, default="")
    description_ar: Mapped[str] = mapped_column(Text, default="")
    price: Mapped[float] = mapped_column(Float)
    compare_at: Mapped[float | None] = mapped_column(Float)  # list price shown struck through when on sale
    images: Mapped[list] = mapped_column(JSON, default=list)
    attributes: Mapped[dict] = mapped_column(JSON, default=dict)  # e.g. {"Material": "Cotton"}
    tags: Mapped[list] = mapped_column(JSON, default=list)  # extra search keywords, English and Arabic
    status: Mapped[ProductStatus] = mapped_column(Enum(ProductStatus), default=ProductStatus.active, index=True)
    rating_avg: Mapped[float] = mapped_column(Float, default=0)
    rating_count: Mapped[int] = mapped_column(Integer, default=0)
    sold_count: Mapped[int] = mapped_column(Integer, default=0)
    views: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    store: Mapped[Store] = relationship()
    category: Mapped[Category] = relationship()
    variants: Mapped[list["Variant"]] = relationship(
        back_populates="product", cascade="all, delete-orphan", order_by="Variant.id"
    )


class Variant(Base):
    __tablename__ = "variants"

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True)
    sku: Mapped[str] = mapped_column(String(60), unique=True)
    options: Mapped[dict] = mapped_column(JSON, default=dict)  # {"Color": "Black", "Size": "M"}
    price_delta: Mapped[float] = mapped_column(Float, default=0)
    stock: Mapped[int] = mapped_column(Integer, default=0)

    product: Mapped[Product] = relationship(back_populates="variants")

    @property
    def price(self) -> float:
        return round(self.product.price + self.price_delta, 2)

    @property
    def label(self) -> str:
        return " / ".join(str(v) for v in self.options.values()) or "Default"


class Coupon(Base):
    __tablename__ = "coupons"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    store_id: Mapped[int | None] = mapped_column(ForeignKey("stores.id"), index=True)  # None: platform-funded
    kind: Mapped[CouponKind] = mapped_column(Enum(CouponKind))
    value: Mapped[float] = mapped_column(Float)
    min_subtotal: Mapped[float] = mapped_column(Float, default=0)
    max_discount: Mapped[float | None] = mapped_column(Float)
    usage_limit: Mapped[int | None] = mapped_column(Integer)
    used_count: Mapped[int] = mapped_column(Integer, default=0)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    store: Mapped[Store | None] = relationship()


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str] = mapped_column(String(24), unique=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    address: Mapped[dict] = mapped_column(JSON, default=dict)
    payment_method: Mapped[PaymentMethod] = mapped_column(Enum(PaymentMethod))
    payment_status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus))
    coupon_code: Mapped[str | None] = mapped_column(String(30))
    subtotal: Mapped[float] = mapped_column(Float)
    shipping: Mapped[float] = mapped_column(Float)
    discount: Mapped[float] = mapped_column(Float, default=0)
    total: Mapped[float] = mapped_column(Float)
    refunded: Mapped[float] = mapped_column(Float, default=0)
    risk_score: Mapped[int] = mapped_column(Integer, default=0)
    risk_reasons: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    customer: Mapped[User] = relationship()
    store_orders: Mapped[list["StoreOrder"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", order_by="StoreOrder.id"
    )


class StoreOrder(Base):
    """The part of an order one vendor fulfils: its own parcel, shipping, commission and payout."""

    __tablename__ = "store_orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("stores.id"), index=True)
    status: Mapped[FulfilmentStatus] = mapped_column(Enum(FulfilmentStatus), index=True)
    subtotal: Mapped[float] = mapped_column(Float)
    shipping: Mapped[float] = mapped_column(Float)
    store_discount: Mapped[float] = mapped_column(Float, default=0)  # funded by the vendor
    platform_discount: Mapped[float] = mapped_column(Float, default=0)  # funded by the marketplace
    commission: Mapped[float] = mapped_column(Float)
    carrier: Mapped[str | None] = mapped_column(String(40))
    tracking_number: Mapped[str | None] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    shipped_at: Mapped[datetime | None] = mapped_column(DateTime)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime, index=True)

    order: Mapped[Order] = relationship(back_populates="store_orders")
    store: Mapped[Store] = relationship()
    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="store_order", cascade="all, delete-orphan", order_by="OrderItem.id"
    )
    events: Mapped[list["OrderEvent"]] = relationship(
        back_populates="store_order", cascade="all, delete-orphan", order_by="OrderEvent.id"
    )

    @property
    def payable(self) -> float:
        """What the customer pays for this parcel."""
        return round(self.subtotal + self.shipping - self.store_discount - self.platform_discount, 2)

    @property
    def vendor_net(self) -> float:
        """What the vendor earns: their goods and shipping, less their own discount and the commission."""
        return round(self.subtotal + self.shipping - self.store_discount - self.commission, 2)


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    store_order_id: Mapped[int] = mapped_column(ForeignKey("store_orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    variant_id: Mapped[int] = mapped_column(ForeignKey("variants.id"))
    title: Mapped[str] = mapped_column(String(200))
    variant_label: Mapped[str] = mapped_column(String(120), default="")
    image: Mapped[str | None] = mapped_column(String(300))
    unit_price: Mapped[float] = mapped_column(Float)
    quantity: Mapped[int] = mapped_column(Integer)
    commission_rate: Mapped[float] = mapped_column(Float)

    store_order: Mapped[StoreOrder] = relationship(back_populates="items")
    product: Mapped[Product] = relationship()
    return_request: Mapped["ReturnRequest | None"] = relationship(back_populates="item", uselist=False)
    review: Mapped["Review | None"] = relationship(back_populates="item", uselist=False)

    @property
    def line_total(self) -> float:
        return round(self.unit_price * self.quantity, 2)


class OrderEvent(Base):
    __tablename__ = "order_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    store_order_id: Mapped[int] = mapped_column(ForeignKey("store_orders.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(30))
    note: Mapped[str | None] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    store_order: Mapped[StoreOrder] = relationship(back_populates="events")


class ReturnRequest(Base):
    __tablename__ = "returns"

    id: Mapped[int] = mapped_column(primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("order_items.id"), unique=True)
    reason: Mapped[str] = mapped_column(String(40))
    note: Mapped[str] = mapped_column(String(500), default="")
    status: Mapped[ReturnStatus] = mapped_column(Enum(ReturnStatus), default=ReturnStatus.requested, index=True)
    amount: Mapped[float] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime)

    item: Mapped[OrderItem] = relationship(back_populates="return_request")


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (UniqueConstraint("item_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    item_id: Mapped[int | None] = mapped_column(ForeignKey("order_items.id"))  # verified purchase
    rating: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(120), default="")
    body: Mapped[str] = mapped_column(Text, default="")
    language: Mapped[str] = mapped_column(String(2), default="en")
    sentiment: Mapped[float] = mapped_column(Float, default=0)  # -1 … 1, from the local analyser
    aspects: Mapped[dict] = mapped_column(JSON, default=dict)  # {"quality": 1, "delivery": -1}
    helpful: Mapped[int] = mapped_column(Integer, default=0)
    reply: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    user: Mapped[User] = relationship()
    product: Mapped[Product] = relationship()
    item: Mapped[OrderItem | None] = relationship(back_populates="review")


class Wish(Base):
    __tablename__ = "wishlist"
    __table_args__ = (UniqueConstraint("user_id", "product_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Payout(Base):
    __tablename__ = "payouts"

    id: Mapped[int] = mapped_column(primary_key=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("stores.id"), index=True)
    amount: Mapped[float] = mapped_column(Float)
    status: Mapped[PayoutStatus] = mapped_column(Enum(PayoutStatus), default=PayoutStatus.requested)
    reference: Mapped[str | None] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime)

    store: Mapped[Store] = relationship()


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(30))
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(String(400), default="")
    link: Mapped[str | None] = mapped_column(String(200))
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(60))
    entity: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[int] = mapped_column(Integer)
    detail: Mapped[str | None] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    user: Mapped[User | None] = relationship()
