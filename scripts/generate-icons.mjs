import sharp from "sharp";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const icon = readFileSync(path.join(root, "public", "icon.svg"));
const maskable = readFileSync(path.join(root, "public", "maskable.svg"));

const jobs = [
  { input: icon, size: 192, out: "pwa-192x192.png" },
  { input: icon, size: 512, out: "pwa-512x512.png" },
  { input: icon, size: 180, out: "apple-touch-icon.png" },
  { input: maskable, size: 512, out: "maskable-512x512.png" },
  { input: icon, size: 32, out: "favicon-32x32.png" },
];

for (const job of jobs) {
  await sharp(job.input, { density: 384 })
    .resize(job.size, job.size)
    .png()
    .toFile(path.join(root, "public", job.out));
  console.log(`olusturuldu: public/${job.out}`);
}
