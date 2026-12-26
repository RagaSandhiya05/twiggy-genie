export default {
    compress: false, // compression would buffer the event stream

    async rewrites() {
        return [
            {
                source: "/api/:p*",
                destination:
                    (process.env.API_URL || "http://127.0.0.1:8000") +
                    "/api/:p*",
            },
        ];
    },
};
