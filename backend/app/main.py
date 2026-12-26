import asyncio
import contextlib
import math
import os
import pathlib
import secrets
import time
import uuid

from typing import Literal

import bcrypt
import jwt

from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer

from pydantic import BaseModel, Field, field_validator

from sqlalchemy import (
    create_engine,
    select,
    update as sql_update,
    delete as sql_delete,
    func,
)
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from dotenv import load_dotenv


load_dotenv(pathlib.Path(__file__).parents[2] / ".env")

from .core import *


url = os.getenv("DATABASE_URL", "sqlite:///twiggy.db")

engine = create_engine(
    url,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if url.startswith("sqlite") else {},
)

SECRET = os.getenv("JWT_SECRET") or secrets.token_hex(32)  # unset: tokens end on restart

SPEED = float(os.getenv("DELIVERY_AVERAGE_SPEED_KMPH", "20"))
INTERVAL = float(os.getenv("SIMULATOR_INTERVAL_SECONDS", "15"))

ENABLE_EVAL_TOKEN = (
    os.getenv("ENABLE_EVAL_TOKEN", "false").lower() == "true"
)


def tick():
    with Session(engine) as db:
        advance(db)


@contextlib.asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)

    with Session(engine) as db:
        db.execute(
            sql_delete(RevokedToken).where(
                RevokedToken.expires_at < time.time()
            )
        )
        seed(db, pathlib.Path(__file__).parents[2] / "dataset")

    async def loop():
        while True:
            await asyncio.sleep(INTERVAL)
            await asyncio.to_thread(tick)

    from .mcp_server import build

    mcp = build()
    app.state.mcp = mcp.streamable_http_app()

    async with mcp.session_manager.run():
        task = asyncio.create_task(loop())
        yield
        task.cancel()


app = FastAPI(
    title="Twiggy Genie API",
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/health")
def health():
    try:
        with engine.connect() as conn:
            conn.exec_driver_sql("SELECT 1")

        return {
            "status": "ok",
            "database": "connected",
        }

    except Exception:
        raise HTTPException(503, "database unavailable")


@app.exception_handler(Rejected)
def rejected(_, e):
    return JSONResponse(
        {"detail": str(e)},
        404 if "not found" in str(e) else 409,
    )


def session():
    with Session(engine) as db:
        yield db


def current(c=Depends(HTTPBearer()), db=Depends(session)):
    try:
        payload = jwt.decode(
            c.credentials,
            SECRET,
            algorithms=["HS256"],
            options={"require": ["exp", "sub", "jti"]},
        )

        if db.get(RevokedToken, payload["jti"]):
            raise HTTPException(401, "token has been revoked")

        u = db.get(User, payload["sub"])

    except jwt.PyJWTError:
        u = None

    if not u:
        raise HTTPException(401, "invalid token")

    return u


def token(u):
    jti = str(uuid.uuid4())

    return {
        "token": jwt.encode(
            {
                "sub": u.id,
                "jti": jti,
                "exp": int(time.time()) + 86400,
            },
            SECRET,
            "HS256",
        )
    }


def admin_user(u=Depends(current)):
    if u.role != "admin":
        raise HTTPException(403, "admin access required")

    return u


City = Literal[
    "Bengaluru",
    "Mumbai",
    "Delhi",
    "Hyderabad",
    "Chennai",
    "Pune",
]


class Profile(BaseModel):
    diet: Literal["veg", "jain", "eggetarian", "nonveg"]
    allergens: list[str] = []
    city: City
    budget: int | None = Field(None, gt=0)

    lat: float | None = Field(None, ge=-90, le=90)
    lng: float | None = Field(None, ge=-180, le=180)


class Login(BaseModel):
    email: str = Field(pattern=r".+@.+")
    password: str = Field(min_length=8, max_length=72)


class Register(Login):
    profile: Profile


class Item(BaseModel):
    dish_id: str
    quantity: int = Field(ge=0, le=50)


class Preview(BaseModel):
    max_total: int | None = Field(None, gt=0)
    address_id: str | None = None


class Place(BaseModel):
    confirmation_id: str


def create(db, p, **extra):
    u = User(
        id=str(uuid.uuid4()),
        **p.model_dump(),
        **extra,
    )

    banned(u)
    db.add(u)
    db.commit()

    return u


@app.post("/api/eval/token")
def eval_token(p: Profile, db=Depends(session)):
    if not ENABLE_EVAL_TOKEN:
        raise HTTPException(
            404,
            "evaluation token endpoint is disabled",
        )

    return token(create(db, p))


@app.post("/api/auth/register", status_code=201)
def register(b: Register, db=Depends(session)):
    email = b.email.lower()

    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "email already registered")

    try:
        return token(
            create(
                db,
                b.profile,
                email=email,
                password=bcrypt.hashpw(
                    b.password.encode()[:72],
                    bcrypt.gensalt(),
                ).decode(),
            )
        )

    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "email already registered")


