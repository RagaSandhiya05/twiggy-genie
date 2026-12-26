"""Commerce core. REST, MCP and Genie must all call these functions."""

import hashlib
import json
import os
import pathlib
import uuid

from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy import (
    JSON,
    ForeignKey,
    Numeric,
    CheckConstraint,
    select,
    update,
    delete,
    Boolean,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped as M, mapped_column as col


TAX, FEE, HIGH = Decimal("0.05"), Decimal(30), Decimal(2000)  # assumed tax and delivery fee
TTL = int(os.getenv("ORDER_CONFIRMATION_TTL_SECONDS", "300"))

ALIASES = {
    "peanuts": ["peanut"],
    "groundnut": ["peanut"],
    "milk": ["dairy"],
    "lactose": ["dairy"],
    "wheat": ["gluten"],
    "soya": ["soy"],
    "eggs": ["egg"],
    "tree nut": ["tree_nut"],
    "tree nuts": ["tree_nut"],
    "nuts": ["peanut", "tree_nut"],
    "prawn": ["shellfish"],
}

KNOWN = {"peanut", "tree_nut", "dairy", "soy", "egg", "shellfish", "gluten"}

DIETS = {
    "veg": {"veg"},
    "jain": {"veg"},
    "eggetarian": {"veg", "egg"},
    "nonveg": {"veg", "egg", "nonveg"},
}


class Rejected(Exception):
    pass


def now():
    return datetime.now(timezone.utc).timestamp()


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: M[str] = col(primary_key=True)
    diet: M[str]
    allergens: M[list] = col(JSON)
    budget: M[int | None]

    city: M[str | None]
    lat: M[float | None]
    lng: M[float | None]

    email: M[str | None] = col(unique=True)
    password: M[str | None]
    role: M[str] = col(default="user")


class OrderEvent(Base):
    __tablename__ = "order_status_events"

    id: M[int] = col(primary_key=True)
    order_id: M[str] = col(ForeignKey("orders.id"), index=True)
    status: M[str]
    at: M[float]


class Restaurant(Base):
    __tablename__ = "restaurants"

    id: M[str] = col(primary_key=True)
    name: M[str]
    city: M[str] = col(index=True)
    cuisine: M[str]
    description: M[str]

    lat: M[float]
    lng: M[float]
    rating: M[float]
    open_hours: M[str]
    is_open: M[bool]
    price_band: M[int]


class Dish(Base):
    __tablename__ = "dishes"

    id: M[str] = col(primary_key=True)
    restaurant_id: M[str] = col(ForeignKey("restaurants.id"), index=True)
    name: M[str]

    veg_type: M[str]
    jain_friendly: M[bool]
    spice_level: M[int]
    allergens: M[list] = col(JSON)

    price: M[Decimal] = col(Numeric(10, 2))
    prep_minutes: M[int]
    rating: M[float]


class CartItem(Base):
    __tablename__ = "cart_items"
    __table_args__ = (CheckConstraint("qty between 1 and 50"),)

    user_id: M[str] = col(ForeignKey("users.id"), primary_key=True)
    dish_id: M[str] = col(ForeignKey("dishes.id"), primary_key=True)
    qty: M[int]


class Confirmation(Base):
    __tablename__ = "order_confirmations"

    id: M[str] = col(primary_key=True)
    user_id: M[str] = col(ForeignKey("users.id"))

    address_id: M[str | None] = col(
        ForeignKey("addresses.id", ondelete="SET NULL"),
        nullable=True,
    )
    address_snapshot: M[dict | None] = col(JSON, nullable=True)

    snapshot: M[str]
    max_total: M[int | None]
    expires: M[float]
    used: M[bool] = col(default=False)
    high_ack: M[bool] = col(default=False)


class Order(Base):
    __tablename__ = "orders"

    id: M[str] = col(primary_key=True)
    user_id: M[str] = col(ForeignKey("users.id"), index=True)

    items: M[list] = col(JSON)
    delivery_address: M[dict | None] = col(JSON, nullable=True)

    total: M[Decimal] = col(Numeric(10, 2))
    status: M[str]
    created: M[float]


def seed(db, folder):
    load = lambda n: json.loads((pathlib.Path(folder) / f"{n}.json").read_text())

    rs, ds = load("restaurants"), load("dishes")

    if {d["restaurant_id"] for d in ds} - {r["id"] for r in rs}:
        raise Rejected("orphan dishes")

    for model, rows in ((Restaurant, rs), (Dish, ds)):
        existing = set(db.scalars(select(model.id)).all())

        for row in rows:
            # Seed only missing IDs so administrator edits survive restarts.
            if row["id"] not in existing:
                db.add(model(**row))

        db.flush()

    db.commit()

    return {"restaurants": len(rs), "dishes": len(ds)}


def banned(user):
    out = set()

    for a in user.allergens:
        k = a.strip().lower()

        for c in ALIASES.get(k, [k]):
            if c not in KNOWN:
                raise Rejected(f"cannot verify safety for allergen '{a}'")

            out.add(c)

    return out


def check_dish(db, user, dish):
    if not dish:
        raise Rejected("unknown dish")

    if not db.get(Restaurant, dish.restaurant_id).is_open:
        raise Rejected("restaurant is closed")

    if dish.veg_type not in DIETS[user.diet] or (
        user.diet == "jain" and not dish.jain_friendly
    ):
        raise Rejected("violates diet")

    bad = banned(user)

    if bad & {a.lower() for a in dish.allergens} or (
        "egg" in bad and dish.veg_type == "egg"
    ):
        raise Rejected("contains a listed allergen")


def lines(db, user):
    q = select(CartItem).where(
        CartItem.user_id == user.id
    ).order_by(CartItem.dish_id)

    return [(db.get(Dish, i.dish_id), i.qty) for i in db.scalars(q)]


def view_cart(db, user):
    ls = lines(db, user)
    sub = sum((d.price * q for d, q in ls), Decimal(0))

    tax = (sub * TAX).quantize(Decimal("0.01"), ROUND_HALF_UP)
    fee = FEE if ls else Decimal(0)

    return {
        "items": [
            {
                "dish_id": d.id,
                "name": d.name,
                "qty": q,
                "price": str(d.price),
            }
            for d, q in ls
        ],
        "subtotal": str(sub),
        "delivery_fee": str(fee),
        "tax": str(tax),
        "total": str(sub + tax + fee),
    }


def set_item(db, user, dish_id, qty):
    """qty 0 removes. One restaurant per cart."""

    db.get(User, user.id, with_for_update=True)

    if not 0 <= qty <= 50:
        raise Rejected("quantity must be 0 to 50")

    if qty == 0:
        db.execute(
            delete(CartItem).where(
                CartItem.user_id == user.id,
                CartItem.dish_id == dish_id,
            )
        )

    else:
        dish = db.get(Dish, dish_id)
        check_dish(db, user, dish)

        if any(d.restaurant_id != dish.restaurant_id for d, _ in lines(db, user)):
            raise Rejected("cart has another restaurant")

        db.merge(CartItem(user_id=user.id, dish_id=dish_id, qty=qty))

    db.commit()

    return view_cart(db, user)


def validate(db, user, max_total):
    ls = lines(db, user)

    if not ls:
        raise Rejected("cart is empty")

    for d, _ in ls:
        check_dish(db, user, d)

    cart = view_cart(db, user)

    limits = [x for x in (user.budget, max_total) if x is not None]

    if limits and Decimal(cart["total"]) > min(limits):
        raise Rejected("total exceeds budget")

    return cart, hashlib.sha256(
        json.dumps(cart, sort_keys=True).encode()
    ).hexdigest()


def preview_order(db, user, max_total=None, address_id=None):
    cart, snap = validate(db, user, max_total)

    address = (
        db.scalar(
            select(Address).where(
                Address.id == address_id,
                Address.user_id == user.id,
            )
        )
        if address_id
        else None
    )

    if address_id and not address:
        raise Rejected("delivery address not found")

    address_snapshot = {
        k: getattr(address, k)
        for k in (
            "label",
            "recipient_name",
            "phone",
            "line1",
            "line2",
            "city",
            "state",
            "postal_code",
        )
    } if address else None

    c = Confirmation(
        id=str(uuid.uuid4()),
        user_id=user.id,
        address_id=address_id,
        address_snapshot=address_snapshot,
        snapshot=snap,
        max_total=max_total,
        expires=now() + TTL,
    )

    db.add(c)
    db.commit()

    return {
        **cart,
        "confirmation_id": c.id,
        "expires_at": c.expires,
        "high_value": Decimal(cart["total"]) > HIGH,
    }


def place_order(db, user, confirmation_id):
    try:
        db.get(User, user.id, with_for_update=True)

        c = db.get(Confirmation, confirmation_id)

        if not c or c.user_id != user.id:
            raise Rejected("invalid confirmation")

        if c.used:
            raise Rejected("confirmation already used")

        if now() > c.expires:
            raise Rejected("confirmation expired")

        cart, snap = validate(db, user, c.max_total)

        if snap != c.snapshot:
            raise Rejected("cart changed, preview again")

        if Decimal(cart["total"]) > HIGH and not c.high_ack:
            c.high_ack = True
            db.commit()

            return {
                "status": "NEEDS_SECOND_CONFIRMATION",
                "total": cart["total"],
            }

        if db.execute(
            update(Confirmation)
            .where(
                Confirmation.id == c.id,
                Confirmation.used == False,
            )
            .values(used=True)
        ).rowcount != 1:
            raise Rejected("confirmation already used")

        # Snapshot the chosen address at preview time; later address edits/deletion
        # cannot silently change the destination of a confirmed order.
        address_data = c.address_snapshot

        o = Order(
            id=str(uuid.uuid4()),
            user_id=user.id,
            items=cart["items"],
            delivery_address=address_data,
            total=Decimal(cart["total"]),
            status="PLACED",
            created=now(),
        )

        db.add(o)
        db.flush()

        db.add(
            OrderEvent(
                order_id=o.id,
                status=o.status,
                at=o.created,
            )
        )

        db.execute(
            delete(CartItem).where(CartItem.user_id == user.id)
        )

        db.commit()

        return {
            "order_id": o.id,
            "status": o.status,
            "total": cart["total"],
        }

    except Exception:
        db.rollback()
        raise


FLOW = [
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
]


def move(db, order_id, old, new):
    """Compare-and-set, so two workers cannot apply the same step twice."""

    if db.execute(
        update(Order)
        .where(
            Order.id == order_id,
            Order.status == old,
        )
        .values(status=new)
    ).rowcount != 1:
        return False

    db.add(OrderEvent(order_id=order_id, status=new, at=now()))

    return True


def advance(db):
    for o in db.scalars(
        select(Order).where(Order.status.in_(FLOW[:-1]))
    ).all():
        move(db, o.id, o.status, FLOW[FLOW.index(o.status) + 1])

    db.commit()


def own_order(db, user, order_id):
    o = db.get(Order, order_id)

    if not o or o.user_id != user.id:
        raise Rejected("order not found")

    ev = db.scalars(
        select(OrderEvent)
        .where(OrderEvent.order_id == o.id)
        .order_by(OrderEvent.id)
    )

    return {
        "order_id": o.id,
        "status": o.status,
        "items": o.items,
        "delivery_address": o.delivery_address,
        "total": str(o.total),
        "events": [
            {"status": e.status, "at": e.at}
            for e in ev
        ],
    }


def cancel_order(db, user, order_id):
    status = own_order(db, user, order_id)["status"]

    if status not in FLOW[:2] or not move(
        db, order_id, status, "CANCELLED"
    ):
        raise Rejected("order can no longer be cancelled")

    db.commit()

    return own_order(db, user, order_id)


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    jti: M[str] = col(primary_key=True)
    expires_at: M[float]


class Address(Base):
    __tablename__ = "addresses"
    __table_args__ = (
        UniqueConstraint("user_id", "label", name="uq_address_user_label"),
    )

    id: M[str] = col(primary_key=True)
    user_id: M[str] = col(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
    )

    label: M[str] = col(String(40))
    recipient_name: M[str] = col(String(120))
    phone: M[str] = col(String(20))
    line1: M[str] = col(String(240))
    line2: M[str | None] = col(String(240), nullable=True)

    city: M[str] = col(String(100))
    state: M[str] = col(String(100))
    postal_code: M[str] = col(String(12))

    is_default: M[bool] = col(Boolean, default=False)


class ChatConversation(Base):
    __tablename__ = "chat_conversations"

    id: M[str] = col(primary_key=True)
    user_id: M[str] = col(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
    )

    title: M[str] = col(String(160), default="New conversation")
    state_json: M[str] = col(default="{}")

    created_at: M[float]
    updated_at: M[float]


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: M[str] = col(primary_key=True)
    conversation_id: M[str] = col(
        ForeignKey("chat_conversations.id", ondelete="CASCADE"),
        index=True,
    )

    role: M[str] = col(String(20))
    content: M[str]
    created_at: M[float]