# Food Photography Credits

Twiggy Genie uses food photography delivered through the **Unsplash image CDN** to enhance restaurant discovery, menu browsing, and the application's visual experience.

Image URLs and dish-to-image mappings are centralized in:

```text
frontend/lib/images.ts
```

Images are rendered through the reusable `Photo` component, which supports lazy loading, descriptive alternative text, and a fallback icon when a remote image cannot be loaded.

## Image Sources and Photographer Credits

The following photographs are attributed to their respective photographers and source pages. Each source page identifies the photograph's applicable Unsplash License.

| Food Category | Photographer | Source |
|---|---|---|
| Biryani | Steve Tsang | [View photograph](https://unsplash.com/photos/food-photography-of-bowl-of-chicken-biryani-OterGMpkdsM) |
| Pizza | Dineshkumar M | [View photograph](https://unsplash.com/photos/a-pizza-with-cheese-and-toppings-pxmBc2lDiMU) |
| Burger | Rodrigo Pereira | [View photograph](https://unsplash.com/photos/food-photography-of-meat-burger-with-tomatoes-and-lettuce-bR9VPHnwWg0) |
| Dosa | Zoshua Colah | [View photograph](https://unsplash.com/photos/a-delicious-dosa-is-served-with-sides-3qHDm3IQCUs) |
| Idli and Sambar | Mayur Roxan | [View photograph](https://unsplash.com/photos/idli-with-chutneys-and-sambar-served-with-coffee-4p1ecFBZSxA) |
| Pasta | Bruna Branco | [View photograph](https://unsplash.com/photos/pasta-on-plate-with-fork-t8hTmte4O_g) |
| Noodles / Ramen | Alison Marras | [View photograph](https://unsplash.com/photos/bowl-of-ramen-SdS_XZ2CBqo) |
| Fried Rice | Obi | [View photograph](https://unsplash.com/photos/fried-rice-on-ceramic-plate-kdB88FBL8bs) |
| Gulab Jamun | Anish Takke | [View photograph](https://unsplash.com/photos/a-red-bowl-filled-with-oranges-on-top-of-a-table-wZjJYDw39o4) |
| South Indian Thali / Hero Image | Zoshua Colah | [View photograph](https://unsplash.com/photos/a-silver-plate-topped-with-rice-and-different-types-of-food-dncjnYtmWHo) |

## Usage and Attribution Notes

- Photographs are remotely served through the Unsplash CDN; they are not bundled as local project assets.
- An active internet connection is required to retrieve remote images.
- The `Photo` component provides a fallback icon when an image request fails.
- Images are used for illustrative food and cuisine representation.
- Restaurant records in Twiggy Genie are synthetic demonstration data. Photographs must not be interpreted as verified images of the corresponding restaurants.
- Refer to each original Unsplash source page for applicable licensing information.

---

*Twiggy Genie — Food discovery enhanced with visual storytelling.*