import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  inspectContainer,
  invertAlphaBlendRgba,
  stripContainerMetadata,
} from "../src/index.js";
import { buildSampleC2paPng, buildSampleCleanPng } from "../scripts/generate-samples.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

function buildMockJpegWithC2paAndIptc() {
  const soi = Buffer.from([0xff, 0xd8]);
  const exifBody = Buffer.from("Exif\0\0OpenAI ChatGPT GPT-4o", "utf8");
  const app1 = Buffer.alloc(4 + exifBody.length);
  app1[0] = 0xff;
  app1[1] = 0xe1;
  app1.writeUInt16BE(2 + exifBody.length, 2);
  exifBody.copy(app1, 4);

  const c2paBody = Buffer.from("JP\0\0jumbc2paurn:uuid:d8fec3d6", "utf8");
  const app11 = Buffer.alloc(4 + c2paBody.length);
  app11[0] = 0xff;
  app11[1] = 0xeb;
  app11.writeUInt16BE(2 + c2paBody.length, 2);
  c2paBody.copy(app11, 4);

  const iptcBody = Buffer.from("Photoshop 3.0\x008BIMtrainedAlgorithmicMedia", "utf8");
  const app13 = Buffer.alloc(4 + iptcBody.length);
  app13[0] = 0xff;
  app13[1] = 0xed;
  app13.writeUInt16BE(2 + iptcBody.length, 2);
  iptcBody.copy(app13, 4);

  // SOF0 16x12
  const sof0 = Buffer.from([0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x0c, 0x00, 0x10, 0x01, 0x01, 0x11, 0x00]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xaa, 0xbb, 0xff, 0xd9]);
  return Buffer.concat([soi, app1, app11, app13, sof0, sos]);
}

function buildMockWebpWithExifAndXmp() {
  const vp8xPayload = Buffer.alloc(10, 0);
  vp8xPayload[0] = 0x08 | 0x04; // EXIF + XMP flags set
  // width = 100 (stored as 99), height = 80 (stored as 79)
  vp8xPayload[4] = 99;
  vp8xPayload[7] = 79;

  const vp8Payload = Buffer.from([0x10, 0x20, 0x30, 0x40]);
  const exifPayload = Buffer.from("Exif\0\0Adobe Firefly", "utf8");
  const xmpPayload = Buffer.from("<x:xmpmeta>trainedAlgorithmicMedia</x:xmpmeta>", "utf8");

  function riffChunk(fourCC, data) {
    const pad = data.length & 1 ? Buffer.from([0]) : Buffer.alloc(0);
    const hdr = Buffer.alloc(8);
    hdr.write(fourCC, 0, 4, "ascii");
    hdr.writeUInt32LE(data.length, 4);
    return Buffer.concat([hdr, data, pad]);
  }

  const body = Buffer.concat([
    riffChunk("VP8X", vp8xPayload),
    riffChunk("VP8 ", vp8Payload),
    riffChunk("EXIF", exifPayload),
    riffChunk("XMP ", xmpPayload),
  ]);

  const header = Buffer.alloc(12);
  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, 4, "ascii");
  return Buffer.concat([header, body]);
}

function buildMockMp4WithC2paUuid() {
  const ftyp = Buffer.from([
    0x00, 0x00, 0x00, 0x14,
    0x66, 0x74, 0x79, 0x70, // ftyp
    0x69, 0x73, 0x6f, 0x6d, // isom
    0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d,
  ]);
  const c2paUuid = Buffer.from("d8fec3d61b0e483c92975828877ec481", "hex");
  const payload = Buffer.from("jumbc2pa Google Veo video manifest", "utf8");
  const uuidBox = Buffer.alloc(8 + 16 + payload.length);
  uuidBox.writeUInt32BE(uuidBox.length, 0);
  uuidBox.write("uuid", 4, 4, "ascii");
  c2paUuid.copy(uuidBox, 8);
  payload.copy(uuidBox, 24);
  return Buffer.concat([ftyp, uuidBox]);
}

test("inspects and losslessly strips PNG C2PA caBX & XMP iTXt chunks", () => {
  const png = buildSampleC2paPng();
  const before = inspectContainer(png);
  assert.equal(before.format, "png");
  assert.deepEqual(before.dimensions, { width: 4, height: 4 });
  assert.equal(before.hasC2pa, true);
  assert.equal(before.hasXmp, true);
  assert.equal(before.hasIptcAiTag, true);
  assert.equal(before.socialAutoLabelLikely, true);
  assert.ok(before.detectedVendors.some((v) => v.includes("Google AI")));

  const stripped = stripContainerMetadata(png);
  assert.deepEqual(stripped.removedChunks, ["caBX", "iTXt"]);
  assert.ok(stripped.bytesRemoved > 0);

  const after = inspectContainer(stripped.bytes);
  assert.equal(after.hasC2pa, false);
  assert.equal(after.hasXmp, false);
  assert.equal(after.hasIptcAiTag, false);
  assert.equal(after.detectedVendors.length, 0);
  assert.deepEqual(after.dimensions, { width: 4, height: 4 });
});

