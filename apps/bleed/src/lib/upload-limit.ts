export const MAX_UPLOAD_BYTES = 1024 * 1024;

export function isFileWithinSizeLimit(file: { size: number }): boolean {
  return file.size <= MAX_UPLOAD_BYTES;
}
