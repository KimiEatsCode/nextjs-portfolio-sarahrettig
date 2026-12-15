export type LengthUnit = "in" | "mm";

export const MM_PER_INCH = 25.4;

export function inchesToUnit(inches: number, unit: LengthUnit): number {
  return unit === "mm" ? inches * MM_PER_INCH : inches;
}

export function unitToInches(value: number, unit: LengthUnit): number {
  return unit === "mm" ? value / MM_PER_INCH : value;
}

export function roundDisplay(value: number, unit: LengthUnit): string {
  if (!Number.isFinite(value)) {
    return "—";
  }
  const digits = unit === "mm" ? 2 : 3;
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return String(rounded);
}

export function formatSize(
  widthIn: number,
  heightIn: number,
  unit: LengthUnit,
): string {
  const w = roundDisplay(inchesToUnit(widthIn, unit), unit);
  const h = roundDisplay(inchesToUnit(heightIn, unit), unit);
  return `${w} × ${h} ${unit}`;
}

export function formatDpi(dpi: number): string {
  if (!Number.isFinite(dpi) || dpi <= 0) {
    return "—";
  }
  return String(Math.round(dpi));
}
