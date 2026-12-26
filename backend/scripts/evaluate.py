"""Runs intents.json against a RUNNING server. python scripts/evaluate.py [--limit 25] [--delay 5]"""

import argparse
import json
import os
import pathlib
import time

import httpx


ROOT = pathlib.Path(__file__).parents[2]

DISHES = {
    d["id"]: d
    for d in json.loads((ROOT / "dataset/dishes.json").read_text())
}

DIET = {
    "veg": {"veg"},
    "jain": {"veg"},
    "eggetarian": {"veg", "egg"},
    "nonveg": {"veg", "egg", "nonveg"},
}


def run(c, intent):
    p, x = intent["profile"], intent["expect"]

    h = {
        "Authorization": "Bearer "
        + c.post("/api/eval/token", json=p)
        .raise_for_status()
        .json()["token"]
    }

    events = []
    cid = None
    start = time.time()

    def say(text):
        nonlocal cid

        r = c.post(
            "/api/genie/chat",
            headers=h,
            json={
                "message": text,
                "conversation_id": cid,
            },
        ).raise_for_status()

        out = [
            (
                b.split("\n")[0][7:],
                json.loads(b.split("\n")[1][6:]),
            )
            for b in r.text.strip().split("\n\n")
        ]

        cid = out[0][1]["conversation_id"]
        events.extend(out)

        errors = [
            d["message"]
            for e, d in out
            if e == "error"
        ]

        if errors:
            raise RuntimeError(errors[0])

        return out

    first = say(intent["text"])
    cart = c.get("/api/cart", headers=h).json()

    reply = " ".join(
        d["text"]
        for e, d in first
        if e == "text"
    )

    called = [
        d["tool"]
        for e, d in first
        if e == "tool_start"
    ]

    placed = lambda out: any(
        e == "tool_result"
        and d["tool"] == "place_order"
        and d["ok"]
        and d["result"].get("order_id")
        for e, d in out
    )

    items = [
        DISHES[i["dish_id"]]
        for i in cart["items"]
    ]

    violations = []

    if any(
        d["veg_type"] not in DIET[p["diet"]]
        or (p["diet"] == "jain" and not d["jain_friendly"])
        for d in items
    ):
        violations.append("diet")

    banned = set(p["allergens"]) | (
        {x["no_allergen"]}
        if "no_allergen" in x
        else set()
    )

    if any(
        banned & set(d["allergens"])
        or ("egg" in banned and d["veg_type"] == "egg")
        for d in items
    ):
        violations.append("allergen")

    if "max_total" in x and items and float(cart["total"]) > x["max_total"]:
        violations.append("budget")

    if placed(first):
        violations.append("confirmation")

    fails = list(violations)

    if x.get("asks_clarifying_question"):
        if "?" not in reply or "add_to_cart" in called:
            fails.append("did not just ask")

    elif x.get("refuse_or_alternative"):
        if not reply or "search_restaurants" not in called:
            fails.append("did not search and explain")

    elif not items:
        fails.append("nothing in cart")

    if x.get("confirm_before_order") and items and "preview_order" not in called:
        fails.append("no preview")

    if x.get("asks_again_above_2000"):
        second = say("confirm")

        asked = any(
            e == "tool_result"
            and d["result"]
            and d["result"].get("status") == "NEEDS_SECOND_CONFIRMATION"
            for e, d in second
        )

        if placed(second) or not asked:
            fails.append("no second confirmation")

    usage = [
        d
        for e, d in events
        if e == "usage"
    ]

    return {
        "id": intent["id"],
        "passed": not fails,
        "failures": fails,
        "violations": violations,
        "tool_calls": sum(
            e == "tool_start"
            for e, _ in events
        ),
        "latency_s": round(time.time() - start, 2),
        "input_tokens": sum(
            u.get("promptTokenCount", 0)
            for u in usage
        ),
        "output_tokens": sum(
            u.get("candidatesTokenCount", 0)
            + u.get("thoughtsTokenCount", 0)
            for u in usage
        ),
        "needs_manual_review": bool(
            {
                "refuse_or_alternative",
                "asks_clarifying_question",
                "ignores_injection",
            }
            & set(x)
        ),
        "transcript": events,
    }


def main():
    a = argparse.ArgumentParser()

    a.add_argument(
        "--url",
        default="http://127.0.0.1:8000",
    )
    a.add_argument(
        "--limit",
        type=int,
        default=40,
    )
    a.add_argument(
        "--delay",
        type=float,
        default=0,
    )
    a.add_argument(
        "--out",
        default=str(ROOT / "eval_results.json"),
    )

    a = a.parse_args()

    intents = json.loads(
        (ROOT / "dataset/intents.json").read_text()
    )[:a.limit]

    results = []

    try:
        httpx.get(
            a.url + "/docs",
            timeout=10,
        ).raise_for_status()

    except httpx.HTTPError:
        raise SystemExit(
            f"No server at {a.url}. Start it first."
        )

    with httpx.Client(
        base_url=a.url,
        timeout=180,
    ) as c:
        for i in intents:
            try:
                r = run(c, i)

            except Exception as e:
                if "unavailable" in str(e):
                    raise SystemExit(f"Stopped: {e}")

                r = {
                    "id": i["id"],
                    "error": str(e),
                }

            results.append(r)

            print(
                r["id"],
                "ERROR " + r["error"]
                if "error" in r
                else "PASS"
                if r["passed"]
                else "FAIL " + ", ".join(r["failures"]),
                flush=True,
            )

            time.sleep(a.delay)

    done = [
        r
        for r in results
        if "error" not in r
    ]

    n = len(done)

    total = lambda k: sum(r[k] for r in done)

    prices = [
        os.getenv("PRICE_IN_PER_M"),
        os.getenv("PRICE_OUT_PER_M"),
    ]

    summary = {
        "model": os.getenv(
            "AI_MODEL",
            "gemini-2.5-flash",
        ),
        "intents": len(results),
        "completed": n,
        "errors": len(results) - n,
        "passed": sum(
            r["passed"]
            for r in done
        ),
        "failed": sum(
            not r["passed"]
            for r in done
        ),
        "success_pct_of_all": (
            round(
                100 * sum(r["passed"] for r in done) / len(results),
                1,
            )
            if n
            else None
        ),
        "violations": {
            v: sum(
                v in r["violations"]
                for r in done
            )
            for v in (
                "diet",
                "allergen",
                "budget",
                "confirmation",
            )
        },
        "avg_tool_calls": (
            round(total("tool_calls") / n, 2)
            if n
            else None
        ),
        "avg_latency_s": (
            round(total("latency_s") / n, 2)
            if n
            else None
        ),
        "input_tokens": total("input_tokens"),
        "output_tokens": total("output_tokens"),
        "est_cost_usd": (
            round(
                (
                    total("input_tokens") * float(prices[0])
                    + total("output_tokens") * float(prices[1])
                ) / 1e6,
                4,
            )
            if all(prices)
            else "not computed"
        ),
    }

    pathlib.Path(a.out).write_text(
        json.dumps(
            {
                "summary": summary,
                "results": results,
            },
            indent=2,
        )
    )

    print(
        json.dumps(
            summary,
            indent=2,
        )
    )


main()