import { createAuthApp } from "./app.js";

const port = Number(process.env.PORT ?? 8001);
createAuthApp().listen(port, () => {
  console.error(`auth listening on :${port}`);
});
