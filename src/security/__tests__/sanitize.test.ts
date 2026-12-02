import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  escapeXmlText,
  isSafeShareToken,
  safeJsonParse,
  safeStorageGet,
  safeStorageSet,
  sanitizeUserText,
  secureRandomInt,
} from '../sanitize';

describe('security/sanitize utilities', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('sanitizeUserText', () => {
    it('strips ASCII control characters, bidi overrides, and trims whitespace', () => {
      const dirty = '  \u0000\u0007서화\u202E\u2066도사\u2069\u001F\u007F  \n\t';
      expect(sanitizeUserText(dirty)).toBe('서화도사');
    });

    it('caps output length to maxLen without leaving unpaired surrogates', () => {
      expect(sanitizeUserText('가'.repeat(120))).toHaveLength(80);
      expect(sanitizeUserText('청명각 사주팔자', 3)).toBe('청명각');
      expect(sanitizeUserText('A🌙B', 2)).toBe('A');
      expect(sanitizeUserText('hello', 0)).toBe('');
    });
  });

  describe('safeJsonParse', () => {
    it('strips top-level and nested __proto__, constructor, and prototype keys', () => {
      const payload =
        '{"__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"hacked":1}},"ok":true},"items":[{"__proto__":{"bad":true},"name":"청명각"}]}';

      const parsed = safeJsonParse<{
        nested: { ok: boolean };
        items: Array<{ name: string }>;
      }>(payload);

      expect(parsed).toEqual({
        nested: { ok: true },
        items: [{ name: '청명각' }],
      });
      expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(false);
      expect(
        Object.prototype.hasOwnProperty.call(parsed?.nested, 'constructor'),
      ).toBe(false);
      expect(
        Object.prototype.hasOwnProperty.call(parsed?.items[0], '__proto__'),
      ).toBe(false);
      expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });

    it('returns null on malformed, empty, or null JSON inputs', () => {
      expect(safeJsonParse('')).toBeNull();
      expect(safeJsonParse('   ')).toBeNull();
      expect(safeJsonParse('{invalid')).toBeNull();
      expect(safeJsonParse('null')).toBeNull();
    });
  });

  describe('escapeXmlText', () => {
    it('escapes XML special entities and strips invalid XML control chars', () => {
      const raw = 'A&B <script>"test"</script> \'ok\'\u0000\u0008\u000B\u001F\u007F\n\t';
      expect(escapeXmlText(raw)).toBe(
        'A&amp;B &lt;script&gt;&quot;test&quot;&lt;/script&gt; &apos;ok&apos;\n\t',
      );
    });
  });

  describe('isSafeShareToken', () => {
    it('accepts valid base64url tokens and rejects unsafe or oversized strings', () => {
      expect(isSafeShareToken('eyJ2IjoxLCJuIjoi7ISc7ZmUIn0_a-B9')).toBe(true);
      expect(isSafeShareToken('')).toBe(false);
      expect(isSafeShareToken('abc+def/ghi=')).toBe(false);
      expect(isSafeShareToken('abc def')).toBe(false);
      expect(isSafeShareToken('<script>alert(1)</script>')).toBe(false);
      expect(isSafeShareToken('a'.repeat(4097))).toBe(false);
      expect(isSafeShareToken('a'.repeat(10), 10)).toBe(true);
      expect(isSafeShareToken('a'.repeat(11), 10)).toBe(false);
    });
  });

  describe('secureRandomInt', () => {
    it('returns integers within inclusive bounds and throws on invalid ranges', () => {
      expect(secureRandomInt(7, 7)).toBe(7);

      const seen = new Set<number>();
      for (let i = 0; i < 300; i += 1) {
        const val = secureRandomInt(-1, 1);
        expect(Number.isInteger(val)).toBe(true);
        expect(val).toBeGreaterThanOrEqual(-1);
        expect(val).toBeLessThanOrEqual(1);
        seen.add(val);
      }
      expect(seen).toEqual(new Set([-1, 0, 1]));

      expect(() => secureRandomInt(5, 2)).toThrow(RangeError);
      expect(() => secureRandomInt(1.5, 4)).toThrow(RangeError);
      expect(() => secureRandomInt(Number.NaN, 3)).toThrow(RangeError);
    });

    it('rejects modulo-biased tail values using rejection sampling', () => {
      const samples = [0xfffffffc, 7];
      let idx = 0;
      const getRandomValues = vi.fn((arr: Uint32Array) => {
        arr[0] = samples[idx] ?? 0;
        idx += 1;
        return arr;
      });
      vi.stubGlobal('crypto', { getRandomValues });

      // Range [1, 6] has size 6; 2^32 % 6 === 4 so >= 0xfffffffc must be rejected.
      const result = secureRandomInt(1, 6);
      expect(getRandomValues).toHaveBeenCalledTimes(2);
      expect(result).toBe(2);
    });

    it('falls back safely to Math.random when crypto is unavailable', () => {
      vi.stubGlobal('crypto', undefined);
      vi.spyOn(Math, 'random').mockReturnValue(0.9999);
      expect(secureRandomInt(10, 12)).toBe(12);
    });
  });

  describe('safeStorageGet / safeStorageSet', () => {
    const isThemePref = (v: unknown): v is { theme: string } =>
      typeof v === 'object' &&
      v !== null &&
      typeof (v as { theme?: unknown }).theme === 'string';

    it('stores and retrieves validated JSON and rejects tampered or invalid entries', () => {
      safeStorageSet('cm:pref', { theme: 'obsidian' });
      expect(safeStorageGet('cm:pref', isThemePref)).toEqual({ theme: 'obsidian' });

      window.localStorage.setItem(
        'cm:polluted',
        '{"__proto__":{"polluted":true},"theme":"hanji"}',
      );
      const loaded = safeStorageGet('cm:polluted', isThemePref);
      expect(loaded).toEqual({ theme: 'hanji' });
      expect(Object.prototype.hasOwnProperty.call(loaded, '__proto__')).toBe(false);

      window.localStorage.setItem('cm:bad', '{not-json');
      expect(safeStorageGet('cm:bad', isThemePref)).toBeNull();

      window.localStorage.setItem('cm:wrong-shape', '{"theme":123}');
      expect(safeStorageGet('cm:wrong-shape', isThemePref)).toBeNull();
    });

    it('swallows quota errors cleanly on write', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });
      expect(() => safeStorageSet('cm:pref', { theme: 'obsidian' })).not.toThrow();
    });
  });
});
