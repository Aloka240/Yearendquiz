const INVISIBLE_AND_CONTROL_REGEX =
  /[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/**
 * Strips ASCII control characters, zero-width spaces, and Unicode bidi
 * overrides, collapses consecutive whitespace, and trims surrounding spaces.
 */
export function sanitizeUserText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(INVISIBLE_AND_CONTROL_REGEX, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const QUIZ_ID_REGEX = /^[A-Za-z0-9_-]{4,32}$/;
