import { describe, expect, it } from 'vitest';
import {
  KING_WEN_HEXAGRAMS,
  buildIChingShareUrl,
  castAllSixLines,
  castIChingFromLines,
  castMeihuaDivination,
  decodeIChingShare,
  encodeIChingShare,
  getHexagramByBinary,
  getHexagramByNumber,
  tossThreeCoins,
  type YaoValue,
} from '../ichingEngine';

describe('I Ching (주역 64괘 & 주희 변효 점단) Engine', () => {
  it('contains all 64 unique King Wen hexagrams with exact bottom-to-top binary keys and 6 lines each', () => {
    expect(KING_WEN_HEXAGRAMS).toHaveLength(64);

    const seenNumbers = new Set<number>();
    const seenBinaries = new Set<string>();
    const seenUnicode = new Set<string>();

    for (const hex of KING_WEN_HEXAGRAMS) {
      expect(hex.number).toBeGreaterThanOrEqual(1);
      expect(hex.number).toBeLessThanOrEqual(64);
      expect(seenNumbers.has(hex.number)).toBe(false);
      seenNumbers.add(hex.number);

      expect(hex.binaryKey).toMatch(/^[01]{6}$/);
      expect(seenBinaries.has(hex.binaryKey)).toBe(false);
      seenBinaries.add(hex.binaryKey);

      expect(hex.unicodeSymbol).toBe(String.fromCodePoint(0x4dc0 + (hex.number - 1)));
      expect(seenUnicode.has(hex.unicodeSymbol)).toBe(false);
      seenUnicode.add(hex.unicodeSymbol);

      expect(hex.lines).toHaveLength(6);
      hex.lines.forEach((line) => expect(line.trim().length).toBeGreaterThan(10));

      expect(hex.judgementHanja.trim().length).toBeGreaterThan(0);
      expect(hex.judgementKo.trim().length).toBeGreaterThan(10);
      expect(hex.imageKo.trim().length).toBeGreaterThan(10);
      expect(hex.domains.love.trim().length).toBeGreaterThan(5);
      expect(hex.domains.career.trim().length).toBeGreaterThan(5);
      expect(hex.domains.wealth.trim().length).toBeGreaterThan(5);
      expect(hex.domains.decision.trim().length).toBeGreaterThan(5);
    }

    expect(getHexagramByNumber(1)?.nameKo).toBe('중천건');
    expect(getHexagramByNumber(1)?.binaryKey).toBe('111111');
    expect(getHexagramByNumber(2)?.nameKo).toBe('중지곤');
    expect(getHexagramByNumber(2)?.binaryKey).toBe('000000');
    expect(getHexagramByNumber(11)?.nameKo).toBe('지천태');
    expect(getHexagramByNumber(11)?.binaryKey).toBe('111000');
    expect(getHexagramByNumber(12)?.nameKo).toBe('천지비');
    expect(getHexagramByNumber(12)?.binaryKey).toBe('000111');
    expect(getHexagramByNumber(63)?.nameKo).toBe('수화기제');
    expect(getHexagramByNumber(63)?.binaryKey).toBe('101010');
    expect(getHexagramByNumber(64)?.nameKo).toBe('화수미제');
    expect(getHexagramByNumber(64)?.binaryKey).toBe('010101');
    expect(getHexagramByBinary('101010')?.number).toBe(63);
    expect(getHexagramByBinary('010101')?.number).toBe(64);
  });

  it('tossThreeCoins yields valid 6..9 values matching heads=3/tails=2 coin sums and castAllSixLines produces 6 lines', () => {
    for (let i = 0; i < 64; i++) {
      const res = tossThreeCoins();
      expect(res.coins).toHaveLength(3);
      res.coins.forEach((c) => expect(c === 0 || c === 1).toBe(true));
      const expectedSum = res.coins.reduce<number>(
        (acc, c) => acc + (c === 1 ? 3 : 2),
        0,
      );
      expect(res.value).toBe(expectedSum);
      expect([6, 7, 8, 9]).toContain(res.value);
    }

    const sixLines = castAllSixLines();
    expect(sixLines).toHaveLength(6);
    sixLines.forEach((v) => expect([6, 7, 8, 9]).toContain(v));
  });

  it('correctly computes primary, relating (6->1, 9->0), nuclear, and opposite hexagrams', () => {
    // Primary: 11 지천태 ('111000') with line 0 (9->0) and line 5 (6->1) moving
    // Relating: '011001' => lower xun(011), upper gen(001) => 18 산풍고
    // Nuclear of 11 지천태 ('111000'): lower lines[1..3]='110'(dui), upper lines[2..4]='100'(zhen) => 54 뇌택귀매
    // Opposite of 11 지천태: '000111' => 12 천지비
    const reading = castIChingFromLines([9, 7, 7, 8, 8, 6], {
      method: 'coin',
      category: 'career',
      question: '새 프로젝트로 전환해도 될까요?',
      createdAt: 1_700_000_000_000,
    });

    expect(reading.primaryHexagram.number).toBe(11);
    expect(reading.primaryHexagram.nameKo).toBe('지천태');
    expect(reading.movingLineIndices).toEqual([0, 5]);
    expect(reading.relatingHexagram?.number).toBe(18);
    expect(reading.relatingHexagram?.nameKo).toBe('산풍고');
    expect(reading.nuclearHexagram.number).toBe(54);
    expect(reading.nuclearHexagram.nameKo).toBe('뇌택귀매');
    expect(reading.oppositeHexagram.number).toBe(12);
    expect(reading.oppositeHexagram.nameKo).toBe('천지비');

    // Cross-check 63 수화기제 ('101010') nuclear -> 64 화수미제 ('010101')
    const static63 = castIChingFromLines([7, 8, 7, 8, 7, 8], {
      method: 'coin',
      category: 'general',
      question: '안정 점검',
    });
    expect(static63.primaryHexagram.number).toBe(63);
    expect(static63.relatingHexagram).toBeNull();
    expect(static63.nuclearHexagram.number).toBe(64);
    expect(static63.oppositeHexagram.number).toBe(64);
  });

  it('applies all 0..6 moving-line Zhu Xi (주희 역학계몽) interpretation rules accurately', () => {
    const baseOpts = {
      method: 'coin' as const,
      category: 'decision' as const,
      question: '선택의 방향',
      createdAt: 1_700_000_000_000,
    };

    // 0 moving -> 본괘 괘사
    const r0 = castIChingFromLines([7, 7, 7, 7, 7, 7], baseOpts);
    expect(r0.relatingHexagram).toBeNull();
    expect(r0.focusRuleTitle).toContain('본괘 괘사');
    expect(r0.focusGuidance).toContain(r0.primaryHexagram.judgementKo);

    // 1 moving -> 해당 1효 효사
    const r1 = castIChingFromLines([9, 7, 7, 7, 7, 7], baseOpts);
    expect(r1.movingLineIndices).toEqual([0]);
    expect(r1.focusRuleTitle).toContain('1효 변효');
    expect(r1.focusGuidance).toContain(r1.primaryHexagram.lines[0]);

    // 2 moving -> 상효(index 4) 중심
    const r2 = castIChingFromLines([7, 9, 7, 7, 9, 7], baseOpts);
    expect(r2.movingLineIndices).toEqual([1, 4]);
    expect(r2.focusRuleTitle).toContain('상효');
    expect(r2.focusGuidance).toContain(r2.primaryHexagram.lines[4]);

    // 3 moving -> 본괘와 지괘 괘사 반반 참작
    const r3 = castIChingFromLines([9, 9, 9, 8, 8, 8], baseOpts);
    expect(r3.movingLineIndices).toEqual([0, 1, 2]);
    expect(r3.focusRuleTitle).toContain('반반');
    expect(r3.focusGuidance).toContain(r3.primaryHexagram.judgementKo);
    expect(r3.focusGuidance).toContain(r3.relatingHexagram!.judgementKo);

    // 4 moving -> 지괘의 두 불변효(indices 1, 4) 중 하효(index 1) 중심
    const r4 = castIChingFromLines([9, 7, 9, 6, 8, 6], baseOpts);
    expect(r4.movingLineIndices).toEqual([0, 2, 3, 5]);
    expect(r4.focusRuleTitle).toContain('4효 변효');
    expect(r4.focusRuleTitle).toContain('하효');
    expect(r4.focusGuidance).toContain(r4.relatingHexagram!.lines[1]);

    // 5 moving -> 지괘의 유일한 불변효(index 3) 중심
    const r5 = castIChingFromLines([9, 9, 9, 7, 9, 9], baseOpts);
    expect(r5.movingLineIndices).toEqual([0, 1, 2, 4, 5]);
    expect(r5.focusRuleTitle).toContain('5효 변효');
    expect(r5.focusGuidance).toContain(r5.relatingHexagram!.lines[3]);

    // 6 moving on Qian (1) -> 용구(用九)
    const r6Qian = castIChingFromLines([9, 9, 9, 9, 9, 9], baseOpts);
    expect(r6Qian.primaryHexagram.number).toBe(1);
    expect(r6Qian.relatingHexagram?.number).toBe(2);
    expect(r6Qian.focusRuleTitle).toContain('용구');
    expect(r6Qian.focusGuidance).toContain('見群龍 無首 吉');

    // 6 moving on Kun (2) -> 용육(用六)
    const r6Kun = castIChingFromLines([6, 6, 6, 6, 6, 6], baseOpts);
    expect(r6Kun.primaryHexagram.number).toBe(2);
    expect(r6Kun.relatingHexagram?.number).toBe(1);
    expect(r6Kun.focusRuleTitle).toContain('용육');
    expect(r6Kun.focusGuidance).toContain('利永貞');

    // 6 moving on other hexagram (e.g. 63 수화기제) -> 지괘 괘사
    const r6Other = castIChingFromLines([9, 6, 9, 6, 9, 6], baseOpts);
    expect(r6Other.primaryHexagram.number).toBe(63);
    expect(r6Other.relatingHexagram?.number).toBe(64);
    expect(r6Other.focusRuleTitle).toContain('지괘 화수미제');
    expect(r6Other.focusGuidance).toContain(r6Other.relatingHexagram!.judgementKo);
  });

  it('castMeihuaDivination is deterministic for fixed inputs and generates exactly 1 moving line', () => {
    const fixedDate = new Date('2026-06-15T14:30:00+09:00');
    const a = castMeihuaDivination({
      question: '하반기 이직 운이 어떨까요?',
      category: 'career',
      date: fixedDate,
      seedNumber: 284,
    });
    const b = castMeihuaDivination({
      question: '하반기 이직 운이 어떨까요?',
      category: 'career',
      date: fixedDate,
      seedNumber: 284,
    });
    const c = castMeihuaDivination({
      question: '하반기 이직 운이 어떨까요?',
      category: 'career',
      date: fixedDate,
      seedNumber: 285,
    });

    expect(a).toEqual(b);
    expect(a.method).toBe('meihua');
    expect(a.movingLineIndices).toHaveLength(1);
    expect(a.relatingHexagram).not.toBeNull();
    expect(c.rawLines).not.toEqual(a.rawLines);
  });

  it('encodeIChingShare / decodeIChingShare round-trips cleanly and rejects malformed or unsafe tokens', () => {
    const original = castIChingFromLines([6, 7, 8, 9, 7, 8] as [YaoValue, YaoValue, YaoValue, YaoValue, YaoValue, YaoValue], {
      method: 'coin',
      category: 'love',
      question: '  그 사람과의\u0000\u0007 인연 흐름\u202E은?  ',
      createdAt: 1_733_000_000_123,
    });

    expect(original.question).toBe('그 사람과의 인연 흐름은?');

    const token = encodeIChingShare(original);
    const decoded = decodeIChingShare(token);
    expect(decoded).not.toBeNull();
    expect(decoded).toEqual(original);

    const shareUrl = buildIChingShareUrl(original, 'https://cheongmyeong.example/');
    const parsedUrl = new URL(shareUrl);
    expect(parsedUrl.searchParams.get('m')).toBe('iching');
    expect(parsedUrl.searchParams.get('ic')).toBe(token);

    // Reject empty, malformed, out-of-range, oversized, and prototype-polluting tokens
    expect(decodeIChingShare('')).toBeNull();
    expect(decodeIChingShare('invalid!!!token')).toBeNull();
    expect(decodeIChingShare('a'.repeat(3000))).toBeNull();

    const toBase64Url = (raw: string): string => {
      const bytes = new TextEncoder().encode(raw);
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };

    // Token with invalid line value (5 instead of 6..9)
    const badLineJson = JSON.stringify({
      v: 1,
      m: 'c',
      c: 'love',
      q: 'test',
      l: [5, 7, 8, 9, 7, 8],
      t: 1000,
    });
    expect(decodeIChingShare(toBase64Url(badLineJson))).toBeNull();

    // Token attempting prototype pollution
    const protoPayload = '{"__proto__":{"polluted":true},"v":1,"m":"c","c":"general","q":"hi","l":[7,7,7,7,7,7],"t":1000}';
    const protoDecoded = decodeIChingShare(toBase64Url(protoPayload));
    expect(protoDecoded).not.toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
