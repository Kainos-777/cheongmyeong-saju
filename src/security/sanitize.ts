// ASCII control chars (0x00-0x1F, 0x7F) plus Unicode bidirectional marks/overrides/isolates.
const UNSAFE_TEXT_CHARS_RE =
  /[\u0000-\u001F\u007F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

// Invalid XML 1.0 control chars (keeps \t, \n, \r) plus DEL and non-characters U+FFFE/U+FFFF.
const INVALID_XML_CHARS_RE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFE\uFFFF]/g;

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_SHARE_TOKEN_RE = /^[A-Za-z0-9_-]+$/;

const UINT32_RANGE = 0x1_0000_0000; // 2^32
const SAFE_53_RANGE = 0x20_0000_0000_0000; // 2^53

function stripForbiddenKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_PROTO_KEYS.has(key)) continue;
      Object.defineProperty(clean, key, {
        value: stripForbiddenKeys(record[key]),
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
    return clean;
  }
  return value;
}

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Strips ASCII control chars and Unicode bidirectional overrides, trims whitespace,
 * and caps the length to `maxLen` without splitting UTF-16 surrogate pairs.
 */
export function sanitizeUserText(input: string, maxLen = 80): string {
  if (typeof input !== 'string') return '';
  const safeMaxLen = Number.isFinite(maxLen) ? Math.max(0, Math.floor(maxLen)) : 0;
  if (safeMaxLen === 0) return '';

  const cleaned = input.replace(UNSAFE_TEXT_CHARS_RE, '').trim();
  if (cleaned.length <= safeMaxLen) return cleaned;

  let truncated = cleaned.slice(0, safeMaxLen);
  const lastCode = truncated.charCodeAt(truncated.length - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    truncated = truncated.slice(0, -1);
  }
  return truncated.trim();
}

/**
 * Parses JSON safely and recursively strips `__proto__`, `constructor`, and
 * `prototype` own properties to prevent prototype pollution.
 */
export function safeJsonParse<T>(raw: string): T | null {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw, (key, value: unknown) =>
      FORBIDDEN_PROTO_KEYS.has(key) ? undefined : value,
    );
    if (parsed === null) {
      return null;
    }
    return stripForbiddenKeys(parsed) as T;
  } catch {
    return null;
  }
}

/**
 * Generates an unbiased random integer in `[minInclusive, maxInclusive]` via
 * `crypto.getRandomValues` rejection sampling (falling back to `Math.random`
 * only when Web Crypto is unavailable).
 */
export function secureRandomInt(
  minInclusive: number,
  maxInclusive: number,
): number {
  if (
    !Number.isSafeInteger(minInclusive) ||
    !Number.isSafeInteger(maxInclusive) ||
    minInclusive > maxInclusive
  ) {
    throw new RangeError(
      `Invalid range for secureRandomInt: [${minInclusive}, ${maxInclusive}]`,
    );
  }

  if (minInclusive === maxInclusive) {
    return minInclusive === 0 ? 0 : minInclusive;
  }

  const span = maxInclusive - minInclusive;
  if (!Number.isSafeInteger(span)) {
    throw new RangeError(
      `Range span exceeds safe integer precision: [${minInclusive}, ${maxInclusive}]`,
    );
  }
  const range = span + 1;

  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    if (range <= UINT32_RANGE) {
      const limit = Math.floor(UINT32_RANGE / range) * range;
      const buf = new Uint32Array(1);
      while (true) {
        cryptoObj.getRandomValues(buf);
        const sample = buf[0];
        if (sample < limit) {
          const result = minInclusive + (sample % range);
          return result === 0 ? 0 : result;
        }
      }
    }

    const limit = Math.floor(SAFE_53_RANGE / range) * range;
    const buf = new Uint32Array(2);
    while (true) {
      cryptoObj.getRandomValues(buf);
      const sample = (buf[0] & 0x1f_ffff) * UINT32_RANGE + buf[1];
      if (sample < limit) {
        const result = minInclusive + (sample % range);
        return result === 0 ? 0 : result;
      }
    }
  }

  const fallback = minInclusive + Math.floor(Math.random() * range);
  const clamped = fallback > maxInclusive ? maxInclusive : fallback;
  return clamped === 0 ? 0 : clamped;
}

/**
 * Strips invalid XML control characters and escapes XML special entities.
 */
export function escapeXmlText(raw: string): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(INVALID_XML_CHARS_RE, '')
    .replace(/[&<>"']/g, (ch) => XML_ENTITIES[ch] ?? ch);
}

/**
 * Validates that a URL share token is non-empty, within `maxLen`, and contains
 * only URL-safe base64url characters (`[A-Za-z0-9_-]`).
 */
export function isSafeShareToken(token: string, maxLen = 4096): boolean {
  if (typeof token !== 'string') return false;
  if (!Number.isFinite(maxLen) || maxLen <= 0) return false;
  if (token.length === 0 || token.length > maxLen) return false;
  return SAFE_SHARE_TOKEN_RE.test(token);
}

/**
 * Safely reads, parses, and validates a JSON value from `localStorage`.
 */
export function safeStorageGet<T>(
  key: string,
  validator: (v: unknown) => v is T,
): T | null {
  if (typeof key !== 'string' || key.length === 0) return null;
  const storage = getLocalStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const parsed = safeJsonParse<unknown>(raw);
    if (parsed === null) return null;
    return validator(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Safely serializes and writes a value to `localStorage`, swallowing SSR,
 * security, and quota errors.
 */
export function safeStorageSet(key: string, value: unknown): void {
  if (typeof key !== 'string' || key.length === 0) return;
  const storage = getLocalStorage();
  if (!storage) return;

  try {
    const serialized = JSON.stringify(value);
    if (typeof serialized !== 'string') return;
    storage.setItem(key, serialized);
  } catch {
    // Ignore SSR, security-restricted storage, circular values, and quota exhaustion.
  }
}