test("inspects and losslessly strips JPEG APP1/APP11/APP13 provenance segments", () => {
  const jpeg = buildMockJpegWithC2paAndIptc();
  const before = inspectContainer(jpeg);
  assert.equal(before.format, "jpeg");
  assert.deepEqual(before.dimensions, { width: 16, height: 12 });
  assert.equal(before.hasC2pa, true);
  assert.equal(before.hasExif, true);
  assert.equal(before.hasIptcAiTag, true);
  assert.ok(before.detectedVendors.some((v) => v.includes("OpenAI")));

  const stripped = stripContainerMetadata(jpeg);
  assert.deepEqual(stripped.removedChunks, ["APP1", "APP11", "APP13"]);

  const after = inspectContainer(stripped.bytes);
  assert.equal(after.hasC2pa, false);
  assert.equal(after.hasExif, false);
  assert.equal(after.hasIptcAiTag, false);
  assert.deepEqual(after.dimensions, { width: 16, height: 12 });
});

test("inspects and losslessly strips WebP EXIF/XMP chunks and updates RIFF size + VP8X flags", () => {
  const webp = buildMockWebpWithExifAndXmp();
  const before = inspectContainer(webp);
  assert.equal(before.format, "webp");
  assert.deepEqual(before.dimensions, { width: 100, height: 80 });
  assert.equal(before.hasExif, true);
  assert.equal(before.hasXmp, true);
  assert.equal(before.hasIptcAiTag, true);

  const stripped = stripContainerMetadata(webp);
  assert.deepEqual(stripped.removedChunks, ["EXIF", "XMP"]);
  assert.equal(stripped.bytes.length, 8 + new DataView(stripped.bytes.buffer, stripped.bytes.byteOffset, stripped.bytes.byteLength).getUint32(4, true));
  // VP8X feature byte should have EXIF & XMP bits cleared
  assert.equal(stripped.bytes[20] & (0x08 | 0x04), 0);

  const after = inspectContainer(stripped.bytes);
  assert.equal(after.hasExif, false);
  assert.equal(after.hasXmp, false);
  assert.deepEqual(after.dimensions, { width: 100, height: 80 });
});

test("detects MP4 C2PA JUMBF uuid box and Google Veo vendor claim", () => {
  const mp4 = buildMockMp4WithC2paUuid();
  const report = inspectContainer(mp4);
  assert.equal(report.format, "mp4");
  assert.equal(report.hasC2pa, true);
  assert.ok(report.detectedVendors.some((v) => v.includes("Google AI")));
  assert.equal(report.canStripLosslessly, false);
});

test("deterministically inverts semi-transparent white alpha overlay on RGBA pixels", () => {
  const width = 4;
  const height = 4;
  const original = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    original[i * 4] = 40 + i * 5;
    original[i * 4 + 1] = 80 + i * 4;
    original[i * 4 + 2] = 120 + i * 3;
    original[i * 4 + 3] = 255;
  }

  const alphaMap = new Float32Array([0, 0.25, 0.5, 0.4]);
  const blended = original.slice();
  // Apply forward blend on 2x2 bottom-right patch (x=2, y=2)
  for (let dy = 0; dy < 2; dy += 1) {
    for (let dx = 0; dx < 2; dx += 1) {
      const a = alphaMap[dy * 2 + dx];
      const idx = ((2 + dy) * width + (2 + dx)) * 4;
      blended[idx] = Math.round(a * 255 + (1 - a) * original[idx]);
      blended[idx + 1] = Math.round(a * 255 + (1 - a) * original[idx + 1]);
      blended[idx + 2] = Math.round(a * 255 + (1 - a) * original[idx + 2]);
    }
  }

  const restored = invertAlphaBlendRgba(blended, width, height, alphaMap, {
    x: 2,
    y: 2,
    width: 2,
    height: 2,
  });

  assert.equal(restored.modifiedPixels, 3);
  for (let i = 0; i < original.length; i += 1) {
    assert.ok(Math.abs(restored.rgba[i] - original[i]) <= 1, `channel byte ${i} within 1 LSB rounding`);
  }
});

test("CLI inspect and strip commands work end-to-end and block in-place overwrite", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "awi-test-"));
  try {
    const sampleIn = path.join(root, "samples", "c2pa-demo.png");
    const sampleOut = path.join(tmp, "cleaned.png");

    const inspectJson = JSON.parse(
      execFileSync(process.execPath, [path.join(root, "src", "cli.js"), "inspect", sampleIn, "--json"], {
        encoding: "utf8",
      }),
    );
    assert.equal(inspectJson.hasC2pa, true);

    // Refuses overwriting input file
    assert.throws(() => {
      execFileSync(process.execPath, [path.join(root, "src", "cli.js"), "strip", sampleIn, "--out", sampleIn], {
        stdio: "pipe",
      });
    });

    execFileSync(process.execPath, [path.join(root, "src", "cli.js"), "strip", sampleIn, "--out", sampleOut], {
      encoding: "utf8",
    });

    const outBytes = await readFile(sampleOut);
    const afterReport = inspectContainer(outBytes);
    assert.equal(afterReport.hasC2pa, false);
    assert.equal(afterReport.hasAnyProvenanceHeader, false);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("clean sample PNG reports zero AI provenance headers", () => {
  const clean = buildSampleCleanPng();
  const report = inspectContainer(clean);
  assert.equal(report.hasAnyProvenanceHeader, false);
});
