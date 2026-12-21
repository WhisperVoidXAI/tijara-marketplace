import re
import time
from collections import defaultdict, deque

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select

from ..config import get_settings
from ..deps import DB, CurrentUser, audit
from ..models import Role, Store, StoreStatus, User
from ..schemas import LoginIn, RegisterIn, StoreApplyIn
from ..security import create_access_token, hash_password, verify_password
from ..serializers import user_out
from ..services import admins, commit, notify

router = APIRouter(prefix="/api/auth", tags=["auth"])

_attempts: dict[str, deque[float]] = defaultdict(deque)


def _throttle(key: str) -> None:
    """Sliding-window limit on failed logins per e-mail, against password guessing."""
    settings = get_settings()
    window = _attempts[key]
    now = time.monotonic()
    while window and now - window[0] > settings.login_window_seconds:
        window.popleft()
    if len(window) >= settings.login_attempts:
        retry = int(settings.login_window_seconds - (now - window[0])) + 1
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts, try again later", {"Retry-After": str(retry)}
        )


def _token(user: User) -> dict:
    return {
        "access_token": create_access_token(user.id, user.role.value),
        "token_type": "bearer",
        "user": user_out(user),
    }


def _email_free(db, email: str) -> None:
    if db.scalar(select(User).where(func.lower(User.email) == email.lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")


@router.post("/login")
def login(body: LoginIn, db: DB) -> dict:
    key = body.email.lower()
    _throttle(key)
    user = db.scalar(select(User).where(func.lower(User.email) == key))
    if user is None or not verify_password(body.password, user.password_hash):
        _attempts[key].append(time.monotonic())
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    if not user.active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account is disabled")
    _attempts.pop(key, None)
    return _token(user)


@router.post("/register", status_code=201)
def register(body: RegisterIn, db: DB) -> dict:
    """Self-service sign-up creates a shopper account."""
    _email_free(db, body.email)
    user = User(
        name=body.name,
        email=body.email.lower(),
        phone=body.phone,
        city=body.city,
        password_hash=hash_password(body.password),
        role=Role.customer,
    )
    db.add(user)
    db.flush()
    audit(db, user, "register", "user", user.id)
    db.commit()
    return _token(user)


def _slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60] or "store"


@router.post("/apply", status_code=201)
def apply_as_vendor(body: StoreApplyIn, db: DB) -> dict:
    """Sell on Tijara: creates a vendor account and a store that an admin must approve."""
    _email_free(db, body.email)
    user = User(
        name=body.name,
        email=body.email.lower(),
        phone=body.phone,
        city=body.city,
        password_hash=hash_password(body.password),
        role=Role.vendor,
    )
    db.add(user)
    db.flush()
    slug = base = _slugify(body.store_name_en)
    n = 2
    while db.scalar(select(Store.id).where(Store.slug == slug)):
        slug = f"{base}-{n}"
        n += 1
    store = Store(
        owner_id=user.id,
        slug=slug,
        name_en=body.store_name_en,
        name_ar=body.store_name_ar,
        city=body.city,
        status=StoreStatus.pending,
    )
    db.add(store)
    db.flush()
    audit(db, user, "apply", "store", store.id, store.name_en)
    for admin_id in admins(db):
        notify(db, admin_id, "store", f"New seller application: {store.name_en}", body.city, "/app/stores")
    commit(db)
    db.refresh(user)
    return _token(user)


@router.get("/me")
def me(user: CurrentUser) -> dict:
    return user_out(user)
