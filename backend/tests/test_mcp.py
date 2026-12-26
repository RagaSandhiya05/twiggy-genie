import asyncio
import socket
import threading
import time

import httpx
import uvicorn

import tests.test_api  # sets the test database first

from app.main import app
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client


def test_mcp_end_to_end():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]

    server = uvicorn.Server(
        uvicorn.Config(
            app,
            port=port,
            log_level="error",
        )
    )

    t = threading.Thread(target=server.run)
    t.start()

    while not server.started:
        time.sleep(0.1)

    base = f"http://127.0.0.1:{port}"

    tok = lambda: httpx.post(
        base + "/api/eval/token",
        json={
            "diet": "veg",
            "city": "Pune",
        },
    ).json()["token"]

    async def session(token, steps):
        async with streamablehttp_client(
            base + "/mcp",
            headers={"Authorization": "Bearer " + token},
        ) as (r, w, _):
            async with ClientSession(r, w) as s:
                await s.initialize()
                return await steps(s)

    async def main():
        a, b = tok(), tok()

        async def order(s):
            tools = (await s.list_tools()).tools

            assert len(tools) == 8 and all(
                x.outputSchema for x in tools
            )

            async def call(n, **k):
                r = await s.call_tool(n, k)
                assert not r.isError, r.content
                return r.structuredContent

            rid = (
                await call("search_restaurants")
            )["result"][0]["id"]

            d = next(
                x
                for x in (
                    await call("get_menu", restaurant_id=rid)
                )["result"]
                if x["safe_for_you"]
            )

            await call("add_to_cart", dish_id=d["id"])
            await call("view_cart")

            cid = (
                await call("preview_order")
            )["confirmation_id"]

            async def steal(o):
                return (
                    await o.call_tool(
                        "place_order",
                        {"confirmation_id": cid},
                    )
                ).isError

            assert await session(b, steal)

            oid = (
                await call("place_order", confirmation_id=cid)
            )["order_id"]

            assert (
                await s.call_tool(
                    "place_order",
                    {"confirmation_id": cid},
                )
            ).isError

            await call("track_order", order_id=oid)

            assert (
                await call("cancel_order", order_id=oid)
            )["status"] == "CANCELLED"

        await session(a, order)

    try:
        assert httpx.post(
            base + "/mcp",
            json={},
        ).status_code == 401

        asyncio.run(main())

    finally:
        server.should_exit = True
        t.join()