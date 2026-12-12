export type MediaFormat = "png" | "jpeg" | "webp" | "mp4" | "mov" | "mp3" | "wav" | "unknown";

export interface ContainerChunk {
  id: string;
  byteLength: number;
  removable: boolean;
}

export interface ContainerInspectionReport {
  format: MediaFormat;
  mime: string;
  byteLength: number;
  dimensions: { width: number; height: number } | null;
  hasC2pa: boolean;
  hasExif: boolean;
  hasXmp: boolean;
  hasIptcAiTag: boolean;
  hasAnyProvenanceHeader: boolean;
  detectedVendors: string[];
  chunks: ContainerChunk[];
  canStripLosslessly: boolean;
  socialAutoLabelLikely: boolean;
  invisibleWatermarkNote: string;
}

export interface StripMetadataResult {
  format: "png" | "jpeg" | "webp";
  mime: string;
  bytes: Uint8Array;
  removedChunks: string[];
  bytesRemoved: number;
}

export interface AlphaInvertRect {
  x: number;
  y: number;
  width: number;
  height: number;
  overlayRgb?: [number, number, number];
  maxAlpha?: number;
}

export interface AlphaInvertResult {
  rgba: Uint8Array;
  width: number;
  height: number;
  modifiedPixels: number;
}

export function inspectContainer(input: Uint8Array | ArrayBuffer): ContainerInspectionReport;
export function stripContainerMetadata(input: Uint8Array | ArrayBuffer): StripMetadataResult;
export function invertAlphaBlendRgba(
  rgba: Uint8Array,
  width: number,
  height: number,
  alphaMap: Float32Array | Uint8Array | number[],
  rect: AlphaInvertRect,
): AlphaInvertResult;
