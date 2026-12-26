"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Clock, Flame, Star } from "lucide-react";
import { Photo } from "../lib/Photo";

type Place = {
    id: string;
    name: string;
    cuisine: string;
    rating: number;
    price_band: number;
    eta_minutes: number;
};

type Dish = {
    id: string;
    name: string;
    veg_type: string;
    jain_friendly: boolean;
    spice_level: number;
    allergens: string[];
    price: string;
    rating: number;
    eta_minutes: number;
    safe_for_you: boolean;
};

export function Browse({
    token,
    add,
}: {
    token: string;
    add: (dishId: string) => Promise<string | null>;
}) {
    const [places, setPlaces] = useState<Place[] | null>(null);
    const [open, setOpen] = useState<Place | null>(null);
    const [menu, setMenu] = useState<Dish[] | null>(null);

    const [f, set] = useState({
        q: "",
        sort: "rating",
        eta: "",
        price: "",
    });

    const [note, setNote] = useState("");

    const get = async (url: string) => {
        const r = await fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        if (!r.ok) {
            throw new Error(`Request failed: ${r.status}`);
        }

        return r.json();
    };

    // Load restaurants and apply filters.
    useEffect(() => {
        let live = true;
        setPlaces(null);

        const params = new URLSearchParams({
            sort: f.sort,
            ...(f.eta && { max_eta: f.eta }),
            ...(f.price && { max_dish_price: f.price }),
        });

        get(`/api/restaurants?${params}`)
            .then((data) => {
                if (live) setPlaces(data);
            })
            .catch(() => {
                if (live) {
                    setNote(
                        "Couldn't load restaurants. Check the server, then change a filter to retry."
                    );
                }
            });

        return () => {
            live = false;
        };
    }, [f.sort, f.eta, f.price]);

    // Open a restaurant and retrieve its menu.
    async function show(restaurant: Place) {
        setOpen(restaurant);
        setMenu(null);
        setNote("");

        try {
            const data = await get(
                `/api/restaurants/${restaurant.id}/menu`
            );

            setMenu(data);
        } catch {
            setNote(
                "Couldn't load this menu. Go back and open it again."
            );
        }
    }

    // Filter dropdown component.
    const select = (
        key: "sort" | "eta" | "price",
        label: string,
        options: [string, string][]
    ) => (
        <select
            aria-label={label}
            className="field !w-auto"
            value={f[key]}
            onChange={(e) =>
                set({
                    ...f,
                    [key]: e.target.value,
                })
            }
        >
            {options.map(([value, text]) => (
                <option key={value} value={value}>
                    {text}
                </option>
            ))}
        </select>
    );

    // Notification component.
    const Note = () =>
        note ? (
            <p
                role="status"
                className="sticky top-0 z-10 rounded-2xl bg-ink text-white px-4 py-3"
            >
                {note}
            </p>
        ) : null;

    // RESTAURANT MENU VIEW

    if (open) {
        return (
            <div className="space-y-4">
                <button
                    className="flex gap-2 items-center font-semibold"
                    onClick={() => {
                        setOpen(null);
                        setMenu(null);
                        setNote("");
                    }}
                >
                    <ArrowLeft className="size-4" />
                    All restaurants
                </button>

                {/* Restaurant-specific image */}
                <Photo
                    name={`${open.name} ${open.cuisine}`}
                    className="h-52 w-full rounded-3xl"
                />

                <div>
                    <h1 className="text-3xl font-extrabold">
                        {open.name}
                    </h1>

                    <p className="text-muted">
                        {open.cuisine}, rated {open.rating}. Open now, from{" "}
                        {open.eta_minutes} minutes.
                    </p>
                </div>

                <Note />

                {!menu ? (
                    <p>Loading menu…</p>
                ) : menu.length === 0 ? (
                    <p>No dishes are currently available.</p>
                ) : (
                    <div className="grid md:grid-cols-2 gap-x-8">
                        {menu.map((dish) => (
                            <article
                                key={dish.id}
                                className="flex gap-4 py-4 border-b border-line"
                            >
                                {/* Dish-specific image */}
                                <Photo
                                    name={dish.name}
                                    className="size-28 rounded-3xl"
                                />

                                <div className="flex-1 min-w-0">
                                    <h2 className="font-extrabold">
                                        {dish.name}
                                    </h2>

                                    <p className="text-sm font-semibold">
                                        <span
                                            className={
                                                dish.veg_type === "veg"
                                                    ? "text-green-700"
                                                    : "text-red-700"
                                            }
                                        >
                                            {{
                                                veg: "Veg",
                                                egg: "Contains egg",
                                                nonveg: "Non-veg",
                                            }[dish.veg_type] ?? dish.veg_type}
                                        </span>

                                        {dish.jain_friendly &&
                                            ", Jain-friendly"}
                                    </p>

                                    <p className="flex items-center gap-3 text-sm text-muted">
                                        <span
                                            className="flex"
                                            aria-label={`Spice ${dish.spice_level} of 5`}
                                        >
                                            {Array.from(
                                                { length: dish.spice_level },
                                                (_, index) => (
                                                    <Flame
                                                        key={index}
                                                        className="size-3.5 text-flame"
                                                    />
                                                )
                                            )}
                                        </span>

                                        <span>
                                            Rated {dish.rating}
                                        </span>

                                        <span>
                                            {dish.eta_minutes} min
                                        </span>
                                    </p>

                                    <p className="text-sm text-muted">
                                        Listed allergens:{" "}
                                        {dish.allergens?.join(", ") || "none"}
                                    </p>

                                    <div className="flex justify-between items-center mt-2">
                                        <b className="text-lg">
                                            ₹{dish.price}
                                        </b>

                                        {dish.safe_for_you ? (
                                            <button
                                                className="btn !py-2"
                                                onClick={async () => {
                                                    const result = await add(dish.id);

                                                    setNote(
                                                        result ??
                                                        `Added ${dish.name} to your cart`
                                                    );
                                                }}
                                            >
                                                Add to cart
                                            </button>
                                        ) : (
                                            <span className="text-sm text-red-700">
                                                Doesn’t fit your profile
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    // RESTAURANT LISTING VIEW

    const shown = places?.filter((restaurant) =>
        `${restaurant.name} ${restaurant.cuisine}`
            .toLowerCase()
            .includes(f.q.toLowerCase())
    );

    return (
        <div className="space-y-5">
            <h1 className="text-3xl font-extrabold">
                What are you in the mood for?
            </h1>

            <div className="flex flex-wrap gap-2">
                <input
                    aria-label="Search restaurants or cuisines"
                    placeholder="Search restaurants or cuisines"
                    className="field !w-auto flex-1 min-w-56"
                    value={f.q}
                    onChange={(e) =>
                        set({
                            ...f,
                            q: e.target.value,
                        })
                    }
                />

                {select("sort", "Sort by", [
                    ["rating", "Top rated"],
                    ["eta", "Fastest"],
                    ["price", "Lowest price"],
                ])}

                {select("eta", "Delivery time", [
                    ["", "Any time"],
                    ["30", "Within 30 min"],
                    ["45", "Within 45 min"],
                ])}

                {select("price", "Dish price", [
                    ["", "Any price"],
                    ["200", "Dishes under ₹200"],
                    ["300", "Dishes under ₹300"],
                ])}
            </div>

            <Note />

            {!shown ? (
                <p>Loading restaurants…</p>
            ) : shown.length === 0 ? (
                <p>
                    No restaurants match. Try a different search or filter.
                </p>
            ) : (
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-6">
                    {shown.map((restaurant) => (
                        <button
                            key={restaurant.id}
                            onClick={() => show(restaurant)}
                            className="group text-left"
                        >
                            {/* Restaurant-specific image */}
                            <Photo
                                name={`${restaurant.name} ${restaurant.cuisine}`}
                                className="h-44 w-full rounded-3xl group-hover:brightness-95"
                            />

                            <h2 className="mt-2 text-lg font-extrabold group-hover:text-flame">
                                {restaurant.name}
                            </h2>

                            <p className="text-muted">
                                {restaurant.cuisine}
                            </p>

                            <p className="flex gap-4 text-sm font-semibold">
                                <span className="flex items-center gap-1">
                                    <Star className="size-4 text-flame" />
                                    {restaurant.rating}
                                </span>

                                <span className="flex items-center gap-1">
                                    <Clock className="size-4" />
                                    {restaurant.eta_minutes} min
                                </span>

                                <span
                                    aria-label={`Price band ${restaurant.price_band} of 4`}
                                >
                                    {"₹".repeat(restaurant.price_band)}
                                </span>
                            </p>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
