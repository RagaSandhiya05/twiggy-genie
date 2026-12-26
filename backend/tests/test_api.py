import os
import tempfile

os.environ["ENABLE_EVAL_TOKEN"] = "true"
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/t.db"

from fastapi.testclient import TestClient

from app.main import app, tick


def test_flow_and_isolation():
    with TestClient(app) as c:
        p = {
            "diet": "veg",
            "allergens": ["peanut"],
            "city": "Bengaluru",
            "budget": 500,
        }

        h = lambda: {
            "Authorization": "Bearer "
            + c.post("/api/eval/token", json=p).json()["token"]
        }

        a, b = h(), h()

        r = c.get(
            "/api/restaurants?sort=eta",
            headers=a,
        ).json()[0]

        d = min(
            (
                x
                for x in c.get(
                    f"/api/restaurants/{r['id']}/menu",
                    headers=a,
                ).json()
                if x["safe_for_you"]
            ),
            key=lambda x: float(x["price"]),
        )

        assert c.put(
            "/api/cart/items",
            json={
                "dish_id": d["id"],
                "quantity": 1,
            },
            headers=a,
        ).status_code == 200

        cid = c.post(
            "/api/orders/preview",
            json={},
            headers=a,
        ).json()["confirmation_id"]

        assert c.post(
            "/api/orders",
            json={"confirmation_id": cid},
            headers=b,
        ).status_code == 409

        oid = c.post(
            "/api/orders",
            json={"confirmation_id": cid},
            headers=a,
        ).json()["order_id"]

        assert c.get(
            f"/api/orders/{oid}",
            headers=b,
        ).status_code == 404

        assert c.post(
            f"/api/orders/{oid}/cancel",
            headers=b,
        ).status_code == 404

        tick()
        tick()

        assert c.get(
            f"/api/orders/{oid}",
            headers=a,
        ).json()["status"] == "PREPARING"

        assert c.post(
            f"/api/orders/{oid}/cancel",
            headers=a,
        ).status_code == 409

        assert c.get(
            "/api/cart",
            headers={"Authorization": "Bearer x"},
        ).status_code == 401

        login = {
            "email": "a@b.co",
            "password": "password123",
        }

        assert c.post(
            "/api/auth/register",
            json={**login, "profile": p},
        ).status_code == 201

        assert c.post(
            "/api/auth/login",
            json=login,
        ).status_code == 200

        assert c.post(
            "/api/auth/login",
            json={**login, "password": "wrongpass1"},
        ).status_code == 401


def test_addresses_logout_and_order_list():
    with TestClient(app) as c:
        profile = {
            "diet": "veg",
            "allergens": [],
            "city": "Chennai",
            "budget": 1000,
        }

        token = c.post(
            "/api/eval/token",
            json=profile,
        ).json()["token"]

        h = {
            "Authorization": "Bearer " + token,
        }

        body = {
            "label": "Home",
            "recipient_name": "Test User",
            "phone": "9876543210",
            "line1": "12 Test Street",
            "line2": "Near Park",
            "city": "Chennai",
            "state": "Tamil Nadu",
            "postal_code": "600001",
            "is_default": True,
        }

        created = c.post(
            "/api/addresses",
            json=body,
            headers=h,
        )

        assert created.status_code == 201

        aid = created.json()["id"]

        assert c.get(
            "/api/addresses",
            headers=h,
        ).json()[0]["is_default"] is True

        changed = {
            **body,
            "label": "Work",
            "is_default": False,
        }

        assert c.put(
            f"/api/addresses/{aid}",
            json=changed,
            headers=h,
        ).status_code == 200

        assert c.get(
            "/api/orders",
            headers=h,
        ).status_code == 200

        assert c.get(
            "/api/admin/overview",
            headers=h,
        ).status_code == 403

        assert c.delete(
            f"/api/addresses/{aid}",
            headers=h,
        ).status_code == 204

        assert c.post(
            "/api/auth/logout",
            headers=h,
        ).status_code == 204

        assert c.get(
            "/api/cart",
            headers=h,
        ).status_code == 401