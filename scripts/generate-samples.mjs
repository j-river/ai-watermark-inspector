import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const root = fileURLToPath(new URL("../", import.meta.url));
const samplesDir = path.join(root, "samples");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

export function buildSampleC2paPng() {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(4, 0);
  ihdr.writeUInt32BE(4, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 2; // RGB

  const cabxPayload = Buffer.from(
    "jumbjumdc2pa\0urn:uuid:d8fec3d6-1b0e-483c-9297-5828877ec481 Made with Google AI / Imagen / trainedAlgorithmicMedia",
    "utf8",
  );
  const itxtPayload = Buffer.from(
    "XML:com.adobe.xmp\0\0\0\0\0<x:xmpmeta xmlns:x=\"adobe:ns:meta/\"><rdf:Description DigitalSourceType=\"http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia\" Software=\"Google Generative AI\"/></x:xmpmeta>",
    "utf8",
  );

  // 4x4 RGB scanlines (each row starts with filter byte 0)
  const rawRows = Buffer.alloc(4 * (1 + 4 * 3), 0);
  for (let y = 0; y < 4; y += 1) {
    const rowStart = y * 13;
    rawRows[rowStart] = 0;
    for (let x = 0; x < 4; x += 1) {
      rawRows[rowStart + 1 + x * 3] = 32 + x * 40;
      rawRows[rowStart + 2 + x * 3] = 96 + y * 30;
      rawRows[rowStart + 3 + x * 3] = 180;
    }
  }
  const idat = zlib.deflateSync(rawRows);

  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("caBX", cabxPayload),
    pngChunk("iTXt", itxtPayload),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function buildSampleCleanPng() {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0);
  ihdr.writeUInt32BE(2, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const rawRows = Buffer.from([0, 200, 210, 220, 180, 190, 200, 0, 150, 160, 170, 120, 130, 140]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(rawRows)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

async function main() {
  await mkdir(samplesDir, { recursive: true });
  await writeFile(path.join(samplesDir, "c2pa-demo.png"), buildSampleC2paPng());
  await writeFile(path.join(samplesDir, "clean-demo.png"), buildSampleCleanPng());
  process.stdout.write("Generated samples/c2pa-demo.png and samples/clean-demo.png\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
