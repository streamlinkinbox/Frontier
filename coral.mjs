import { createServer } from "vite";
const server = await createServer({
  server: { host: "0.0.0.0", port: 5182 },
  plugins: [
    {
      name: "reef-preview",
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url === "/") req.url = "/reef.html";
          next();
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
