"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Stats = {
    restaurants: number;
    dishes: number;
    orders: number;
    users: number;
    active_orders: number;
};

type Order = {
    order_id: string;
    status: string;
    total: string;
    user_id: string;
};

export default function AdminPage() {
    const [token, setToken] = useState("");
    const [stats, setStats] = useState<Stats | null>(null);
    const [orders, setOrders] = useState<Order[]>([]);
    const [restaurants, setRestaurants] = useState<any[]>([]);
    const [dishes, setDishes] = useState<any[]>([]);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);

    const [restaurant, setRestaurant] = useState({
        name: "",
        city: "Bengaluru",
        cuisine: "South Indian",
        description: "",
        lat: 12.9716,
        lng: 77.5946,
        rating: 4.2,
        open_hours: "09:00-22:00",
        is_open: true,
        price_band: 2
    });

    const [dish, setDish] = useState({
        restaurant_id: "",
        name: "",
        veg_type: "veg",
        jain_friendly: false,
        spice_level: 1,
        allergens: "",
        price: 100,
        prep_minutes: 20,
        rating: 4.2
    });

    async function load(t: string) {
        const h = { Authorization: `Bearer ${t}` };

        const [s, o, r, d] = await Promise.all([
            fetch("/api/admin/overview", { headers: h }),
            fetch("/api/admin/orders", { headers: h }),
            fetch("/api/admin/restaurants", { headers: h }),
            fetch("/api/admin/dishes", { headers: h })
        ]);

        if (s.ok) setStats(await s.json());
        else setNote("Admin access required. Sign in with an administrator account.");

        if (o.ok) setOrders(await o.json());
        if (r.ok) setRestaurants(await r.json());
        if (d.ok) setDishes(await d.json());
    }

    useEffect(() => {
        const t = sessionStorage.getItem("token") || "";
        setToken(t);

        if (t) load(t);
    }, []);

    async function updateStatus(id: string, status: string) {
        setBusy(true);

        const r = await fetch(
            `/api/admin/orders/${id}/status?status=${status}`,
            {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` }
            }
        );

        const d = await r.json().catch(() => null);

        setNote(
            r.ok
                ? "Order status updated."
                : d?.detail || "Could not update status."
        );

        await load(token);
        setBusy(false);
    }

    async function toggleRestaurant(r: any) {
        setBusy(true);

        const response = await fetch(`/api/admin/restaurants/${r.id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ ...r, is_open: !r.is_open })
        });

        const data = await response.json().catch(() => null);

        setNote(
            response.ok
                ? "Restaurant availability updated."
                : data?.detail || "Could not update restaurant."
        );

        await load(token);
        setBusy(false);
    }

    async function removeDish(id: string) {
        if (!window.confirm("Delete this dish?")) return;

        const response = await fetch(`/api/admin/dishes/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
        });

        const data = await response.json().catch(() => null);

        setNote(
            response.ok
                ? "Dish removed."
                : data?.detail || "Could not remove dish."
        );

        await load(token);
    }

    async function addRestaurant(e: React.FormEvent) {
        e.preventDefault();

        const r = await fetch("/api/admin/restaurants", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(restaurant)
        });

        const d = await r.json().catch(() => null);

        setNote(
            r.ok
                ? "Restaurant added."
                : d?.detail || "Could not add restaurant."
        );

        if (r.ok) load(token);
    }

    async function addDish(e: React.FormEvent) {
        e.preventDefault();

        const r = await fetch("/api/admin/dishes", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                ...dish,
                allergens: dish.allergens
                    .split(",")
                    .map(x => x.trim())
                    .filter(Boolean),
                price: Number(dish.price)
            })
        });

        const d = await r.json().catch(() => null);

        setNote(
            r.ok
                ? "Dish added."
                : d?.detail || "Could not add dish."
        );

        if (r.ok) load(token);
    }

    return (
        <main className="min-h-dvh max-w-6xl mx-auto p-6 md:p-10 space-y-6">
            <Link href="/" className="underline">
                ← Home
            </Link>

            <h1 className="text-4xl font-extrabold">
                Admin dashboard
            </h1>

            {note && (
                <p role="status" className="bg-orange-100 rounded-xl p-3">
                    {note}
                </p>
            )}

            {stats && (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    {Object.entries(stats).map(([k, v]) => (
                        <div key={k} className="bg-white rounded-2xl p-4">
                            <p className="text-sm text-muted capitalize">
                                {k.replaceAll("_", " ")}
                            </p>

                            <p className="text-3xl font-extrabold">
                                {v}
                            </p>
                        </div>
                    ))}
                </div>
            )}

            <section className="bg-white rounded-3xl p-6">
                <h2 className="text-xl font-bold mb-4">
                    Orders
                </h2>

                {orders.map(o => (
                    <div
                        key={o.order_id}
                        className="flex flex-wrap justify-between gap-3 border-b border-line py-3"
                    >
                        <div>
                            <p className="font-mono text-xs break-all">
                                {o.order_id}
                            </p>

                            <p>
                                {o.status} · ₹{o.total}
                            </p>
                        </div>

                        <select
                            className="field !w-auto"
                            disabled={busy}
                            value={o.status}
                            onChange={e => updateStatus(o.order_id, e.target.value)}
                        >
                            <option value={o.status}>
                                {o.status}
                            </option>

                            {({
                                PLACED: ["ACCEPTED", "CANCELLED"],
                                ACCEPTED: ["PREPARING", "CANCELLED"],
                                PREPARING: ["OUT_FOR_DELIVERY"],
                                OUT_FOR_DELIVERY: ["DELIVERED"]
                            } as Record<string, string[]>)[o.status]?.map(s => (
                                <option key={s}>{s}</option>
                            ))}
                        </select>
                    </div>
                ))}
            </section>

            <section className="bg-white rounded-3xl p-6 space-y-4">
                <h2 className="text-xl font-bold">
                    Restaurant catalogue
                </h2>

                {restaurants.map(r => (
                    <div
                        key={r.id}
                        className="flex justify-between gap-3 border-b border-line py-2"
                    >
                        <span>
                            {r.name} · {r.city} · {r.cuisine}
                        </span>

                        <button
                            className="underline"
                            disabled={busy}
                            onClick={() => toggleRestaurant(r)}
                        >
                            {r.is_open ? "Set closed" : "Set open"}
                        </button>
                    </div>
                ))}

                <div className="border-t border-line pt-4">
                    <h3 className="font-bold mb-2">
                        Menu catalogue
                    </h3>

                    {dishes.map(d => (
                        <div
                            key={d.id}
                            className="flex justify-between gap-3 border-b border-line py-2"
                        >
                            <span>
                                {d.name} · ₹{d.price} · {d.veg_type}
                            </span>

                            <button
                                className="underline text-red-700"
                                onClick={() => removeDish(d.id)}
                            >
                                Delete
                            </button>
                        </div>
                    ))}
                </div>

                <form
                    onSubmit={addRestaurant}
                    className="border-t border-line pt-4 grid md:grid-cols-2 gap-3"
                >
                    <h3 className="md:col-span-2 font-bold">
                        Add restaurant
                    </h3>

                    {(["name", "city", "cuisine", "description", "open_hours"] as const).map(k => (
                        <label key={k} className="text-sm capitalize">
                            {k.replaceAll("_", " ")}

                            <input
                                className="field mt-1"
                                required={k !== "description"}
                                value={restaurant[k]}
                                onChange={e =>
                                    setRestaurant({
                                        ...restaurant,
                                        [k]: e.target.value
                                    })
                                }
                            />
                        </label>
                    ))}

                    {(["lat", "lng", "rating", "price_band"] as const).map(k => (
                        <label key={k} className="text-sm capitalize">
                            {k}

                            <input
                                className="field mt-1"
                                type="number"
                                step={
                                    k === "price_band"
                                        ? "1"
                                        : k === "rating"
                                            ? "0.1"
                                            : "any"
                                }
                                value={restaurant[k]}
                                onChange={e =>
                                    setRestaurant({
                                        ...restaurant,
                                        [k]: Number(e.target.value)
                                    })
                                }
                            />
                        </label>
                    ))}

                    <label className="flex gap-2 items-center">
                        <input
                            type="checkbox"
                            checked={restaurant.is_open}
                            onChange={e =>
                                setRestaurant({
                                    ...restaurant,
                                    is_open: e.target.checked
                                })
                            }
                        />
                        Open
                    </label>

                    <button className="btn">
                        Add restaurant
                    </button>
                </form>

                <form
                    onSubmit={addDish}
                    className="border-t border-line pt-4 grid md:grid-cols-2 gap-3"
                >
                    <h3 className="md:col-span-2 font-bold">
                        Add dish
                    </h3>

                    <label className="text-sm">
                        Restaurant

                        <select
                            className="field mt-1"
                            required
                            value={dish.restaurant_id}
                            onChange={e =>
                                setDish({
                                    ...dish,
                                    restaurant_id: e.target.value
                                })
                            }
                        >
                            <option value="">
                                Select restaurant
                            </option>

                            {restaurants.map(r => (
                                <option key={r.id} value={r.id}>
                                    {r.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="text-sm">
                        Dish name

                        <input
                            className="field mt-1"
                            required
                            value={dish.name}
                            onChange={e =>
                                setDish({
                                    ...dish,
                                    name: e.target.value
                                })
                            }
                        />
                    </label>

                    <label className="text-sm">
                        Type

                        <select
                            className="field mt-1"
                            value={dish.veg_type}
                            onChange={e =>
                                setDish({
                                    ...dish,
                                    veg_type: e.target.value
                                })
                            }
                        >
                            {["veg", "egg", "nonveg"].map(x => (
                                <option key={x}>{x}</option>
                            ))}
                        </select>
                    </label>

                    <label className="text-sm">
                        Allergens

                        <input
                            className="field mt-1"
                            value={dish.allergens}
                            onChange={e =>
                                setDish({
                                    ...dish,
                                    allergens: e.target.value
                                })
                            }
                        />
                    </label>

                    {(["spice_level", "price", "prep_minutes", "rating"] as const).map(k => (
                        <label key={k} className="text-sm capitalize">
                            {k.replaceAll("_", " ")}

                            <input
                                className="field mt-1"
                                type="number"
                                step={
                                    k === "price"
                                        ? "0.01"
                                        : k === "rating"
                                            ? "0.1"
                                            : "1"
                                }
                                value={dish[k]}
                                onChange={e =>
                                    setDish({
                                        ...dish,
                                        [k]: Number(e.target.value)
                                    })
                                }
                            />
                        </label>
                    ))}

                    <label className="flex gap-2 items-center">
                        <input
                            type="checkbox"
                            checked={dish.jain_friendly}
                            onChange={e =>
                                setDish({
                                    ...dish,
                                    jain_friendly: e.target.checked
                                })
                            }
                        />
                        Jain-friendly
                    </label>

                    <button className="btn">
                        Add dish
                    </button>
                </form>
            </section>
        </main>
    );
}
