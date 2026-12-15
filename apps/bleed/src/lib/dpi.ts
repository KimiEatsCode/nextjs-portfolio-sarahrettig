export type DpiBand = "pass" | "warn" | "fail";
export type DpiOffsetTone = "neutral" | "orange" | "red";
export type ImageFit = "cover" | "stretch";

export const DPI_PASS = 300;
export const DPI_WARN = 150;
export const DPI_OFFSET_ORANGE = 50;
export const DPI_OFFSET_RED = 100;

export function dpiOffsetTone(dpi: number): DpiOffsetTone {
  if (!Number.isFinite(dpi) || dpi <= 0) {
    return "red";
  }
  const offset = Math.abs(dpi - DPI_PASS);
  if (offset >= DPI_OFFSET_RED) {
    return "red";
  }
  if (offset >= DPI_OFFSET_ORANGE) {
    return "orange";
  }
  return "neutral";
}

export function dpiBand(dpi: number): DpiBand {
  if (!Number.isFinite(dpi) || dpi <= 0) {
    return "fail";
  }
  if (dpi >= DPI_PASS) {
    return "pass";
  }
  if (dpi >= DPI_WARN) {
    return "warn";
  }
  return "fail";
}

export function isPrintReady(trimDpi: number): boolean {
  return dpiBand(trimDpi) === "pass";
}

export function stretchDpi(
  pixelW: number,
  pixelH: number,
  widthIn: number,
  heightIn: number,
): { dpiX: number; dpiY: number; dpi: number } {
  const dpiX = widthIn > 0 ? pixelW / widthIn : 0;
  const dpiY = heightIn > 0 ? pixelH / heightIn : 0;
  return { dpiX, dpiY, dpi: Math.min(dpiX, dpiY) };
}

/**
 * Uniform scale that fills the print rectangle. Cropped pixels do not print.
 * Effective DPI is the scale of the visible area.
 */
export function coverDpi(
  pixelW: number,
  pixelH: number,
  widthIn: number,
  heightIn: number,
): number {
  if (widthIn <= 0 || heightIn <= 0 || pixelW <= 0 || pixelH <= 0) {
    return 0;
  }
  return Math.min(pixelW / widthIn, pixelH / heightIn);
}

export function effectiveDpi(
  pixelW: number,
  pixelH: number,
  widthIn: number,
  heightIn: number,
  fit: ImageFit,
): { dpiX: number; dpiY: number; dpi: number } {
  if (fit === "stretch") {
    return stretchDpi(pixelW, pixelH, widthIn, heightIn);
  }
  const dpi = coverDpi(pixelW, pixelH, widthIn, heightIn);
  return { dpiX: dpi, dpiY: dpi, dpi };
}

export function bleedSizeIn(
  trimWidthIn: number,
  trimHeightIn: number,
  bleedIn: number,
): { widthIn: number; heightIn: number } {
  const b = Math.max(0, bleedIn);
  return {
    widthIn: trimWidthIn + 2 * b,
    heightIn: trimHeightIn + 2 * b,
  };
}

export type ResolutionReport = {
  pixelW: number;
  pixelH: number;
  trimWidthIn: number;
  trimHeightIn: number;
  bleedIn: number;
  bleedWidthIn: number;
  bleedHeightIn: number;
  trimDpiX: number;
  trimDpiY: number;
  trimDpi: number;
  bleedDpiX: number;
  bleedDpiY: number;
  bleedDpi: number;
  trimBand: DpiBand;
  bleedBand: DpiBand;
  printReady: boolean;
  outputWidthPx: number;
  outputHeightPx: number;
  outputDpi: number;
};

export function outputPixelSize(
  trimWidthIn: number,
  trimHeightIn: number,
  bleedIn: number,
  dpi: number,
): {
  outW: number;
  outH: number;
  bleedPxX: number;
  bleedPxY: number;
  trimPxW: number;
  trimPxH: number;
} {
  const safeDpi = Number.isFinite(dpi) && dpi > 0 ? dpi : 72;
  const trimPxW = Math.max(1, Math.round(trimWidthIn * safeDpi));
  const trimPxH = Math.max(1, Math.round(trimHeightIn * safeDpi));
  const bleedPxX = Math.max(0, Math.round(Math.max(0, bleedIn) * safeDpi));
  const bleedPxY = Math.max(0, Math.round(Math.max(0, bleedIn) * safeDpi));
  return {
    outW: trimPxW + 2 * bleedPxX,
    outH: trimPxH + 2 * bleedPxY,
    bleedPxX,
    bleedPxY,
    trimPxW,
    trimPxH,
  };
}

export function buildReport(
  pixelW: number,
  pixelH: number,
  trimWidthIn: number,
  trimHeightIn: number,
  bleedIn: number,
  fit: ImageFit,
): ResolutionReport {
  const bleed = bleedSizeIn(trimWidthIn, trimHeightIn, bleedIn);
  const trim = effectiveDpi(pixelW, pixelH, trimWidthIn, trimHeightIn, fit);
  const bleedDpi = effectiveDpi(
    pixelW,
    pixelH,
    bleed.widthIn,
    bleed.heightIn,
    fit,
  );
  const outputDpi = trim.dpi > 0 ? trim.dpi : 72;
  const pixels = outputPixelSize(
    trimWidthIn,
    trimHeightIn,
    bleedIn,
    outputDpi,
  );

  return {
    pixelW,
    pixelH,
    trimWidthIn,
    trimHeightIn,
    bleedIn,
    bleedWidthIn: bleed.widthIn,
    bleedHeightIn: bleed.heightIn,
    trimDpiX: trim.dpiX,
    trimDpiY: trim.dpiY,
    trimDpi: trim.dpi,
    bleedDpiX: bleedDpi.dpiX,
    bleedDpiY: bleedDpi.dpiY,
    bleedDpi: bleedDpi.dpi,
    trimBand: dpiBand(trim.dpi),
    bleedBand: dpiBand(bleedDpi.dpi),
    printReady: isPrintReady(trim.dpi),
    outputWidthPx: pixels.outW,
    outputHeightPx: pixels.outH,
    outputDpi,
  };
}

export function bandLabel(band: DpiBand): string {
  if (band === "pass") {
    return "Pass";
  }
  if (band === "warn") {
    return "Warning";
  }
  return "Fail";
}

export function bandDetail(band: DpiBand): string {
  if (band === "pass") {
    return "The resolution is sufficient for print (300 DPI or more).";
  }
  if (band === "warn") {
    return "The resolution is low (150 to 299 DPI). The print can show blur or jagged edges.";
  }
  return "The resolution is too low for print (less than 150 DPI).";
}
