// Server lokal untuk pengembangan menggunakan Bun.
import app from "./app";

const port = Number(process.env.PORT || 8080);

Bun.serve({
  port,
  fetch: (request) => app.fetch(request),
});

console.log(`Klinik Fenida API running at http://localhost:${port}`);
