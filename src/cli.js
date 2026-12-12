#!/usr/bin/env node
import { readFile, writeFile, realpath } from "node:fs/promises";
import path from "node:path";
import { inspectContainer, stripContainerMetadata } from "./index.js";

const HELP = `ai-watermark-inspector v0.1.0
Zero-dependency C2PA, EXIF, XMP & IPTC AI provenance inspector and lossless metadata stripper.

Usage:
  ai-watermark-inspector inspect <file> [--json]
  ai-watermark-inspector strip <input> --out <output> [--json]
  ai-watermark-inspector --help

Exit codes:
  0  Success
  1  Unsupported format or processing error
  2  Invalid CLI arguments or file I/O failure
`;

function printUsage(code = 0) {
  (code === 0 ? process.stdout : process.stderr).write(HELP);
  process.exit(code);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printUsage(0);
  }

  const cmd = args[0];
  const jsonFlag = args.includes("--json");
  const positional = args.slice(1).filter((a, i, arr) => {
    if (a === "--json" || a === "--out") return false;
    if (i > 0 && arr[i - 1] === "--out") return false;
    return !a.startsWith("-");
  });

  if (cmd === "inspect") {
    const target = positional[0];
    if (!target) {
      process.stderr.write("Error: Missing <file> path for inspect.\n");
      printUsage(2);
    }
    let buf;
    try {
      buf = await readFile(target);
    } catch (err) {
      process.stderr.write(`Error reading "${target}": ${err.message}\n`);
      process.exit(2);
    }
    const report = inspectContainer(buf);
    if (jsonFlag) {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      const dims = report.dimensions ? `${report.dimensions.width}x${report.dimensions.height}` : "n/a";
      process.stdout.write(
        [
          `File:               ${target}`,
          `Format:             ${report.format.toUpperCase()} (${report.mime}, ${report.byteLength} bytes, dims: ${dims})`,
          `C2PA Manifest:      ${report.hasC2pa ? "PRESENT" : "Not found"}`,
          `EXIF / XMP:         EXIF=${report.hasExif ? "yes" : "no"}, XMP=${report.hasXmp ? "yes" : "no"}`,
          `IPTC AI Source Tag: ${report.hasIptcAiTag ? "PRESENT" : "Not found"}`,
          `Detected Vendors:   ${report.detectedVendors.length ? report.detectedVendors.join("; ") : "None in container headers"}`,
          `Chunks (${String(report.chunks.length).padStart(2, " ")}):        ${report.chunks.map((c) => (c.removable ? `[${c.id}]` : c.id)).join(" ") || "none"}`,
          `Note:               ${report.invisibleWatermarkNote}`,
        ].join("\n") + "\n",
      );
    }
    return;
  }

  if (cmd === "strip") {
    const inputPath = positional[0];
    const outIdx = args.indexOf("--out");
    const outPath = outIdx !== -1 ? args[outIdx + 1] : null;

    if (!inputPath || !outPath || outPath.startsWith("-")) {
      process.stderr.write("Error: strip requires <input> and --out <output>.\n");
      printUsage(2);
    }

    const absIn = path.resolve(inputPath);
    const absOut = path.resolve(outPath);
    if (absIn === absOut) {
      process.stderr.write("Error: --out path must differ from input path to preserve the original file.\n");
      process.exit(2);
    }

    let buf;
    try {
      const realIn = await realpath(absIn);
      if (realIn === absOut) {
        process.stderr.write("Error: --out resolves to the input file.\n");
        process.exit(2);
      }
      buf = await readFile(realIn);
    } catch (err) {
      process.stderr.write(`Error reading "${inputPath}": ${err.message}\n`);
      process.exit(2);
    }

    let stripped;
    try {
      stripped = stripContainerMetadata(buf);
    } catch (err) {
      process.stderr.write(`Error: ${err.message}\n`);
      process.exit(1);
    }

    try {
      await writeFile(absOut, stripped.bytes);
    } catch (err) {
      process.stderr.write(`Error writing "${outPath}": ${err.message}\n`);
      process.exit(2);
    }

    const summary = {
      input: inputPath,
      output: outPath,
      format: stripped.format,
      removedChunks: stripped.removedChunks,
      bytesBefore: buf.length,
      bytesAfter: stripped.bytes.length,
      bytesRemoved: stripped.bytesRemoved,
    };
    if (jsonFlag) {
      process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    } else {
      process.stdout.write(
        `Stripped ${stripped.removedChunks.length} metadata chunk(s) (${stripped.removedChunks.join(", ") || "none"}) -> ${outPath} (-${stripped.bytesRemoved} bytes).\n`,
      );
    }
    return;
  }

  process.stderr.write(`Error: Unknown command "${cmd}".\n`);
  printUsage(2);
}

main();
