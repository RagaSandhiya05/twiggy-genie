"use client";

import { useEffect, useState } from "react";
import { Utensils } from "lucide-react";
import { imageFor } from "./images";

export function Photo({
    name,
    className = "size-16 rounded-2xl",
}: {
    name: string;
    className?: string;
}) {
    const src = imageFor(name);
    const [bad, setBad] = useState(false);

    useEffect(() => {
        setBad(false);
    }, [src]);

    return (
        <div
            className={`${className} shrink-0 overflow-hidden bg-orange-100 grid place-items-center`}
        >
            {bad ? (
                <Utensils aria-hidden className="text-flame" />
            ) : (
                <img
                    src={src}
                    alt={`${name} food photograph`}
                    loading="lazy"
                    decoding="async"
                    onError={() => setBad(true)}
                    className="size-full object-cover"
                />
            )}
        </div>
    );
}
