import { mkdir, copyFile, rm } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const outDir = join(root, "dist");
const files = [
  "index.html",
  "style.css",
  "storage.js",
  "app.js",
  "manifest.json",
  "service-worker.js"
];

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

await Promise.all(
  files.map((file) => copyFile(join(root, file), join(outDir, file)))
);