@app.post("/api/auth/login")
def login(b: Login, db=Depends(session)):
    u = db.scalar(
        select(User).where(User.email == b.email.lower())
    )

    if not u or not bcrypt.checkpw(
        b.password.encode()[:72],
        u.password.encode(),
    ):
        raise HTTPException(401, "wrong email or password")

    return token(u)


@app.post("/api/auth/logout", status_code=204)
def logout(
    c=Depends(HTTPBearer()),
    db=Depends(session),
    u=Depends(current),
):
    try:
        payload = jwt.decode(
            c.credentials,
            SECRET,
            algorithms=["HS256"],
            options={"require": ["exp", "jti"]},
        )

    except jwt.PyJWTError:
        raise HTTPException(401, "invalid token")

    db.merge(
        RevokedToken(
            jti=payload["jti"],
            expires_at=float(payload["exp"]),
        )
    )

    db.commit()

    return JSONResponse(status_code=204, content=None)


@app.get("/api/profile")
def profile(u=Depends(current)):
    return {
        k: getattr(u, k)
        for k in Profile.model_fields
    }


@app.put("/api/profile")
def set_profile(
    p: Profile,
    u=Depends(current),
    db=Depends(session),
):
    u = db.get(User, u.id)

    for k, v in p.model_dump().items():
        setattr(u, k, v)

    banned(u)
    db.commit()

    return p


def travel(db, u, r):
    """Haversine km; without coordinates, the city's restaurant centroid. 5 min minimum."""

    if u.lat is not None and u.lng is not None and u.city == r.city:
        lat, lng = u.lat, u.lng

    else:
        rs = db.scalars(
            select(Restaurant).where(Restaurant.city == r.city)
        ).all()

        lat = sum(x.lat for x in rs) / len(rs)
        lng = sum(x.lng for x in rs) / len(rs)

    a, b, c, d = map(
        math.radians,
        (lat, lng, r.lat, r.lng),
    )

    km = 12742 * math.asin(
        math.sqrt(
            math.sin((c - a) / 2) ** 2
            + math.cos(a) * math.cos(c) * math.sin((d - b) / 2) ** 2
        )
    )

    return round(km, 2), max(5, math.ceil(km / SPEED * 60))


def safe(db, u, d):
    try:
        check_dish(db, u, d)
        return True

    except Rejected:
        return False


