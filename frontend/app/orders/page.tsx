"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Order = {
    order_id: string;
    status: string;
    items: {
        name: string;
        qty: number;
        price: string;
    }[];
    total: string;
    created: number;
    delivery_address?: {
        line1: string;
        city: string;
        state: string;
        postal_code: string;
    } | null;
};

export default function OrdersPage() {
    const [token, setToken] = useState("");
    const [orders, setOrders] = useState<Order[]>([]);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);

    async function load(t: string) {
        const r = await fetch("/api/orders", {
            headers: { Authorization: `Bearer ${t}` }
        });

        if (r.ok) setOrders(await r.json());
        else setNote("Unable to load orders. Please sign in again.");
    }

    useEffect(() => {
        const t = sessionStorage.getItem("token") || "";
        setToken(t);

        if (t) load(t);
    }, []);

    async function cancel(id: string) {
        setBusy(true);

        const r = await fetch(`/api/orders/${id}/cancel`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` }
        });

        const d = await r.json().catch(() => null);

        setNote(
            r.ok
                ? "Order cancelled."
                : d?.detail || "Could not cancel order."
        );

        await load(token);
        setBusy(false);
    }

    if (!token)
        return (
            <main className="p-8">
                Please{" "}
                <Link href="/" className="underline">
                    log in
                </Link>{" "}
                first.
            </main>
        );

    return (
        <main className="min-h-dvh max-w-4xl mx-auto p-6 md:p-10 space-y-6">
            <Link href="/" className="underline">
                ← Back
            </Link>

            <h1 className="text-4xl font-extrabold">
                Your orders
            </h1>

            {note && (
                <p role="status" className="bg-orange-100 p-3 rounded-xl">
                    {note}
                </p>
            )}

            {!orders.length ? (
                <p>No orders yet.</p>
            ) : (
                orders.map(o => (
                    <article
                        key={o.order_id}
                        className="bg-white rounded-3xl p-6 space-y-3"
                    >
                        <div className="flex flex-wrap justify-between gap-2">
                            <b>
                                {o.status.replaceAll("_", " ")}
                            </b>

                            <b>
                                ₹{o.total}
                            </b>
                        </div>

                        <p className="text-xs text-muted break-all">
                            {o.order_id}
                        </p>

                        <ul className="list-disc pl-5">
                            {o.items.map((i, n) => (
                                <li key={n}>
                                    {i.qty} × {i.name}
                                </li>
                            ))}
                        </ul>

                        {o.delivery_address && (
                            <p className="text-sm text-muted">
                                Deliver to: {o.delivery_address.line1},{" "}
                                {o.delivery_address.city},{" "}
                                {o.delivery_address.state}{" "}
                                {o.delivery_address.postal_code}
                            </p>
                        )}

                        <p className="text-sm text-muted">
                            Placed{" "}
                            {new Date(o.created * 1000).toLocaleString()}
                        </p>

                        <div className="flex gap-3">
                            <Link
                                className="underline"
                                href={`/orders/${o.order_id}`}
                            >
                                Track order
                            </Link>

                            {["PLACED", "ACCEPTED"].includes(o.status) && (
                                <button
                                    className="underline text-red-700"
                                    disabled={busy}
                                    onClick={() => cancel(o.order_id)}
                                >
                                    Cancel
                                </button>
                            )}
                        </div>
                    </article>
                ))
            )}
        </main>
    );
}
