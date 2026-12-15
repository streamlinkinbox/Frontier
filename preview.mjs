import { createServer } from "vite";
const server = await createServer({
  server: { host: "0.0.0.0", port: 5180 },
  plugins: [
    {
      name: "city-preview",
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url === "/") req.url = "/mech.html";
          next();
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