@app.get("/api/restaurants")
def restaurants(
    city: City | None = None,
    cuisine: str | None = None,
    min_rating: float = 0,
    max_price_band: int = 4,
    max_eta: int | None = None,
    sort: Literal["rating", "eta", "price"] = "rating",
    max_dish_price: int | None = None,
    u=Depends(current),
    db=Depends(session),
):
    """Open restaurants with at least one dish safe for this user. ETA uses the quickest such dish."""

    out = []

    q = select(Restaurant).where(
        Restaurant.city == (city or u.city),
        Restaurant.is_open,
        Restaurant.rating >= min_rating,
        Restaurant.price_band <= max_price_band,
    )

    if cuisine:
        q = q.where(Restaurant.cuisine.ilike(cuisine))

    for r in db.scalars(q).all():
        prep = [
            d.prep_minutes
            for d in db.scalars(
                select(Dish).where(Dish.restaurant_id == r.id)
            )
            if safe(db, u, d)
            and (
                max_dish_price is None
                or d.price <= max_dish_price
            )
        ]

        if not prep:
            continue

        km, t = travel(db, u, r)
        eta = min(prep) + t

        if max_eta is None or eta <= max_eta:
            out.append({
                "id": r.id,
                "name": r.name,
                "cuisine": r.cuisine,
                "rating": r.rating,
                "price_band": r.price_band,
                "distance_km": km,
                "eta_minutes": eta,
            })

    return sorted(
        out,
        key=lambda x: {
            "rating": -x["rating"],
            "eta": x["eta_minutes"],
            "price": x["price_band"],
        }[sort],
    )


@app.get("/api/restaurants/{rid}/menu")
def menu(
    rid: str,
    u=Depends(current),
    db=Depends(session),
):
    r = db.get(Restaurant, rid)

    if not r:
        raise HTTPException(404, "restaurant not found")

    km, t = travel(db, u, r)

    return [
        {
            **{
                k: getattr(d, k)
                for k in (
                    "id",
                    "name",
                    "veg_type",
                    "jain_friendly",
                    "spice_level",
                    "allergens",
                    "prep_minutes",
                    "rating",
                )
            },
            "price": str(d.price),
            "safe_for_you": safe(db, u, d),
            "travel_minutes": t,
            "eta_minutes": d.prep_minutes + t,
        }
        for d in db.scalars(
            select(Dish)
            .where(Dish.restaurant_id == rid)
            .order_by(Dish.id)
        )
    ]


@app.get("/api/cart")
def cart(u=Depends(current), db=Depends(session)):
    return view_cart(db, u)


@app.put("/api/cart/items")
def item(
    b: Item,
    u=Depends(current),
    db=Depends(session),
):
    return set_item(db, u, b.dish_id, b.quantity)


@app.post("/api/orders/preview")
def preview(
    b: Preview,
    u=Depends(current),
    db=Depends(session),
):
    return preview_order(db, u, b.max_total, b.address_id)


@app.post("/api/orders")
def place(
    b: Place,
    u=Depends(current),
    db=Depends(session),
):
    return place_order(db, u, b.confirmation_id)


class AddressInput(BaseModel):
    label: str = Field(min_length=1, max_length=40)
    recipient_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(pattern=r"^[0-9+() -]{7,20}$")
    line1: str = Field(min_length=4, max_length=240)
    line2: str | None = Field(None, max_length=240)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(pattern=r"^[A-Za-z0-9 -]{4,12}$")
    is_default: bool = False


def address_view(a):
    return {
        k: getattr(a, k)
        for k in (
            "id",
            "label",
            "recipient_name",
            "phone",
            "line1",
            "line2",
            "city",
            "state",
            "postal_code",
            "is_default",
        )
    }


@app.get("/api/addresses")
def list_addresses(
    u=Depends(current),
    db=Depends(session),
):
    return [
        address_view(a)
        for a in db.scalars(
            select(Address)
            .where(Address.user_id == u.id)
            .order_by(Address.is_default.desc(), Address.label)
        )
    ]


@app.post("/api/addresses", status_code=201)
def add_address(
    b: AddressInput,
    u=Depends(current),
    db=Depends(session),
):
    values = b.model_dump()

    if values["is_default"]:
        db.execute(
            sql_update(Address)
            .where(Address.user_id == u.id)
            .values(is_default=False)
        )

    elif not db.scalar(
        select(Address.id).where(Address.user_id == u.id)
    ):
        values["is_default"] = True

    a = Address(
        id=str(uuid.uuid4()),
        user_id=u.id,
        **values,
    )

    db.add(a)

    try:
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409,
            "an address with this label already exists",
        )

    db.refresh(a)

    return address_view(a)


