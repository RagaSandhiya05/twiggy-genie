import "./globals.css";

export const metadata = {
    title: "Twiggy Genie",
};

export default function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <head>
                <link
                    rel="stylesheet"
                    href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&display=swap"
                />
            </head>
            <body>{children}</body>
        </html>
    );
}
