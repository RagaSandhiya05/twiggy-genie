import pathlib

import pytest
from sqlalchemy import create_engine, select, func
from sqlalchemy.orm import Session

from app.core import *


@pytest.fixture
def db():
    e = create_engine("sqlite://")
    Base.metadata.create_all(e)

    with Session(e) as s:
        f = pathlib.Path(__file__).parents[2] / "dataset"
        seed(s, f)
        seed(s, f)
        yield s


def user(db, id="a", diet="nonveg", allergens=(), budget=None):
    u = User(
        id=id,
        diet=diet,
        allergens=list(allergens),
        budget=budget,
    )
    db.add(u)
    db.commit()
    return u


def dish(db, ok=lambda d: True, open_=True):
    return next(
        d
        for d in db.scalars(select(Dish).order_by(Dish.id))
        if db.get(Restaurant, d.restaurant_id).is_open == open_
        and ok(d)
    )


def no(f, *a):
    with pytest.raises(Rejected):
        f(*a)


def test_seed(db):
    assert db.scalar(select(func.count(Dish.id))) == 3000 and db.scalar(
        select(func.count(Restaurant.id))
    ) == 120


@pytest.mark.parametrize(
    "diet,al,bad",
    [
        ("veg", [], lambda d: d.veg_type != "veg"),
        ("jain", [], lambda d: not d.jain_friendly),
        ("eggetarian", [], lambda d: d.veg_type == "nonveg"),
        ("nonveg", ["Peanuts"], lambda d: "peanut" in d.allergens),
        ("nonveg", ["milk"], lambda d: "dairy" in d.allergens),
    ],
)
def test_diet_allergen(db, diet, al, bad):
    no(
        set_item,
        db,
        user(db, diet=diet, allergens=al),
        dish(db, bad).id,
        1,
    )


def test_closed_and_unknown_allergen(db):
    no(set_item, db, user(db), dish(db, open_=False).id, 1)
    no(set_item, db, user(db, "b", allergens=["mustard"]), dish(db).id, 1)


def test_confirmation(db):
    a, b = user(db), user(db, "b")
    d = dish(db)

    set_item(db, a, d.id, 1)
    c = preview_order(db, a)["confirmation_id"]

    assert view_cart(db, b)["items"] == []

    no(place_order, db, b, c)
    no(place_order, db, a, "nope")

    set_item(db, a, d.id, 2)
    no(place_order, db, a, c)

    c = preview_order(db, a)["confirmation_id"]

    r = db.get(Restaurant, d.restaurant_id)
    r.is_open = False
    db.commit()

    no(place_order, db, a, c)

    r.is_open = True
    db.commit()

    assert place_order(db, a, c)["status"] == "PLACED"

    no(place_order, db, a, c)


def test_expiry_budget_high_value(db):
    a = user(db)
    d = dish(db)

    set_item(db, a, d.id, 1)

    c = preview_order(db, a)["confirmation_id"]
    db.get(Confirmation, c).expires = 0
    db.commit()

    no(place_order, db, a, c)
    no(preview_order, db, a, 10)

    set_item(db, a, d.id, 50)
    c = preview_order(db, a)["confirmation_id"]

    assert place_order(db, a, c)["status"] == "NEEDS_SECOND_CONFIRMATION"
    assert place_order(db, a, c)["status"] == "PLACED"


def test_delivery_address_is_snapshotted_at_preview(db):
    a = user(db)

    address = Address(
        id="address-1",
        user_id=a.id,
        label="Home",
        recipient_name="Raga",
        phone="9876543210",
        line1="Old Street",
        line2=None,
        city="Chennai",
        state="Tamil Nadu",
        postal_code="600001",
        is_default=True,
    )

    db.add(address)
    db.commit()

    d = dish(db)
    set_item(db, a, d.id, 1)

    confirmation = preview_order(
        db,
        a,
        address_id=address.id,
    )["confirmation_id"]

    address.line1 = "New Street"
    db.commit()

    placed = place_order(db, a, confirmation)
    order = own_order(db, a, placed["order_id"])

    assert order["delivery_address"]["line1"] == "Old Street"