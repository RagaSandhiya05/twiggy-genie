"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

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

type Conversation = {
    conversation_id: string;
    title: string;
    updated_at: number;
};

const blank = {
    label: "Home",
    recipient_name: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postal_code: "",
    is_default: true
};

export default function ProfilePage() {
    const [token, setToken] = useState("");
    const [profile, setProfile] = useState<any>(null);
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [form, setForm] = useState(blank);
    const [editing, setEditing] = useState("");
    const [chats, setChats] = useState<Conversation[]>([]);
    const [note, setNote] = useState("");

    const router = useRouter();

    async function load(t: string) {
        const h = { Authorization: `Bearer ${t}` };

        const [p, a, c] = await Promise.all([
            fetch("/api/profile", { headers: h }),
            fetch("/api/addresses", { headers: h }),
            fetch("/api/genie/conversations", { headers: h })
        ]);

        if (p.ok) setProfile(await p.json());
        if (a.ok) setAddresses(await a.json());
        if (c.ok) setChats(await c.json());
    }

    useEffect(() => {
        const t = sessionStorage.getItem("token") || "";
        setToken(t);

        if (t) load(t);
    }, []);

    async function saveAddress(e: React.FormEvent) {
        e.preventDefault();

        const r = await fetch(
            editing ? `/api/addresses/${editing}` : "/api/addresses",
            {
                method: editing ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(form)
            }
        );

        const d = await r.json().catch(() => null);

        setNote(
            r.ok
                ? "Address saved."
                : d?.detail || "Could not save address."
        );

        if (r.ok) {
            setForm(blank);
            setEditing("");
            load(token);
        }
    }

    async function removeAddress(id: string) {
        const r = await fetch(`/api/addresses/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
        });

        setNote(
            r.ok
                ? "Address removed."
                : "Could not remove address."
        );

        load(token);
    }

    async function saveProfile(e: React.FormEvent) {
        e.preventDefault();

        const r = await fetch("/api/profile", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                ...profile,
                allergens:
                    typeof profile.allergens === "string"
                        ? profile.allergens
                            .split(",")
                            .map((x: string) => x.trim())
                            .filter(Boolean)
                        : profile.allergens
            })
        });

        setNote(
            r.ok
                ? "Profile updated."
                : "Could not update profile."
        );

        if (r.ok) load(token);
    }

    async function logout() {
        await fetch("/api/auth/logout", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` }
        }).catch(() => {});

        sessionStorage.removeItem("token");
        router.push("/");
    }

    if (!token)
        return (
            <main className="p-8">
                Please{" "}
                <Link href="/" className="underline">
                    log in
                </Link>
                .
            </main>
        );

    return (
        <main className="min-h-dvh max-w-4xl mx-auto p-6 md:p-10 space-y-7">
            <div className="flex justify-between">
                <Link href="/" className="underline">
                    ← Home
                </Link>

                <button
                    className="underline text-red-700"
                    onClick={logout}
                >
                    Log out
                </button>
            </div>

            <h1 className="text-4xl font-extrabold">
                Your profile
            </h1>

            {note && (
                <p role="status" className="bg-orange-100 rounded-xl p-3">
                    {note}
                </p>
            )}

            {profile && (
                <form
                    onSubmit={saveProfile}
                    className="bg-white rounded-3xl p-6 space-y-3"
                >
                    <h2 className="text-xl font-bold">
                        Preferences
                    </h2>

                    <label className="block">
                        City

                        <select
                            className="field mt-1"
                            value={profile.city}
                            onChange={e =>
                                setProfile({
                                    ...profile,
                                    city: e.target.value
                                })
                            }
                        >
                            {[
                                "Bengaluru",
                                "Mumbai",
                                "Delhi",
                                "Hyderabad",
                                "Chennai",
                                "Pune"
                            ].map(x => (
                                <option key={x}>{x}</option>
                            ))}
                        </select>
                    </label>

                    <label className="block">
                        Diet

                        <select
                            className="field mt-1"
                            value={profile.diet}
                            onChange={e =>
                                setProfile({
                                    ...profile,
                                    diet: e.target.value
                                })
                            }
                        >
                            {["veg", "jain", "eggetarian", "nonveg"].map(x => (
                                <option key={x}>{x}</option>
                            ))}
                        </select>
                    </label>

                    <label className="block">
                        Allergens (comma-separated)

                        <input
                            className="field mt-1"
                            value={
                                Array.isArray(profile.allergens)
                                    ? profile.allergens.join(", ")
                                    : profile.allergens
                            }
                            onChange={e =>
                                setProfile({
                                    ...profile,
                                    allergens: e.target.value
                                })
                            }
                        />
                    </label>

                    <label className="block">
                        Budget (₹)

                        <input
                            className="field mt-1"
                            type="number"
                            value={profile.budget ?? ""}
                            onChange={e =>
                                setProfile({
                                    ...profile,
                                    budget: e.target.value
                                        ? Number(e.target.value)
                                        : null
                                })
                            }
                        />
                    </label>

                    <button className="btn">
                        Save preferences
                    </button>
                </form>
            )}

            <section className="bg-white rounded-3xl p-6 space-y-4">
                <h2 className="text-xl font-bold">
                    Saved addresses
                </h2>

                {addresses.map(a => (
                    <div
                        key={a.id}
                        className="border-b border-line py-3"
                    >
                        <div className="flex justify-between gap-2">
                            <b>
                                {a.label}
                                {a.is_default ? " · Default" : ""}
                            </b>

                            <div className="flex gap-3">
                                <button
                                    className="underline"
                                    onClick={() => {
                                        setForm({
                                            ...a,
                                            line2: a.line2 || ""
                                        });
                                        setEditing(a.id);
                                    }}
                                >
                                    Edit
                                </button>

                                <button
                                    className="underline text-red-700"
                                    onClick={() => removeAddress(a.id)}
                                >
                                    Delete
                                </button>
                            </div>
                        </div>

                        <p>
                            {a.recipient_name} · {a.phone}
                        </p>

                        <p className="text-sm text-muted">
                            {a.line1} {a.line2}, {a.city}, {a.state}{" "}
                            {a.postal_code}
                        </p>
                    </div>
                ))}

                <form
                    onSubmit={saveAddress}
                    className="grid md:grid-cols-2 gap-3 pt-3"
                >
                    {(
                        [
                            "label",
                            "recipient_name",
                            "phone",
                            "line1",
                            "line2",
                            "city",
                            "state",
                            "postal_code"
                        ] as const
                    ).map(k => (
                        <label
                            key={k}
                            className="text-sm font-semibold capitalize"
                        >
                            {k.replaceAll("_", " ")}

                            <input
                                className="field mt-1"
                                required={k !== "line2"}
                                value={form[k] || ""}
                                onChange={e =>
                                    setForm({
                                        ...form,
                                        [k]: e.target.value
                                    })
                                }
                            />
                        </label>
                    ))}

                    <label className="flex gap-2 items-center">
                        <input
                            type="checkbox"
                            checked={form.is_default}
                            onChange={e =>
                                setForm({
                                    ...form,
                                    is_default: e.target.checked
                                })
                            }
                        />
                        Set as default
                    </label>

                    <div className="flex gap-3">
                        <button className="btn">
                            {editing ? "Update address" : "Add address"}
                        </button>

                        {editing && (
                            <button
                                type="button"
                                className="underline"
                                onClick={() => {
                                    setForm(blank);
                                    setEditing("");
                                }}
                            >
                                Cancel edit
                            </button>
                        )}
                    </div>
                </form>
            </section>

            <section className="bg-white rounded-3xl p-6 space-y-3">
                <h2 className="text-xl font-bold">
                    Genie chat history
                </h2>

                {!chats.length ? (
                    <p className="text-muted">
                        No saved conversations yet.
                    </p>
                ) : (
                    chats.map(c => (
                        <div
                            key={c.conversation_id}
                            className="flex justify-between gap-3 border-b border-line py-2"
                        >
                            <span>{c.title}</span>

                            <span className="text-xs text-muted">
                                {new Date(
                                    c.updated_at * 1000
                                ).toLocaleString()}
                            </span>
                        </div>
                    ))
                )}
            </section>

            <div className="flex gap-4">
                <Link className="underline" href="/orders">
                    Order history
                </Link>

                <Link className="underline" href="/checkout">
                    Checkout
                </Link>

                <Link className="underline" href="/admin">
                    Admin dashboard
                </Link>
            </div>
        </main>
    );
}
