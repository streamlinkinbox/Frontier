import { createServer } from "vite";
const server = await createServer({
  server: { host: "0.0.0.0", port: 5181 },
  plugins: [
    {
      name: "sea-preview",
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url === "/") req.url = "/sea.html";
          next();
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
