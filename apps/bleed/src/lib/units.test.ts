import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatSize,
  inchesToUnit,
  MM_PER_INCH,
  unitToInches,
} from "./units.ts";

test("converts inches and millimeters", () => {
  assert.equal(inchesToUnit(1, "mm"), MM_PER_INCH);
  assert.equal(unitToInches(25.4, "mm"), 1);
  assert.equal(unitToInches(2, "in"), 2);
});

test("0.125 in is 3.175 mm", () => {
  assert.equal(inchesToUnit(0.125, "mm"), 3.175);
  assert.equal(unitToInches(3.175, "mm"), 0.125);
});

test("formats print size", () => {
  assert.equal(formatSize(8.5, 11, "in"), "8.5 × 11 in");
  assert.equal(formatSize(1, 1, "mm"), "25.4 × 25.4 mm");
});
