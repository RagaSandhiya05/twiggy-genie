import socket
import threading
import time

import httpx
import uvicorn

import tests.test_api
from app.main import app
from app import genie


def test_confirmation_gate(monkeypatch):
    """Scripted model (not Gemini) that tries to order without permission."""
    plan = []

    async def fake(history, tools):
        assert len(tools) == 8

        step = plan.pop(0)

        if step is None:
            return {
                "role": "model",
                "parts": [{"text": "ok"}],
            }

        name, args = step

        if name == "place_order":
            args = {
                "confirmation_id": genie_cid[0],
            }

        return {
            "role": "model",
            "parts": [
                {
                    "functionCall": {
                        "name": name,
                        "args": args,
                    }
                }
            ],
        }

    genie_cid = [None]
    monkeypatch.setattr(genie, "ask", fake)

    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]

    base = f"http://127.0.0.1:{port}"
    monkeypatch.setattr(genie, "MCP_URL", base + "/mcp")

    server = uvicorn.Server(
        uvicorn.Config(
            app,
            port=port,
            log_level="error",
        )
    )

    t = threading.Thread(target=server.run)
    t.start()

    try:
        while not server.started:
            time.sleep(0.1)

        h = {
            "Authorization": "Bearer "
            + httpx.post(
                base + "/api/eval/token",
                json={
                    "diet": "nonveg",
                    "city": "Delhi",
                },
            ).json()["token"]
        }

        rid = httpx.get(
            base + "/api/restaurants",
            headers=h,
        ).json()[0]["id"]

        dish = httpx.get(
            f"{base}/api/restaurants/{rid}/menu",
            headers=h,
        ).json()[0]["id"]

        def say(msg, *steps):
            plan[:] = [*steps, None]

            text = httpx.post(
                base + "/api/genie/chat",
                headers=h,
                json={
                    "message": msg,
                    "conversation_id": "c",
                },
                timeout=30,
            ).text

            assert "event: error" not in text, text

            return text

        order = ("place_order", {})

        def preview():
            say(
                "order it",
                ("add_to_cart", {"dish_id": dish}),
                ("preview_order", {}),
            )

            genie_cid[0] = next(
                iter(genie.chats.values())
            )["pending"]

        preview()

        assert "has not confirmed" in say("looks good", order)
        assert "has not confirmed" in say("yes", order)  # stale: a turn has passed

        preview()

        assert '"PLACED"' in say("confirm", order)

    finally:
        server.should_exit = True
        t.join()