@app.put("/api/addresses/{address_id}")
def update_address(
    address_id: str,
    b: AddressInput,
    u=Depends(current),
    db=Depends(session),
):
    a = db.scalar(
        select(Address).where(
            Address.id == address_id,
            Address.user_id == u.id,
        )
    )

    if not a:
        raise HTTPException(404, "address not found")

    values = b.model_dump()

    if values["is_default"]:
        db.execute(
            sql_update(Address)
            .where(Address.user_id == u.id)
            .values(is_default=False)
        )

    for k, v in values.items():
        setattr(a, k, v)

    try:
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409,
            "an address with this label already exists",
        )

    db.refresh(a)

    return address_view(a)


@app.delete("/api/addresses/{address_id}", status_code=204)
def delete_address(
    address_id: str,
    u=Depends(current),
    db=Depends(session),
):
    a = db.scalar(
        select(Address).where(
            Address.id == address_id,
            Address.user_id == u.id,
        )
    )

    if not a:
        raise HTTPException(404, "address not found")

    was_default = a.is_default

    db.delete(a)
    db.flush()

    if was_default:
        replacement = db.scalar(
            select(Address)
            .where(Address.user_id == u.id)
            .order_by(Address.id)
            .limit(1)
        )

        if replacement:
            replacement.is_default = True

    db.commit()

    return JSONResponse(status_code=204, content=None)


@app.post("/api/addresses/{address_id}/default")
def default_address(
    address_id: str,
    u=Depends(current),
    db=Depends(session),
):
    a = db.scalar(
        select(Address).where(
            Address.id == address_id,
            Address.user_id == u.id,
        )
    )

    if not a:
        raise HTTPException(404, "address not found")

    db.execute(
        sql_update(Address)
        .where(Address.user_id == u.id)
        .values(is_default=False)
    )

    a.is_default = True
    db.commit()
    db.refresh(a)

    return address_view(a)


