import { createServer } from "vite";
const server = await createServer({
  server: {
    host: "0.0.0.0",
    port: Number(process.env.PORT || 5197),
    headers: { "Cache-Control": "no-store" },
  },
  plugins: [
    {
      name: "mine-preview",
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url.split("?")[0] === "/")
            req.url = req.url.replace("/", "/mine.html");
          next();
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
