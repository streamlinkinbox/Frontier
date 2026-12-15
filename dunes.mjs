import { createServer } from "vite";
const server = await createServer({
  server: { host: "0.0.0.0", port: 5183 },
  plugins: [
    {
      name: "desert-preview",
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url === "/") req.url = "/desert.html";
          next();
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
