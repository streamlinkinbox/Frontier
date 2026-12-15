import { createServer } from "vite";
const server = await createServer({
  server: {
    host: "0.0.0.0",
    port: Number(process.env.PORT || 5188),
    headers: { "Cache-Control": "no-store" },
  },
  plugins: [
    {
      name: "root-collapse-preview",
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url.split("?")[0] === "/")
            req.url = req.url.replace("/", "/root-collapse.html");
          next();
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
