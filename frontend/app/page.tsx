"use client";

import { useEffect, useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import { ArrowUp, Check, LoaderCircle, X } from "lucide-react";
import Link from "next/link";
import { Photo } from "../lib/Photo";
import { HERO_FOOD_PHOTO } from "../lib/images";
import { Browse } from "./browse";

type Msg =
    | { kind: "user" | "genie" | "error"; text: string }
    | {
          kind: "tool";
          tool: string;
          state: "running" | "ok" | "failed";
          note?: string;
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

const LABEL: Record<string, string> = {
    search_restaurants: "Searching restaurants",
    get_menu: "Checking the menu",
    add_to_cart: "Updating your cart",
    view_cart: "Reading your cart",
    preview_order: "Preparing your preview",
    place_order: "Placing your order",
    track_order: "Tracking your order",
    cancel_order: "Cancelling your order",
};

const CHIPS = [
    "Find something spicy under ₹300",
    "Show Jain-friendly meals",
    "I want chicken biryani",
    "Something that arrives in 30 minutes",
];

function Setup({ done }: { done: (t: string) => void }) {
    const [f, set] = useState({
        email: "",
        password: "",
        city: "Bengaluru",
        diet: "veg",
        allergens: "",
        budget: "",
    });

    const [error, setError] = useState("");

    async function go(path: "register" | "login") {
        const profile = {
            city: f.city,
            diet: f.diet,
            allergens: f.allergens
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            budget: f.budget ? Number(f.budget) : null,
        };

        const r = await fetch(`/api/auth/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: f.email,
                password: f.password,
                ...(path === "register" && { profile }),
            }),
        }).catch(() => null);

        const d = await r?.json().catch(() => null);

        if (r?.ok) {
            done(d.token);
        } else {
            setError(
                typeof d?.detail === "string"
                    ? d.detail
                    : "Check your email, use 8 or more characters for the password, and make sure the server is running."
            );
        }
    }

    const input = (k: keyof typeof f, label: string, type = "text") => (
        <label className="block text-sm font-semibold">
            {label}
            <input
                className="field mt-1"
                type={type}
                value={f[k]}
                onChange={(e) => set({ ...f, [k]: e.target.value })}
            />
        </label>
    );

    const pick = (
        k: "city" | "diet",
        label: string,
        options: string[]
    ) => (
        <label className="block text-sm font-semibold">
            {label}
            <select
                className="field mt-1"
                value={f[k]}
                onChange={(e) => set({ ...f, [k]: e.target.value })}
            >
                {options.map((o) => (
                    <option key={o}>{o}</option>
                ))}
            </select>
        </label>
    );

    return (
        <main className="min-h-dvh grid lg:grid-cols-2">
            <section className="relative isolate overflow-hidden bg-ink text-white p-10 lg:p-16 flex flex-col justify-between gap-10">
                <img
                    src={HERO_FOOD_PHOTO}
                    alt="A beautifully presented South Indian meal"
                    className="absolute inset-0 -z-20 size-full object-cover"
                />

                <div className="absolute inset-0 -z-10 bg-gradient-to-br from-stone-950/85 via-stone-950/55 to-orange-950/60" />

                <p className="text-xl font-extrabold">Twiggy Genie</p>

                <h1 className="text-5xl lg:text-7xl font-extrabold leading-[1.02] tracking-tight">
                    Your cravings.
                    <br />
                    Your AI.
                    <br />
                    One delicious experience.
                </h1>

                <p className="text-lg max-w-md text-white/90">
                    Tell Genie what you want to eat. Nothing is ordered until
                    you say so.
                </p>

                <span className="text-xs tracking-[0.2em] uppercase text-white/75">
                    A little magic. A lot of flavour.
                </span>
            </section>

            <section className="p-8 lg:p-16 grid place-content-center gap-4 w-full max-w-lg mx-auto">
                {input("email", "Email", "email")}
                {input("password", "Password", "password")}

                <div className="grid grid-cols-2 gap-3">
                    {pick("city", "City", [
                        "Bengaluru",
                        "Mumbai",
                        "Delhi",
                        "Hyderabad",
                        "Chennai",
                        "Pune",
                    ])}
                    {pick("diet", "Diet", [
                        "veg",
                        "jain",
                        "eggetarian",
                        "nonveg",
                    ])}
                </div>

                {input("allergens", "Allergies, separated by commas")}
                {input("budget", "Default budget in ₹ (optional)", "number")}

                {error && (
                    <p role="alert" className="text-red-700">
                        {error}
                    </p>
                )}

                <button className="btn" onClick={() => go("register")}>
                    Create account
                </button>

                <button
                    className="font-semibold underline"
                    onClick={() => go("login")}
                >
                    Log in with this email and password
                </button>
            </section>
        </main>
    );
}

export default function Home() {
    const [token, setToken] = useState("");
    const [msgs, setMsgs] = useState<Msg[]>([]);
    const [cart, setCart] = useState<Cart | null>(null);

    const [text, setText] = useState("");
    const [busy, setBusy] = useState(false);
    const [pending, setPending] = useState(false);
    const [cid, setCid] = useState<string | null>(null);

    const [tab, setTab] = useState<"browse" | "genie">("genie");

    const [conversations, setConversations] = useState<
        { conversation_id: string; title: string; updated_at: number }[]
    >([]);

    const [historyOpen, setHistoryOpen] = useState(false);

    useEffect(() => {
        setToken(sessionStorage.getItem("token") ?? "");
    }, []);

    useEffect(() => {
        if (token) {
            loadCart();
            loadConversations();
        }
    }, [token]);

    if (!token)
        return (
            <Setup
                done={(t) => {
                    sessionStorage.setItem("token", t);
                    setToken(t);
                }}
            />
        );

    const add = (m: Msg) => setMsgs((x) => [...x, m]);

    const auth = () => ({ Authorization: `Bearer ${token}` });

    const loadCart = async () => {
        const r = await fetch("/api/cart", { headers: auth() });

        if (r.ok) {
            setCart(await r.json());
        } else if (r.status === 401) {
            sessionStorage.removeItem("token");
            setToken("");
        }
    };

    const loadConversations = async () => {
        const r = await fetch("/api/genie/conversations", {
            headers: auth(),
        });

        if (r.ok) {
            setConversations(await r.json());
        }
    };

    async function openConversation(id: string) {
        const r = await fetch(`/api/genie/conversations/${id}`, {
            headers: auth(),
        });

        if (!r.ok) return;

        const d = await r.json();

        setCid(id);
        setMsgs(
            d.messages.map((m: any) => ({
                kind: m.role === "user" ? "user" : "genie",
                text: m.content,
            }))
        );
        setTab("genie");
        setHistoryOpen(false);
    }

    async function logout() {
        await fetch("/api/auth/logout", {
            method: "POST",
            headers: auth(),
        }).catch(() => {});

        sessionStorage.removeItem("token");
        setToken("");
    }

    async function addDish(dish_id: string) {
        const quantity =
            (cart?.items.find((x) => x.dish_id === dish_id)?.qty ?? 0) + 1;

        const r = await fetch("/api/cart/items", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ dish_id, quantity }),
        });

        const d = await r.json().catch(() => null);

        if (!r.ok) return `Not added: ${d?.detail ?? "server error"}`;

        setCart(d);
        setPending(false);
        return null;
    }

    function handle(event: string, d: any) {
        if (event === "start") setCid(d.conversation_id);

        if (event === "text") {
            add({ kind: "genie", text: d.text });
        }

        if (event === "error") {
            add({ kind: "error", text: d.message });
        }

        if (event === "tool_start") {
            add({
                kind: "tool",
                tool: d.tool,
                state: "running",
            });
        }

        if (event === "tool_result") {
            setMsgs((x) => {
                const i = x.findLastIndex(
                    (m) =>
                        m.kind === "tool" &&
                        m.tool === d.tool &&
                        m.state === "running"
                );

                return x.map((m, j) =>
                    j === i
                        ? {
                              kind: "tool",
                              tool: d.tool,
                              state: d.ok ? "ok" : "failed",
                              note:
                                  d.result?.error ??
                                  (d.result?.order_id &&
                                      `Order ${d.result.order_id}`),
                          }
                        : m
                );
            });

            if (
                d.ok &&
                (d.tool === "preview_order" ||
                    d.result?.status === "NEEDS_SECOND_CONFIRMATION")
            ) {
                setPending(true);
            }

            loadCart();
        }
    }

    async function send(message: string) {
        if (!message.trim() || busy) return;

        setTab("genie");
        setBusy(true);
        setPending(false);
        setText("");

        add({ kind: "user", text: message });

        try {
            const r = await fetch("/api/genie/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    message,
                    conversation_id: cid,
                }),
            });

            if (!r.ok || !r.body) throw new Error();

            const reader = r.body
                .pipeThrough(new TextDecoderStream())
                .getReader();

            let buf = "";

            for (;;) {
                const { value, done } = await reader.read();

                if (done) break;

                buf += value;

                const parts = buf.split("\n\n");
                buf = parts.pop()!;

                for (const p of parts) {
                    const [e, data] = p.split("\n");
                    handle(e.slice(7), JSON.parse(data.slice(6)));
                }
            }
        } catch {
            add({
                kind: "error",
                text: "Couldn't reach Genie. Check that the server is running, then send again.",
            });
        }

        setBusy(false);
        loadConversations();
    }

    return (
        <MotionConfig reducedMotion="user">
            <main className="h-dvh grid grid-rows-[1fr_auto] lg:grid-rows-1 lg:grid-cols-[1fr_400px]">
                <section className="flex flex-col min-h-0">
                    <header className="px-4 py-3 border-b border-line bg-white flex flex-wrap items-center gap-2">
                        <span className="mr-auto text-xl font-extrabold">
                            Twiggy Genie
                        </span>

                        {(["browse", "genie"] as const).map((t) => (
                            <button
                                key={t}
                                aria-current={tab === t}
                                onClick={() => setTab(t)}
                                className={`rounded-full px-3 py-2 text-sm font-semibold ${
                                    tab === t ? "bg-flame" : ""
                                }`}
                            >
                                {t === "browse" ? "Restaurants" : "Ask Genie"}
                            </button>
                        ))}

                        <button
                            className="rounded-full px-3 py-2 text-sm font-semibold border border-line"
                            onClick={() => setHistoryOpen((v) => !v)}
                        >
                            History
                        </button>

                        <Link
                            className="rounded-full px-3 py-2 text-sm font-semibold border border-line"
                            href="/orders"
                        >
                            Orders
                        </Link>

                        <Link
                            className="rounded-full px-3 py-2 text-sm font-semibold border border-line"
                            href="/profile"
                        >
                            Profile
                        </Link>

                        <Link
                            className="rounded-full px-3 py-2 text-sm font-semibold border border-line"
                            href="/checkout"
                        >
                            Checkout
                        </Link>

                        <button className="text-sm underline" onClick={logout}>
                            Log out
                        </button>
                    </header>

                    {historyOpen && (
                        <div className="border-b border-line bg-white p-4 max-h-48 overflow-y-auto">
                            <div className="flex justify-between mb-2">
                                <b>Previous conversations</b>

                                <button
                                    className="underline text-sm"
                                    onClick={() => {
                                        setCid(null);
                                        setMsgs([]);
                                        setHistoryOpen(false);
                                    }}
                                >
                                    New chat
                                </button>
                            </div>

                            {conversations.length ? (
                                conversations.map((c) => (
                                    <button
                                        key={c.conversation_id}
                                        className="block text-left w-full py-2 border-t border-line hover:text-flame"
                                        onClick={() =>
                                            openConversation(c.conversation_id)
                                        }
                                    >
                                        {c.title}
                                    </button>
                                ))
                            ) : (
                                <p className="text-sm text-muted">
                                    No saved conversations yet.
                                </p>
                            )}
                        </div>
                    )}

                    {tab === "browse" && (
                        <div className="flex-1 overflow-y-auto p-6">
                            <Browse token={token} add={addDish} />
                        </div>
                    )}

                    <div
                        aria-live="polite"
                        hidden={tab !== "genie"}
                        className="flex-1 overflow-y-auto p-6 space-y-3 w-full max-w-3xl mx-auto"
                    >
                        {!msgs.length && (
                            <div className="pt-10">
                                <h1 className="text-3xl lg:text-4xl font-extrabold max-w-xl">
                                    Hey! I’m Genie. Tell me what you’re craving,
                                    and I’ll find the perfect meal for you.
                                </h1>

                                <div className="flex flex-wrap gap-2 mt-6">
                                    {CHIPS.map((c) => (
                                        <button
                                            key={c}
                                            onClick={() => send(c)}
                                            className="rounded-full border border-line bg-white px-4 py-2 font-semibold hover:border-flame"
                                        >
                                            {c}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {msgs.map((m, i) =>
                            m.kind === "tool" ? (
                                <div
                                    key={i}
                                    className="flex gap-3 items-center pl-3 border-l-2 border-flame text-sm"
                                >
                                    {m.state === "running" ? (
                                        <LoaderCircle
                                            className="size-4 animate-spin"
                                            aria-label="Running"
                                        />
                                    ) : m.state === "ok" ? (
                                        <Check
                                            className="size-4 text-green-700"
                                            aria-label="Done"
                                        />
                                    ) : (
                                        <X
                                            className="size-4 text-red-700"
                                            aria-label="Failed"
                                        />
                                    )}

                                    <span>
                                        <b>{LABEL[m.tool] ?? m.tool}</b>{" "}
                                        <span className="text-muted">
                                            {m.tool}
                                        </span>

                                        {m.note && (
                                            <span className="block">
                                                {m.note}
                                            </span>
                                        )}
                                    </span>
                                </div>
                            ) : (
                                <motion.p
                                    key={i}
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`w-fit max-w-[85%] whitespace-pre-wrap rounded-3xl px-5 py-3 ${
                                        m.kind === "user"
                                            ? "ml-auto bg-ink text-white rounded-br-md"
                                            : m.kind === "error"
                                              ? "bg-red-50 text-red-800"
                                              : "bg-white border border-line rounded-bl-md"
                                    }`}
                                >
                                    {m.text}
                                </motion.p>
                            )
                        )}
                    </div>

                    <div
                        className={`p-4 gap-2 w-full ${
                            tab === "genie" ? "flex" : "hidden"
                        } max-w-3xl mx-auto`}
                    >
                        <input
                            aria-label="Message Genie"
                            className="field"
                            placeholder="What are you craving?"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            onKeyDown={(e) =>
                                e.key === "Enter" && send(text)
                            }
                        />

                        <button
                            aria-label="Send"
                            disabled={busy}
                            className="btn"
                            onClick={() => send(text)}
                        >
                            <ArrowUp className="size-5" />
                        </button>
                    </div>
                </section>

                <aside className="max-h-[40dvh] lg:max-h-none overflow-y-auto bg-orange-50 p-5">
                    <div className="ticket p-5 pb-8">
                        <h2 className="text-lg font-extrabold mb-3">
                            Your cart
                        </h2>

                        {!cart?.items.length ? (
                            <p className="text-muted">
                                Your cart is empty. Ask Genie for a dish.
                            </p>
                        ) : (
                            <>
                                {cart.items.map((x) => (
                                    <div
                                        key={x.dish_id}
                                        className="flex gap-3 py-3 border-b border-dashed border-line"
                                    >
                                        <Photo name={x.name} />

                                        <div className="flex-1">
                                            <p className="font-semibold">
                                                {x.name}
                                            </p>
                                            <p className="text-muted text-sm">
                                                {x.qty} × ₹{x.price}
                                            </p>
                                        </div>
                                    </div>
                                ))}

                                <dl className="grid grid-cols-2 gap-y-1 pt-3 tabular-nums">
                                    {[
                                        ["Subtotal", cart.subtotal],
                                        ["Delivery", cart.delivery_fee],
                                        ["Taxes", cart.tax],
                                    ].map(([k, v]) => (
                                        <div key={k} className="contents">
                                            <dt className="text-muted">
                                                {k}
                                            </dt>
                                            <dd className="text-right">
                                                ₹{v}
                                            </dd>
                                        </div>
                                    ))}

                                    <dt className="text-xl font-extrabold">
                                        Total
                                    </dt>
                                    <dd className="text-xl font-extrabold text-right">
                                        ₹{cart.total}
                                    </dd>
                                </dl>

                                {pending ? (
                                    <button
                                        className="btn w-full mt-4"
                                        disabled={busy}
                                        onClick={() => send("confirm")}
                                    >
                                        Confirm order
                                    </button>
                                ) : (
                                    <button
                                        className="btn w-full mt-4"
                                        disabled={busy}
                                        onClick={() =>
                                            send("Preview my order")
                                        }
                                    >
                                        Preview order
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                </aside>
            </main>
        </MotionConfig>
    );
}
