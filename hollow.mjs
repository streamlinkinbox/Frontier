import { createServer } from "vite";
const server = await createServer({
  server: { host: "0.0.0.0", port: 5184 },
  plugins: [
    {
      name: "lair-preview",
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url === "/") req.url = "/lair.html";
          next();
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
