import { inspectContainer, stripContainerMetadata } from "./src/index.js";

const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const loadC2paSample = document.getElementById("loadC2paSample");
const loadCleanSample = document.getElementById("loadCleanSample");
const downloadCleanBtn = document.getElementById("downloadCleanBtn");
const reportArea = document.getElementById("reportArea");
const fileSummary = document.getElementById("fileSummary");
const statsGrid = document.getElementById("statsGrid");
const chunksList = document.getElementById("chunksList");

let activeBlobUrl = null;

function revokeActiveUrl() {
  if (activeBlobUrl) {
    URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = null;
  }
}

function makeStat(label, value, isWarn) {
  const div = document.createElement("div");
  div.className = "stat";
  const l = document.createElement("div");
  l.className = "stat-label";
  l.textContent = label;
  const v = document.createElement("div");
  v.className = `stat-val ${isWarn ? "warn" : "ok"}`;
  v.textContent = value;
  div.append(l, v);
  return div;
}

function renderBytes(name, bytes) {
  revokeActiveUrl();
  const report = inspectContainer(bytes);
  reportArea.style.display = "block";

  const dims = report.dimensions ? ` · ${report.dimensions.width}×${report.dimensions.height}` : "";
  fileSummary.textContent = `${name} — ${report.format.toUpperCase()} (${report.mime}${dims} · ${(report.byteLength / 1024).toFixed(1)} KB)`;

  statsGrid.replaceChildren(
    makeStat("C2PA Manifest", report.hasC2pa ? "Present" : "Not found", report.hasC2pa),
    makeStat("EXIF / XMP", report.hasExif || report.hasXmp ? "Present" : "Clean", report.hasExif || report.hasXmp),
    makeStat("IPTC AI Source Tag", report.hasIptcAiTag ? "Present" : "Not found", report.hasIptcAiTag),
    makeStat(
      "Header AI Vendor",
      report.detectedVendors.length ? report.detectedVendors.join(", ") : "None in headers",
      report.detectedVendors.length > 0,
    ),
  );

  chunksList.replaceChildren();
  if (report.chunks.length === 0) {
    const span = document.createElement("span");
    span.className = "chunk";
    span.textContent = "No parsed container chunks";
    chunksList.append(span);
  } else {
    for (const c of report.chunks) {
      const span = document.createElement("span");
      span.className = c.removable ? "chunk rem" : "chunk";
      span.textContent = `${c.id} (${c.byteLength}B)`;
      chunksList.append(span);
    }
  }

  if (report.canStripLosslessly && report.hasAnyProvenanceHeader) {
    const stripped = stripContainerMetadata(bytes);
    const blob = new Blob([stripped.bytes], { type: stripped.mime });
    activeBlobUrl = URL.createObjectURL(blob);
    downloadCleanBtn.href = activeBlobUrl;
    const base = name.replace(/\.[^.]+$/, "");
    const ext = stripped.format === "jpeg" ? "jpg" : stripped.format;
    downloadCleanBtn.download = `clean_${base}.${ext}`;
    downloadCleanBtn.textContent = `Download Losslessly Stripped Copy (-${stripped.bytesRemoved} B)`;
    downloadCleanBtn.style.display = "inline-flex";
  } else {
    downloadCleanBtn.style.display = "none";
  }
}

async function handleFile(file) {
  if (!file) return;
  const buf = await file.arrayBuffer();
  renderBytes(file.name, new Uint8Array(buf));
}

async function fetchSample(filename) {
  const resp = await fetch(`./samples/${filename}`);
  if (!resp.ok) return;
  const buf = await resp.arrayBuffer();
  renderBytes(filename, new Uint8Array(buf));
}

dropzone?.addEventListener("click", () => fileInput?.click());
dropzone?.addEventListener("dragover", (e) => e.preventDefault());
dropzone?.addEventListener("drop", (e) => {
  e.preventDefault();
  handleFile(e.dataTransfer?.files?.[0]);
});
fileInput?.addEventListener("change", () => handleFile(fileInput.files?.[0]));
loadC2paSample?.addEventListener("click", () => fetchSample("c2pa-demo.png"));
loadCleanSample?.addEventListener("click", () => fetchSample("clean-demo.png"));
