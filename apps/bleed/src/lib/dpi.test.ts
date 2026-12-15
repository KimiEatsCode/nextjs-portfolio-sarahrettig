import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bandLabel,
  bleedSizeIn,
  buildReport,
  coverDpi,
  dpiBand,
  dpiOffsetTone,
  isPrintReady,
  outputPixelSize,
  stretchDpi,
} from "./dpi.ts";

test("dpi bands: pass at 300, warn at 150–299, fail below 150", () => {
  assert.equal(dpiBand(300), "pass");
  assert.equal(dpiBand(600), "pass");
  assert.equal(dpiBand(299), "warn");
  assert.equal(dpiBand(150), "warn");
  assert.equal(dpiBand(149), "fail");
  assert.equal(dpiBand(0), "fail");
  assert.equal(isPrintReady(300), true);
  assert.equal(isPrintReady(299), false);
  assert.equal(bandLabel("pass"), "Pass");
});

test("DPI offset tone: red at 100 off, orange at 50 off", () => {
  assert.equal(dpiOffsetTone(300), "neutral");
  assert.equal(dpiOffsetTone(251), "neutral");
  assert.equal(dpiOffsetTone(349), "neutral");
  assert.equal(dpiOffsetTone(250), "orange");
  assert.equal(dpiOffsetTone(350), "orange");
  assert.equal(dpiOffsetTone(201), "orange");
  assert.equal(dpiOffsetTone(399), "orange");
  assert.equal(dpiOffsetTone(200), "red");
  assert.equal(dpiOffsetTone(400), "red");
  assert.equal(dpiOffsetTone(100), "red");
  assert.equal(dpiOffsetTone(0), "red");
});

test("4x6 in at 1800×1200 px is 300 DPI", () => {
  const stretch = stretchDpi(1800, 1200, 6, 4);
  assert.equal(stretch.dpiX, 300);
  assert.equal(stretch.dpiY, 300);
  assert.equal(stretch.dpi, 300);
  assert.equal(coverDpi(1800, 1200, 6, 4), 300);
});

test("4x6 in at 900×600 px is 150 DPI (warn, not print-ready)", () => {
  const report = buildReport(900, 600, 6, 4, 0.125, "cover");
  assert.equal(report.trimDpi, 150);
  assert.equal(report.trimBand, "warn");
  assert.equal(report.printReady, false);
});

test("4x6 in at 600×400 px is 100 DPI (fail)", () => {
  const report = buildReport(600, 400, 6, 4, 0.125, "cover");
  assert.equal(report.trimDpi, 100);
  assert.equal(report.trimBand, "fail");
  assert.equal(report.printReady, false);
});

test("bleed size adds bleed on all sides", () => {
  const size = bleedSizeIn(8, 10, 0.125);
  assert.equal(size.widthIn, 8.25);
  assert.equal(size.heightIn, 10.25);
});

test("source pixels over full bleed size reduce DPI", () => {
  const report = buildReport(1800, 1200, 6, 4, 0.125, "cover");
  assert.equal(report.trimDpi, 300);
  assert.ok(report.bleedDpi < 300);
  assert.ok(report.bleedDpi > 280);
  assert.equal(report.bleedWidthIn, 6.25);
  assert.equal(report.bleedHeightIn, 4.25);
});

test("output pixels include bleed at the trim DPI", () => {
  const pixels = outputPixelSize(6, 4, 0.125, 300);
  assert.equal(pixels.trimPxW, 1800);
  assert.equal(pixels.trimPxH, 1200);
  assert.equal(pixels.bleedPxX, 38);
  assert.equal(pixels.outW, 1800 + 76);
  assert.equal(pixels.outH, 1200 + 76);
});
