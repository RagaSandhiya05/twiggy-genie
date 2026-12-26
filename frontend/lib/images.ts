const photo = (id: string) =>
    `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

const PHOTOS: Record<string, string[]> = {
    biryani: [
        photo("photo-1589302168068-964664d93dc0"),
        photo("photo-1563379091339-03246963d96c"),
        photo("photo-1585937421612-70a008356fbe"),
    ],
    southIndian: [
        photo("photo-1567188040759-fb8a883dc6d8"),
        photo("photo-1631452180519-c014fe946bc7"),
        photo("photo-1585937421612-70a008356fbe"),
    ],
    curry: [
        photo("photo-1603894584373-5ac82b2ae398"),
        photo("photo-1585937421612-70a008356fbe"),
        photo("photo-1631452180519-c014fe946bc7"),
    ],
    rice: [
        photo("photo-1589302168068-964664d93dc0"),
        photo("photo-1563379091339-03246963d96c"),
        photo("photo-1603894584373-5ac82b2ae398"),
    ],
    chinese: [
        photo("photo-1569718212165-3a8278d5f624"),
        photo("photo-1512058564366-18510be2db19"),
        photo("photo-1585032226651-759b368d7246"),
    ],
    seafood: [
        photo("photo-1559737558-2f5a35f4523b"),
        photo("photo-1519708227418-c8fd9a32b7a2"),
        photo("photo-1559847844-5315695dadae"),
    ],
    streetFood: [
        photo("photo-1601050690597-df0568f70950"),
        photo("photo-1565299624946-b28f40a0ae38"),
        photo("photo-1568901346375-23c9450c58cd"),
    ],
    dessert: [
        photo("photo-1551024506-0bccd828d307"),
        photo("photo-1563805042-7684c019e1cb"),
        photo("photo-1488477181946-6428a0291777"),
    ],
    healthy: [
        photo("photo-1546069901-ba9599a7e63c"),
        photo("photo-1540189549336-e6e99c3679fe"),
        photo("photo-1512621776951-a57141f2eefd"),
    ],
    general: [
        photo("photo-1547592180-85f173990554"),
        photo("photo-1555939594-58d7cb561ad1"),
        photo("photo-1546069901-ba9599a7e63c"),
    ],
};

const hash = (value: string): number => {
    let result = 0;

    for (let i = 0; i < value.length; i++) {
        result = (result * 31 + value.charCodeAt(i)) >>> 0;
    }

    return result;
};

const normalize = (name: string) =>
    name
        .toLowerCase()
        .replace(/\s*\((combo|large|regular|special)\)\s*/gi, "")
        .replace(/\s+/g, " ")
        .trim();

const DISH_CATEGORIES: [RegExp, keyof typeof PHOTOS][] = [
    [/biryani/, "biryani"],
    [/dosa|idli|vada|upma/, "southIndian"],
    [/rice|khichdi/, "rice"],
    [/noodle|manchurian|kung pao|chilli paneer/, "chinese"],
    [/fish|crab|prawn|seafood/, "seafood"],
    [/gulab jamun|rasmalai|brownie|custard|chikki/, "dessert"],
    [/salad|sprouts|quinoa/, "healthy"],
    [/pani puri|bhel puri|pav bhaji|vada pav|dabeli|chaat/, "streetFood"],
    [/chicken|mutton|paneer|dal|curry|paratha|bhature|thali/, "curry"],
];

function selectPhoto(name: string, category: keyof typeof PHOTOS) {
    const list = PHOTOS[category];
    const index = hash(name) % list.length;

    return list[index];
}

export const imageFor = (name: string): string => {
    const key = normalize(name);

    const category =
        DISH_CATEGORIES.find(([pattern]) => pattern.test(key))?.[1] ??
        "general";

    return selectPhoto(key, category);
};

export const restaurantImageFor = (
    name: string,
    cuisine: string
): string => {
    const category =
        /south indian/i.test(cuisine)
            ? "southIndian"
            : /biryani/i.test(cuisine)
              ? "biryani"
              : /chinese/i.test(cuisine)
                ? "chinese"
                : /seafood/i.test(cuisine)
                  ? "seafood"
                  : /dessert/i.test(cuisine)
                    ? "dessert"
                    : /healthy/i.test(cuisine)
                      ? "healthy"
                      : /street food/i.test(cuisine)
                        ? "streetFood"
                        : "curry";

    return selectPhoto(`${name}-${cuisine}`.toLowerCase(), category);
};

export const HERO_FOOD_PHOTO = photo(
    "photo-1585937421612-70a008356fbe"
);
