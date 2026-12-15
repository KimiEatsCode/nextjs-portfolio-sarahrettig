import { outputPixelSize, type ImageFit } from "./dpi";
import { MAX_UPLOAD_BYTES, isFileWithinSizeLimit } from "./upload-limit";

export { MAX_UPLOAD_BYTES, isFileWithinSizeLimit };

export type ExtendMode = "mirror" | "clamp";

export type BleedRenderOptions = {
  trimWidthIn: number;
  trimHeightIn: number;
  bleedIn: number;
  fit: ImageFit;
  extend: ExtendMode;
  /** Cap the long side in pixels. Used for on-screen preview. */
  maxSide?: number;
};

const MAX_OUTPUT_SIDE = 16000;

export type BleedRenderResult = {
  canvas: HTMLCanvasElement;
  outW: number;
  outH: number;
  trimPxW: number;
  trimPxH: number;
  bleedPxX: number;
  bleedPxY: number;
  dpi: number;
};

function sourceSize(source: CanvasImageSource): { w: number; h: number } {
  if (source instanceof HTMLImageElement) {
    return { w: source.naturalWidth, h: source.naturalHeight };
  }
  if (typeof ImageBitmap !== "undefined" && source instanceof ImageBitmap) {
    return { w: source.width, h: source.height };
  }
  if (source instanceof HTMLCanvasElement) {
    return { w: source.width, h: source.height };
  }
  const anySource = source as { width: number; height: number };
  return { w: anySource.width, h: anySource.height };
}

function drawFitted(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fit: ImageFit,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  if (fit === "stretch") {
    ctx.drawImage(source, dx, dy, dw, dh);
  } else {
    const scale = Math.max(dw / srcW, dh / srcH);
    const w = srcW * scale;
    const h = srcH * scale;
    const x = dx + (dw - w) / 2;
    const y = dy + (dh - h) / 2;
    ctx.drawImage(source, x, y, w, h);
  }
  ctx.restore();
}

function drawMirrorTiles(
  ctx: CanvasRenderingContext2D,
  trimCanvas: HTMLCanvasElement,
  originX: number,
  originY: number,
  bleedPxX: number,
  bleedPxY: number,
): void {
  const tileW = trimCanvas.width;
  const tileH = trimCanvas.height;
  const tilesX = Math.max(1, Math.ceil(bleedPxX / tileW) + 1);
  const tilesY = Math.max(1, Math.ceil(bleedPxY / tileH) + 1);

  for (let gy = -tilesY; gy <= tilesY; gy += 1) {
    for (let gx = -tilesX; gx <= tilesX; gx += 1) {
      const flipX = Math.abs(gx) % 2 === 1;
      const flipY = Math.abs(gy) % 2 === 1;
      const destX = originX + gx * tileW;
      const destY = originY + gy * tileH;
      ctx.save();
      ctx.translate(destX + (flipX ? tileW : 0), destY + (flipY ? tileH : 0));
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(trimCanvas, 0, 0);
      ctx.restore();
    }
  }
}

function drawClampExtend(
  ctx: CanvasRenderingContext2D,
  trimCanvas: HTMLCanvasElement,
  originX: number,
  originY: number,
  bleedPxX: number,
  bleedPxY: number,
): void {
  const tw = trimCanvas.width;
  const th = trimCanvas.height;
  const bX = bleedPxX;
  const bY = bleedPxY;

  ctx.drawImage(trimCanvas, originX, originY);

  if (bY > 0) {
    ctx.drawImage(trimCanvas, 0, 0, tw, 1, originX, originY - bY, tw, bY);
    ctx.drawImage(
      trimCanvas,
      0,
      th - 1,
      tw,
      1,
      originX,
      originY + th,
      tw,
      bY,
    );
  }
  if (bX > 0) {
    ctx.drawImage(trimCanvas, 0, 0, 1, th, originX - bX, originY, bX, th);
    ctx.drawImage(
      trimCanvas,
      tw - 1,
      0,
      1,
      th,
      originX + tw,
      originY,
      bX,
      th,
    );
  }
  if (bX > 0 && bY > 0) {
    ctx.drawImage(trimCanvas, 0, 0, 1, 1, originX - bX, originY - bY, bX, bY);
    ctx.drawImage(
      trimCanvas,
      tw - 1,
      0,
      1,
      1,
      originX + tw,
      originY - bY,
      bX,
      bY,
    );
    ctx.drawImage(
      trimCanvas,
      0,
      th - 1,
      1,
      1,
      originX - bX,
      originY + th,
      bX,
      bY,
    );
    ctx.drawImage(
      trimCanvas,
      tw - 1,
      th - 1,
      1,
      1,
      originX + tw,
      originY + th,
      bX,
      bY,
    );
  }
}

