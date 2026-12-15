import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_UPLOAD_BYTES, isFileWithinSizeLimit } from "./upload-limit.ts";

test("accepts files of 1 MB or less and rejects larger files", () => {
  assert.equal(isFileWithinSizeLimit({ size: 1 }), true);
  assert.equal(isFileWithinSizeLimit({ size: MAX_UPLOAD_BYTES }), true);
  assert.equal(isFileWithinSizeLimit({ size: MAX_UPLOAD_BYTES + 1 }), false);
});
