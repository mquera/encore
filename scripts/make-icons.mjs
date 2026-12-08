// Generates the PNG app icons (iOS needs PNG for the home screen) without any
// image library: draws the same design as public/icons/icon.svg pixel by pixel.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function render(size, rounded) {
  const ss = 4; // supersampling
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const a = [0xff, 0x2e, 0x63];
  const b = [0x72, 0x09, 0xb7];
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, bl = 0, al = 0;
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / size) * 512;
          const v = ((y + (sy + 0.5) / ss) / size) * 512;
          // rounded square mask
          const rad = rounded ? 112 : 0;
          const qx = Math.max(Math.abs(u - 256) - (256 - rad), 0);
          const qy = Math.max(Math.abs(v - 256) - (256 - rad), 0);
          if (Math.hypot(qx, qy) > rad) continue;
          const t = (u + v) / 1024;
          let c = a.map((ai, i) => ai + (b[i] - ai) * t);
          const d = Math.hypot(u - 256, v - 256);
          if (Math.abs(d - 120) <= 18 || d <= 48) c = [255, 255, 255];
          r += c[0]; g += c[1]; bl += c[2]; al += 255;
        }
      const n = ss * ss;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const cov = al / 255;
      raw[o] = cov ? r / cov : 0;
      raw[o + 1] = cov ? g / cov : 0;
      raw[o + 2] = cov ? bl / cov : 0;
      raw[o + 3] = al / n;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// iOS applies its own rounded mask, so the touch icon is a full square.
writeFileSync("public/icons/apple-touch-icon.png", render(180, false));
writeFileSync("public/icons/icon-192.png", render(192, true));
writeFileSync("public/icons/icon-512.png", render(512, false));
console.log("icons written");
