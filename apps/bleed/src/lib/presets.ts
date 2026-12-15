export type TrimPreset = {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
};

export const TRIM_PRESETS: TrimPreset[] = [
  { id: "4x6", label: "4 × 6 in", widthIn: 4, heightIn: 6 },
  { id: "5x7", label: "5 × 7 in", widthIn: 5, heightIn: 7 },
  { id: "8x10", label: "8 × 10 in", widthIn: 8, heightIn: 10 },
  { id: "letter", label: "Letter 8.5 × 11 in", widthIn: 8.5, heightIn: 11 },
  {
    id: "business-card",
    label: "Business card 3.5 × 2 in",
    widthIn: 3.5,
    heightIn: 2,
  },
];

export type BleedPreset = {
  id: string;
  label: string;
  inches: number;
};

export const DEFAULT_BLEED_IN = 0.125;

export const BLEED_PRESETS: BleedPreset[] = [
  { id: "eighth", label: "0.125 in", inches: 0.125 },
  { id: "quarter", label: "0.25 in", inches: 0.25 },
  { id: "3mm", label: "3 mm", inches: 3 / 25.4 },
  { id: "5mm", label: "5 mm", inches: 5 / 25.4 },
];

export function matchTrimPreset(
  widthIn: number,
  heightIn: number,
): string | "custom" {
  const found = TRIM_PRESETS.find(
    (preset) =>
      nearlyEqual(preset.widthIn, widthIn) &&
      nearlyEqual(preset.heightIn, heightIn),
  );
  return found ? found.id : "custom";
}

function nearlyEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.0005;
}
