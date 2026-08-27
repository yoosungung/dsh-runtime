import { createDeployApiApp } from "./app.js";

const port = Number(process.env.PORT ?? 8002);
const server = createDeployApiApp();
server.listen(port, () => {
  console.error(`deploy-api listening on :${port}`);
});
