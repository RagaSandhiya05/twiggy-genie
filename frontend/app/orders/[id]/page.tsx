"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Event = {
    status: string;
    at: number;
};

type Order = {
    order_id: string;
    status: string;
    items: {
        name: string;
        qty: number;
        price: string;
    }[];
    total: string;
    delivery_address?: {
        line1: string;
        city: string;
        state: string;
        postal_code: string;
    } | null;
    events: Event[];
};

const STEPS = [
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED"
];

export default function TrackPage() {
    const params = useParams<{ id: string }>();

    const [id, setId] = useState("");
    const [token, setToken] = useState("");
    const [order, setOrder] = useState<Order | null>(null);
    const [note, setNote] = useState("");

    useEffect(() => {
        setId(params.id);

        const t = sessionStorage.getItem("token") || "";
        setToken(t);

        if (t)
            fetch(`/api/orders/${params.id}`, {
                headers: { Authorization: `Bearer ${t}` }
            })
                .then(async r => {
                    const d = await r.json();

                    if (r.ok) setOrder(d);
                    else setNote(d.detail || "Could not load this order.");
                })
                .catch(() => setNote("Could not connect to the server."));
    }, [params.id]);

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
        <main className="min-h-dvh max-w-3xl mx-auto p-6 md:p-10 space-y-6">
            <Link href="/orders" className="underline">
                ← All orders
            </Link>

            <h1 className="text-4xl font-extrabold">
                Order tracking
            </h1>

            {note && (
                <p role="alert">
                    {note}
                </p>
            )}

            {order && (
                <section className="bg-white rounded-3xl p-6 space-y-5">
                    <div>
                        <p className="text-sm text-muted">
                            Order ID
                        </p>

                        <p className="font-mono break-all">
                            {id}
                        </p>
                    </div>

                    <p className="text-2xl font-extrabold">
                        {order.status.replaceAll("_", " ")}
                    </p>

                    <div className="space-y-4">
                        {STEPS.map((s, i) => {
                            const done = order.events.some(
                                e => e.status === s
                            );

                            return (
                                <div
                                    key={s}
                                    className="flex gap-3 items-start"
                                >
                                    <span
                                        className={`mt-1 size-3 rounded-full ${
                                            done ? "bg-flame" : "bg-gray-200"
                                        }`}
                                    />

                                    <div>
                                        <b>
                                            {s.replaceAll("_", " ")}
                                        </b>

                                        {order.events
                                            .filter(e => e.status === s)
                                            .map(e => (
                                                <p
                                                    key={e.at}
                                                    className="text-sm text-muted"
                                                >
                                                    {new Date(
                                                        e.at * 1000
                                                    ).toLocaleString()}
                                                </p>
                                            ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="border-t border-line pt-4">
                        <b>Items</b>

                        {order.items.map((x, i) => (
                            <p key={i}>
                                {x.qty} × {x.name} — ₹{x.price}
                            </p>
                        ))}

                        <p className="font-extrabold mt-3">
                            Total: ₹{order.total}
                        </p>
                    </div>

                    {order.delivery_address && (
                        <p className="text-sm text-muted">
                            Delivery: {order.delivery_address.line1},{" "}
                            {order.delivery_address.city},{" "}
                            {order.delivery_address.state}{" "}
                            {order.delivery_address.postal_code}
                        </p>
                    )}
                </section>
            )}
        </main>
    );
}
