// Rebuild the derived icons and wordmarks after replacing public/brand/logo.png.
// The crop coordinates correspond to the current ChamNongDai artwork.
import sharp from "sharp";
import * as fs from "node:fs/promises";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

async function main() {
  const source = "public/brand/logo.png";
  const crop = { left: 70, top: 120, width: 2032, height: 488 };
  await sharp(source).extract(crop).png().toFile("public/brand/logo-display.png");

  const { data, info } = await sharp(source).extract(crop).ensureAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  for (let y = 0; y < info.height; y++) {
    for (let x = 520; x < info.width; x++) {
      const i = (y * info.width + x) * 4;
      data[i] = 245;
      data[i + 1] = 247;
      data[i + 2] = 255;
    }
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toFile("public/brand/logo-display-dark.png");

  const icon = await sharp(source)
    .extract({ left: 72, top: 120, width: 502, height: 488 })
    .resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await fs.writeFile("public/brand/logo-icon.png", icon);
  await sharp(icon).resize(32, 32).png().toFile("app/icon.png");
  await sharp(icon).resize(180, 180).png().toFile("app/apple-icon.png");
  const favicon = await sharp(icon).resize(32, 32).png().toBuffer();
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header[6] = 32;
  header[7] = 32;
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(favicon.length, 14);
  header.writeUInt32LE(22, 18);
  await fs.writeFile("app/favicon.ico", Buffer.concat([header, favicon]));

  const socialLogo = await sharp("public/brand/logo-display.png").resize({ width: 1000 }).toBuffer();
  await sharp({ create: { width: 1200, height: 630, channels: 4, background: "#ffffff" } })
    .composite([{ input: socialLogo, gravity: "centre" }])
    .png()
    .toFile("app/opengraph-image.png");

  const reportLogo = await sharp("public/brand/logo-display.png").resize({ width: 600 }).png().toBuffer();
  await fs.writeFile("../backend/src/main/resources/brand-logo.png", reportLogo);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
