"""Create/upgrade the Twiggy Genie schema.

Revision ID: 0001_initial
Revises:
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

from app.core import Base


revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = inspect(bind)
    tables = set(inspector.get_table_names())

    # Upgrade databases created by the original create_all-based version.
    if "users" in tables:
        cols = {c["name"] for c in inspector.get_columns("users")}

        if "role" not in cols:
            op.add_column(
                "users",
                sa.Column(
                    "role",
                    sa.String(),
                    nullable=False,
                    server_default="user",
                ),
            )

    if "order_confirmations" in tables:
        cols = {
            c["name"]
            for c in inspector.get_columns("order_confirmations")
        }

        if "address_id" not in cols:
            op.add_column(
                "order_confirmations",
                sa.Column("address_id", sa.String(), nullable=True),
            )

        if "address_snapshot" not in cols:
            op.add_column(
                "order_confirmations",
                sa.Column("address_snapshot", sa.JSON(), nullable=True),
            )

    if "orders" in tables:
        cols = {c["name"] for c in inspector.get_columns("orders")}

        if "delivery_address" not in cols:
            op.add_column(
                "orders",
                sa.Column("delivery_address", sa.JSON(), nullable=True),
            )

    # Create all new tables and any tables absent in a fresh/older installation.
    Base.metadata.create_all(bind=bind)


def downgrade():
    Base.metadata.drop_all(bind=op.get_bind())