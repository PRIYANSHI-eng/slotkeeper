/**
 * MongoDB reports a broken unique index with error code 11000.
 * "keyPattern" tells us which field caused it.
 */
export function isDuplicateKeyError(error: unknown, field: string): boolean {
  if (typeof error !== 'object' || error === null) return false;

  const { code, keyPattern } = error as { code?: number; keyPattern?: Record<string, unknown> };
  return code === 11000 && keyPattern !== undefined && field in keyPattern;
}