@app.get("/api/orders")
def list_orders(
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    u=Depends(current),
    db=Depends(session),
):
    rows = db.scalars(
        select(Order)
        .where(Order.user_id == u.id)
        .order_by(Order.created.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    return [
        {
            "order_id": o.id,
            "status": o.status,
            "items": o.items,
            "delivery_address": o.delivery_address,
            "total": str(o.total),
            "created": o.created,
        }
        for o in rows
    ]


@app.get("/api/dishes")
def search_dishes(
    q: str | None = None,
    restaurant_id: str | None = None,
    max_price: int | None = None,
    u=Depends(current),
    db=Depends(session),
):
    stmt = select(Dish)

    if restaurant_id:
        stmt = stmt.where(Dish.restaurant_id == restaurant_id)

    if max_price is not None:
        stmt = stmt.where(Dish.price <= max_price)

    if q:
        stmt = stmt.where(Dish.name.ilike(f"%{q.strip()}%"))

    out = []

    for d in db.scalars(stmt.limit(100)).all():
        r = db.get(Restaurant, d.restaurant_id)

        out.append({
            "id": d.id,
            "restaurant_id": d.restaurant_id,
            "restaurant_name": r.name,
            "name": d.name,
            "veg_type": d.veg_type,
            "allergens": d.allergens,
            "price": str(d.price),
            "rating": d.rating,
            "safe_for_you": safe(db, u, d),
        })

    return out


class RestaurantInput(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    city: str = Field(min_length=2, max_length=100)
    cuisine: str = Field(min_length=2, max_length=100)
    description: str = Field(default="", max_length=1000)

    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)

    rating: float = Field(ge=0, le=5)
    open_hours: str = Field(default="", max_length=120)
    is_open: bool = True
    price_band: int = Field(ge=1, le=4)


class DishInput(BaseModel):
    restaurant_id: str
    name: str = Field(min_length=2, max_length=160)

    veg_type: Literal["veg", "egg", "nonveg"]
    jain_friendly: bool = False
    spice_level: int = Field(ge=0, le=5)
    allergens: list[str] = []

    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    prep_minutes: int = Field(ge=1, le=240)
    rating: float = Field(ge=0, le=5)

    @field_validator("allergens")
    @classmethod
    def validate_allergens(cls, values):
        normalized = [
            value.strip().lower()
            for value in values
        ]

        unknown = sorted(set(normalized) - KNOWN)

        if unknown:
            raise ValueError(
                f"unsupported canonical allergens: {', '.join(unknown)}"
            )

        return normalized


@app.get("/api/admin/overview")
def admin_overview(
    _=Depends(admin_user),
    db=Depends(session),
):
    return {
        "restaurants": db.scalar(
            select(func.count(Restaurant.id))
        ) or 0,
        "dishes": db.scalar(
            select(func.count(Dish.id))
        ) or 0,
        "orders": db.scalar(
            select(func.count(Order.id))
        ) or 0,
        "users": db.scalar(
            select(func.count(User.id))
        ) or 0,
        "active_orders": db.scalar(
            select(func.count(Order.id)).where(
                Order.status.in_(FLOW[:-1])
            )
        ) or 0,
    }


@app.get("/api/admin/restaurants")
def admin_restaurants(
    _=Depends(admin_user),
    db=Depends(session),
):
    return [
        {
            "id": r.id,
            "name": r.name,
            "city": r.city,
            "cuisine": r.cuisine,
            "description": r.description,
            "lat": r.lat,
            "lng": r.lng,
            "rating": r.rating,
            "open_hours": r.open_hours,
            "is_open": r.is_open,
            "price_band": r.price_band,
        }
        for r in db.scalars(
            select(Restaurant).order_by(Restaurant.name)
        )
    ]


@app.get("/api/admin/dishes")
def admin_dishes(
    restaurant_id: str | None = None,
    _=Depends(admin_user),
    db=Depends(session),
):
    stmt = select(Dish)

    if restaurant_id:
        stmt = stmt.where(Dish.restaurant_id == restaurant_id)

    return [
        {
            "id": d.id,
            "restaurant_id": d.restaurant_id,
            "name": d.name,
            "veg_type": d.veg_type,
            "price": str(d.price),
            "rating": d.rating,
            "allergens": d.allergens,
        }
        for d in db.scalars(
            stmt.order_by(Dish.name).limit(500)
        )
    ]


@app.post("/api/admin/restaurants", status_code=201)
def admin_add_restaurant(
    b: RestaurantInput,
    _=Depends(admin_user),
    db=Depends(session),
):
    r = Restaurant(
        id=str(uuid.uuid4()),
        **b.model_dump(),
    )

    db.add(r)
    db.commit()

    return {"id": r.id}


@app.put("/api/admin/restaurants/{restaurant_id}")
def admin_update_restaurant(
    restaurant_id: str,
    b: RestaurantInput,
    _=Depends(admin_user),
    db=Depends(session),
):
    r = db.get(Restaurant, restaurant_id)

    if not r:
        raise HTTPException(404, "restaurant not found")

    for k, v in b.model_dump().items():
        setattr(r, k, v)

    db.commit()

    return {
        "id": r.id,
        "updated": True,
    }


@app.delete("/api/admin/restaurants/{restaurant_id}", status_code=204)
def admin_delete_restaurant(
    restaurant_id: str,
    _=Depends(admin_user),
    db=Depends(session),
):
    r = db.get(Restaurant, restaurant_id)

    if not r:
        raise HTTPException(404, "restaurant not found")

    if db.scalar(
        select(Dish.id)
        .where(Dish.restaurant_id == restaurant_id)
        .limit(1)
    ):
        raise HTTPException(
            409,
            "delete restaurant dishes before deleting the restaurant",
        )

    db.delete(r)
    db.commit()

    return JSONResponse(status_code=204, content=None)


@app.post("/api/admin/dishes", status_code=201)
def admin_add_dish(
    b: DishInput,
    _=Depends(admin_user),
    db=Depends(session),
):
    if not db.get(Restaurant, b.restaurant_id):
        raise HTTPException(404, "restaurant not found")

    d = Dish(
        id=str(uuid.uuid4()),
        **b.model_dump(),
    )

    db.add(d)
    db.commit()

    return {"id": d.id}


@app.put("/api/admin/dishes/{dish_id}")
def admin_update_dish(
    dish_id: str,
    b: DishInput,
    _=Depends(admin_user),
    db=Depends(session),
):
    d = db.get(Dish, dish_id)

    if not d:
        raise HTTPException(404, "dish not found")

    if not db.get(Restaurant, b.restaurant_id):
        raise HTTPException(404, "restaurant not found")

    for k, v in b.model_dump().items():
        setattr(d, k, v)

    db.commit()

    return {
        "id": d.id,
        "updated": True,
    }


@app.delete("/api/admin/dishes/{dish_id}", status_code=204)
def admin_delete_dish(
    dish_id: str,
    _=Depends(admin_user),
    db=Depends(session),
):
    d = db.get(Dish, dish_id)

    if not d:
        raise HTTPException(404, "dish not found")

    if db.scalar(
        select(CartItem.user_id)
        .where(CartItem.dish_id == dish_id)
        .limit(1)
    ):
        raise HTTPException(
            409,
            "dish is currently present in a cart",
        )

    db.delete(d)
    db.commit()

    return JSONResponse(status_code=204, content=None)


@app.get("/api/admin/orders")
def admin_orders(
    limit: int = Query(default=50, ge=1, le=200),
    _=Depends(admin_user),
    db=Depends(session),
):
    rows = db.scalars(
        select(Order)
        .order_by(Order.created.desc())
        .limit(limit)
    ).all()

    return [
        {
            "order_id": o.id,
            "user_id": o.user_id,
            "status": o.status,
            "items": o.items,
            "delivery_address": o.delivery_address,
            "total": str(o.total),
            "created": o.created,
        }
        for o in rows
    ]


@app.post("/api/admin/orders/{order_id}/status")
def admin_set_order_status(
    order_id: str,
    status: Literal[
        "ACCEPTED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "CANCELLED",
    ],
    _=Depends(admin_user),
    db=Depends(session),
):
    o = db.get(Order, order_id)

    if not o:
        raise HTTPException(404, "order not found")

    if status == "CANCELLED":
        if o.status not in FLOW[:2]:
            raise HTTPException(
                409,
                "order can no longer be cancelled",
            )

    elif (
        o.status not in FLOW[:-1]
        or FLOW.index(status) != FLOW.index(o.status) + 1
    ):
        raise HTTPException(409, "invalid order status transition")

    if not move(db, order_id, o.status, status):
        raise HTTPException(
            409,
            "order status changed; refresh and retry",
        )

    db.commit()

    return own_order(
        db,
        db.get(User, o.user_id),
        order_id,
    )


@app.get("/api/orders/{oid}")
def track(
    oid: str,
    u=Depends(current),
    db=Depends(session),
):
    return own_order(db, u, oid)


@app.post("/api/orders/{oid}/cancel")
def cancel(
    oid: str,
    u=Depends(current),
    db=Depends(session),
):
    return cancel_order(db, u, oid)


class MCPGate:
    """401 before MCP sees a request without a valid token."""

    async def __call__(self, scope, receive, send):
        raw = (
            dict(scope["headers"])
            .get(b"authorization", b"")
            .decode()
            .partition(" ")[2]
        )

        try:
            payload = jwt.decode(
                raw,
                SECRET,
                algorithms=["HS256"],
                options={"require": ["exp", "sub", "jti"]},
            )

            with Session(engine) as db:
                if (
                    not db.get(User, payload["sub"])
                    or db.get(RevokedToken, payload["jti"])
                ):
                    return await JSONResponse(
                        {"detail": "invalid or revoked token"},
                        401,
                    )(scope, receive, send)

        except jwt.PyJWTError:
            return await JSONResponse(
                {"detail": "invalid token"},
                401,
            )(scope, receive, send)

        await app.state.mcp(scope, receive, send)


from starlette.routing import Route

app.router.routes.append(
    Route(
        "/mcp",
        MCPGate(),
        methods=["GET", "POST", "DELETE"],
    )
)


from .genie import router

app.include_router(router)