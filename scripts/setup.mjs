import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const inContainer = existsSync("/app/bin/_run");
const npmCmd = inContainer
  ? "npm"
  : process.platform === "win32"
    ? resolve(root, "bin/npm.cmd")
    : resolve(root, "bin/npm");

if (!existsSync(resolve(root, ".env"))) {
  console.error("Greška: nedostaje .env fajl. Kopiraj .env.example u .env i upiši OCM_API_KEY.");
  process.exit(1);
}

function run(args) {
  const res = spawnSync(npmCmd, args, { cwd: root, stdio: "inherit" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

run(["run", "deploy"]);
run(["run", "invoke", "--", "syncChargers"]);
run(["run", "upload"]);

console.log("--- API endpoint ---");
run(["run", "url"]);