import app from "./index";

const port = Number(process.env.PORT ?? 8080);
console.log(`Klinik Fenida API running at http://localhost:${port}`);
export default { port, fetch: app.fetch };
