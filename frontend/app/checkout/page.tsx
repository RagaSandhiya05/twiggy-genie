"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Address = {
    id: string;
    label: string;
    recipient_name: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postal_code: string;
    is_default: boolean;
};

type Cart = {
    items: {
        dish_id: string;
        name: string;
        qty: number;
        price: string;
    }[];
    subtotal: string;
    delivery_fee: string;
    tax: string;
    total: string;
};

export default function CheckoutPage() {
    const [token, setToken] = useState("");
    const [cart, setCart] = useState<Cart | null>(null);
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [address, setAddress] = useState("");

    const [confirmation, setConfirmation] = useState("");
    const [second, setSecond] = useState(false);
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState("");

    useEffect(() => {
        const t = sessionStorage.getItem("token") || "";
        setToken(t);

        if (!t) return;

        const h = { Authorization: `Bearer ${t}` };

        Promise.all([
            fetch("/api/cart", { headers: h }),
            fetch("/api/addresses", { headers: h })
        ])
            .then(async ([c, a]) => {
                if (c.ok) setCart(await c.json());

                if (a.ok) {
                    const x = await a.json();
                    setAddresses(x);
                    setAddress(
                        x.find((v: Address) => v.is_default)?.id ||
                        x[0]?.id ||
                        ""
                    );
                }
            })
            .catch(() => setNote("Could not load checkout details."));
    }, []);

    async function preview() {
        setBusy(true);
        setNote("");

        try {
            const r = await fetch("/api/orders/preview", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ address_id: address || null })
            });

            const d = await r.json();

            if (!r.ok) throw new Error(d.detail || "Preview failed");

            setConfirmation(d.confirmation_id);
            setSecond(false);
            setNote(
                `Order preview ready. Total: ₹${d.total}. Please review before confirming.`
            );
        } catch (e) {
            setNote(e instanceof Error ? e.message : "Preview failed");
        } finally {
            setBusy(false);
        }
    }

    async function place() {
        setBusy(true);
        setNote("");

        try {
            const r = await fetch("/api/orders", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    confirmation_id: confirmation
                })
            });

            const d = await r.json();

            if (!r.ok) throw new Error(d.detail || "Order failed");

            if (d.status === "NEEDS_SECOND_CONFIRMATION") {
                setSecond(true);
                setNote(
                    `Your total is ₹${d.total}. Confirm once more to place this high-value order.`
                );
                return;
            }

            setNote(`Order placed successfully. Order ID: ${d.order_id}`);
            setConfirmation("");
            setCart(null);
        } catch (e) {
            setNote(e instanceof Error ? e.message : "Order failed");
        } finally {
            setBusy(false);
        }
    }

    if (!token)
        return (
            <main className="p-8">
                <p>
                    Please{" "}
                    <Link className="underline" href="/">
                        log in
                    </Link>{" "}
                    first.
                </p>
            </main>
        );

    return (
        <main className="min-h-dvh max-w-3xl mx-auto p-6 md:p-10 space-y-6">
            <Link href="/" className="underline">
                ← Back to Twiggy Genie
            </Link>

            <h1 className="text-4xl font-extrabold">
                Checkout
            </h1>

            {!cart?.items.length ? (
                <section className="bg-white rounded-3xl p-6">
                    <p>
                        Your cart is empty.{" "}
                        <Link href="/" className="underline">
                            Find something delicious
                        </Link>
                        .
                    </p>
                </section>
            ) : (
                <>
                    <section className="bg-white rounded-3xl p-6 space-y-3">
                        <h2 className="text-xl font-bold">
                            Your order
                        </h2>

                        {cart.items.map(x => (
                            <div
                                key={x.dish_id}
                                className="flex justify-between border-b border-line py-2"
                            >
                                <span>
                                    {x.qty} × {x.name}
                                </span>

                                <b>
                                    ₹{(Number(x.price) * x.qty).toFixed(2)}
                                </b>
                            </div>
                        ))}

                        <div className="flex justify-between">
                            <span>Subtotal</span>
                            ₹{cart.subtotal}
                        </div>

                        <div className="flex justify-between">
                            <span>Delivery</span>
                            ₹{cart.delivery_fee}
                        </div>

                        <div className="flex justify-between">
                            <span>Tax</span>
                            ₹{cart.tax}
                        </div>

                        <div className="flex justify-between text-xl font-extrabold">
                            <span>Total</span>
                            ₹{cart.total}
                        </div>
                    </section>

                    <section className="bg-white rounded-3xl p-6 space-y-3">
                        <h2 className="text-xl font-bold">
                            Delivery address
                        </h2>

                        {addresses.length ? (
                            <select
                                className="field"
                                value={address}
                                onChange={e => setAddress(e.target.value)}
                            >
                                {addresses.map(a => (
                                    <option key={a.id} value={a.id}>
                                        {a.label} — {a.line1}, {a.city}
                                        {a.is_default ? " (Default)" : ""}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <p className="text-muted">
                                No saved address. Add one in{" "}
                                <Link className="underline" href="/profile">
                                    your profile
                                </Link>
                                . You can still preview without an address.
                            </p>
                        )}

                        <Link className="underline" href="/profile">
                            Manage saved addresses
                        </Link>
                    </section>

                    {!confirmation ? (
                        <button
                            className="btn"
                            disabled={busy}
                            onClick={preview}
                        >
                            {busy ? "Preparing…" : "Review order"}
                        </button>
                    ) : (
                        <section className="bg-white rounded-3xl p-6 space-y-3">
                            <p className="font-semibold">
                                {note}
                            </p>

                            <button
                                className="btn"
                                disabled={busy}
                                onClick={place}
                            >
                                {busy
                                    ? "Processing…"
                                    : second
                                        ? "Confirm high-value order"
                                        : "Place order"}
                            </button>

                            <button
                                className="ml-3 underline"
                                onClick={() => {
                                    setConfirmation("");
                                    setSecond(false);
                                }}
                            >
                                Cancel preview
                            </button>
                        </section>
                    )}
                </>
            )}

            {note && (
                <p role="status" className="rounded-xl bg-orange-100 p-4">
                    {note}
                </p>
            )}
        </main>
    );
}
