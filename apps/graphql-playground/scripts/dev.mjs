// Orquestador simple: levanta el server (tsx watch) y Vite a la vez.
// Se usa `node scripts/dev.mjs` porque `concurrently`/`pnpm run` pasan por
// cmd.exe en Windows y fallan con ENOENT en entornos con PATH limitado.
// Spawn directo a node no necesita shell.

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");

function run(label, args) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: ["inherit", "pipe", "pipe"] });
  const prefix = (chunk) =>
    chunk
      .toString()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => `[${label}] ${line}`)
      .join("\n") + "\n";
  child.stdout.on("data", (chunk) => process.stdout.write(prefix(chunk)));
  child.stderr.on("data", (chunk) => process.stderr.write(prefix(chunk)));
  child.on("exit", (code) => {
    console.log(`[${label}] terminó con código ${code}`);
    process.exitCode = code ?? 1;
  });
  return child;
}

const api = run("api", [tsxCli, "watch", "server/api.ts"]);
const web = run("web", [viteBin]);

const stop = () => {
  api.kill();
  web.kill();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
