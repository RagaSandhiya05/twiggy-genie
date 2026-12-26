"""Create or promote the configured administrator account.

Required environment: DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD.
Optional profile: ADMIN_CITY, ADMIN_DIET.
"""

import os
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import bcrypt
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.core import User


email = os.getenv("ADMIN_EMAIL", "").strip().lower()
password = os.getenv("ADMIN_PASSWORD", "")

if not email or not password or len(password) < 12:
    raise SystemExit(
        "Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters)."
    )

url = os.getenv("DATABASE_URL", "sqlite:///twiggy.db")

engine = create_engine(
    url,
    pool_pre_ping=True,
    connect_args=(
        {"check_same_thread": False}
        if url.startswith("sqlite")
        else {}
    ),
)

with Session(engine) as db:
    user = db.scalar(
        select(User).where(User.email == email)
    )

    if user:
        user.role = "admin"
        user.password = bcrypt.hashpw(
            password.encode()[:72],
            bcrypt.gensalt(),
        ).decode()
    else:
        user = User(
            id=str(uuid.uuid4()),
            email=email,
            password=bcrypt.hashpw(
                password.encode()[:72],
                bcrypt.gensalt(),
            ).decode(),
            role="admin",
            diet=os.getenv("ADMIN_DIET", "veg"),
            allergens=[],
            budget=None,
            city=os.getenv("ADMIN_CITY", "Bengaluru"),
        )
        db.add(user)

    db.commit()

print(f"Administrator ready: {email}")