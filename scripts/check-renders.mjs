import { readFile } from "node:fs/promises";
import sharp from "sharp";

const { products } = JSON.parse(await readFile(new URL("../src/data/collection.json", import.meta.url), "utf8"));

for (const { slug } of products) {
  const path = `/renders/can-${slug}.png`;
  try {
    const file = await readFile(new URL(`../public${path}`, import.meta.url));
    const { format, width, height, hasAlpha } = await sharp(file).metadata();
    if (format !== "png" || width !== 1000 || height !== 1400 || !hasAlpha) {
      throw new Error("expected a 1000 × 1400 PNG with an alpha channel");
    }
  } catch (error) {
    console.error(`[LUMARA] ${path}: ${error.code === "ENOENT" ? "missing from public/renders" : error.message}`);
    process.exitCode = 1;
  }
}

if (!process.exitCode) console.log(`[LUMARA] All ${products.length} can renders passed.`);