export function renderBleedImage(
  source: CanvasImageSource,
  dpi: number,
  options: BleedRenderOptions,
): BleedRenderResult {
  const { w: srcW, h: srcH } = sourceSize(source);
  let layout = outputPixelSize(
    options.trimWidthIn,
    options.trimHeightIn,
    options.bleedIn,
    dpi,
  );

  const cap = Math.min(options.maxSide ?? MAX_OUTPUT_SIDE, MAX_OUTPUT_SIDE);
  const longSide = Math.max(layout.outW, layout.outH);
  if (longSide > cap) {
    const scale = cap / longSide;
    dpi = dpi * scale;
    layout = outputPixelSize(
      options.trimWidthIn,
      options.trimHeightIn,
      options.bleedIn,
      dpi,
    );
  }

  const trimCanvas = document.createElement("canvas");
  trimCanvas.width = layout.trimPxW;
  trimCanvas.height = layout.trimPxH;
  const trimCtx = trimCanvas.getContext("2d");
  if (!trimCtx) {
    throw new Error("The browser cannot draw the image.");
  }
  trimCtx.imageSmoothingEnabled = true;
  trimCtx.imageSmoothingQuality = "high";
  drawFitted(
    trimCtx,
    source,
    srcW,
    srcH,
    0,
    0,
    layout.trimPxW,
    layout.trimPxH,
    options.fit,
  );

  const canvas = document.createElement("canvas");
  canvas.width = layout.outW;
  canvas.height = layout.outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("The browser cannot draw the image.");
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (layout.bleedPxX === 0 && layout.bleedPxY === 0) {
    ctx.drawImage(trimCanvas, 0, 0);
  } else if (options.extend === "clamp") {
    drawClampExtend(
      ctx,
      trimCanvas,
      layout.bleedPxX,
      layout.bleedPxY,
      layout.bleedPxX,
      layout.bleedPxY,
    );
  } else {
    drawMirrorTiles(
      ctx,
      trimCanvas,
      layout.bleedPxX,
      layout.bleedPxY,
      layout.bleedPxX,
      layout.bleedPxY,
    );
  }

  return {
    canvas,
    outW: layout.outW,
    outH: layout.outH,
    trimPxW: layout.trimPxW,
    trimPxH: layout.trimPxH,
    bleedPxX: layout.bleedPxX,
    bleedPxY: layout.bleedPxY,
    dpi,
  };
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("The browser cannot create the PNG file."));
        return;
      }
      resolve(blob);
    }, "image/png");
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const ACCEPTED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function isAcceptedImage(file: File): boolean {
  if (ACCEPTED_TYPES.has(file.type)) {
    return true;
  }
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".png") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".webp")
  );
}

export async function loadImageBitmap(file: File): Promise<ImageBitmap> {
  if (!isFileWithinSizeLimit(file)) {
    throw new Error(
      "This file is larger than 1 MB. Select an image of 1 MB or less.",
    );
  }
  if (!isAcceptedImage(file)) {
    throw new Error("This file type is not supported. Use PNG, JPEG, or WebP.");
  }
  return createImageBitmap(file, { imageOrientation: "from-image" });
}

export function makeDownloadName(
  originalName: string,
  trimWidthIn: number,
  trimHeightIn: number,
  bleedIn: number,
): string {
  const base = originalName.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-");
  const w = String(trimWidthIn).replace(".", "p");
  const h = String(trimHeightIn).replace(".", "p");
  const b = String(bleedIn).replace(".", "p");
  return `${base || "artwork"}_${w}x${h}_bleed-${b}in.png`;
}
