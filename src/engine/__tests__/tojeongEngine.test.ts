import { describe, expect, it } from 'vitest';
import type { BirthInput } from '../../types/saju';
import { STEMS, BRANCHES } from '../constants';
import { getLunarMonthDays, lunarToSolar, solarToLunar } from '../lunarTable';
import { gregorianToJdn } from '../solarTerms';
import {
  TOJEONG_BRANCH_NUM,
  TOJEONG_STEM_NUM,
  buildTojeongGwaeContent,
  calculateTojeong,
  decodeTojeongShare,
  encodeTojeongShare,
} from '../tojeongEngine';

const BASE_PROFILE: BirthInput = {
  name: '김청명',
  gender: 'female',
  calendarType: 'solar',
  isLeapMonth: false,
  year: 1995,
  month: 5,
  day: 14,
  hour: 9,
  minute: 30,
  unknownTime: false,
  cityId: 'seoul',
  birthPlace: '서울',
  useTrueSolarTime: true,
  useEquationOfTime: false,
  jasiMode: 'yajasi',
};

function toBase64UrlForTest(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('Tojeong Bigyeol Engine (이지함 토정비결 144괘)', () => {
  it('generates all 144 distinct gwae codes (8 * 6 * 3) with unique names, 4-line verses, 5 domains, and 12 months', () => {
    const codes = new Set<string>();
    const namesKo = new Set<string>();
    const namesHanja = new Set<string>();
    const poemSignatures = new Set<string>();
    const gradesSeen = new Set<string>();

    for (let u = 1; u <= 8; u++) {
      for (let m = 1; m <= 6; m++) {
        for (let l = 1; l <= 3; l++) {
          const gwae = buildTojeongGwaeContent(u, m, l);
          expect(gwae.gwaeCode).toBe(`${u}${m}${l}`);
          codes.add(gwae.gwaeCode);
          namesKo.add(gwae.gwaeNameKo);
          namesHanja.add(gwae.gwaeNameHanja);
          poemSignatures.add(gwae.poeticVerses.join('\n'));
          gradesSeen.add(gwae.grade);

          expect(gwae.gwaeNameKo.trim().length).toBeGreaterThanOrEqual(4);
          expect(gwae.gwaeNameHanja.trim().length).toBeGreaterThanOrEqual(4);
          expect(gwae.poeticVerses).toHaveLength(4);
          for (const line of gwae.poeticVerses) {
            expect(line.trim().length).toBeGreaterThan(8);
          }

          expect(gwae.plainSummary.trim().length).toBeGreaterThan(30);
          expect(gwae.overallScore).toBeGreaterThanOrEqual(45);
          expect(gwae.overallScore).toBeLessThanOrEqual(98);
          expect(['대길', '길', '평길', '주의']).toContain(gwae.grade);

          expect(gwae.domains).toHaveLength(5);
          for (const d of gwae.domains) {
            expect(d.label.trim().length).toBeGreaterThan(0);
            expect(d.score).toBeGreaterThanOrEqual(40);
            expect(d.score).toBeLessThanOrEqual(98);
            expect(d.advice.trim().length).toBeGreaterThan(10);
          }

          expect(gwae.months).toHaveLength(12);
          gwae.months.forEach((mo, idx) => {
            expect(mo.month).toBe(idx + 1);
            expect(mo.score).toBeGreaterThanOrEqual(42);
            expect(mo.score).toBeLessThanOrEqual(98);
            expect(['대길', '길', '평길', '주의']).toContain(mo.grade);
            expect(mo.keyword.trim().length).toBeGreaterThan(0);
            expect(mo.poemLine.trim().length).toBeGreaterThan(10);
            expect(mo.advice.trim().length).toBeGreaterThan(10);
          });
        }
      }
    }

    expect(codes.size).toBe(144);
    expect(namesKo.size).toBe(144);
    expect(namesHanja.size).toBe(144);
    expect(poemSignatures.size).toBe(144);
    expect(gradesSeen.size).toBe(4);
  });

  it('computes mathematically consistent taese, wolgeon, iljin, koreanAge, and upper/middle/lower indices', () => {
    const targetYear = 2026;
    const result = calculateTojeong(BASE_PROFILE, targetYear);
    const fb = result.formulaBreakdown;

    const birthLunar = solarToLunar(1995, 5, 14);
    const expectedKoreanAge = targetYear - 1995 + 1;
    expect(fb.targetYear).toBe(targetYear);
    expect(fb.koreanAge).toBe(expectedKoreanAge);

    const yearStemIdx = ((targetYear - 4) % 10 + 10) % 10;
    const yearBranchIdx = ((targetYear - 4) % 12 + 12) % 12;
    const expectedTaeseNum =
      TOJEONG_STEM_NUM[yearStemIdx] + TOJEONG_BRANCH_NUM[yearBranchIdx];
    expect(fb.taeseNumber).toBe(expectedTaeseNum);
    expect(fb.taeseGapja).toContain(
      `${STEMS[yearStemIdx].hangul}${BRANCHES[yearBranchIdx].hangul}`
    );

    const inMonthStem = ((yearStemIdx % 5) * 2 + 2) % 10;
    const targetMonthStemIdx = (inMonthStem + (birthLunar.month - 1)) % 10;
    const targetMonthBranchIdx = (birthLunar.month + 1) % 12;
    const expectedWolgeonNum =
      TOJEONG_STEM_NUM[targetMonthStemIdx] +
      TOJEONG_BRANCH_NUM[targetMonthBranchIdx];
    const expectedMonthDays = getLunarMonthDays(targetYear, birthLunar.month, false);
    expect(fb.wolgeonNumber).toBe(expectedWolgeonNum);
    expect(fb.targetMonthDays).toBe(expectedMonthDays);
    expect(fb.wolgeonGapja).toContain(
      `${STEMS[targetMonthStemIdx].hangul}${BRANCHES[targetMonthBranchIdx].hangul}`
    );

    const clampedDay = Math.min(birthLunar.day, expectedMonthDays);
    const targetSolarDay = lunarToSolar(targetYear, birthLunar.month, clampedDay, false);
    const jdn = gregorianToJdn(
      targetSolarDay.year,
      targetSolarDay.month,
      targetSolarDay.day
    );
    const gapjaIdx = ((jdn + 49) % 60 + 60) % 60;
    const expectedIljinNum =
      TOJEONG_STEM_NUM[gapjaIdx % 10] + TOJEONG_BRANCH_NUM[gapjaIdx % 12];
    expect(fb.iljinNumber).toBe(expectedIljinNum);

    const expectedUpper = ((expectedKoreanAge + expectedTaeseNum - 1) % 8) + 1;
    const expectedMiddle = ((expectedMonthDays + expectedWolgeonNum - 1) % 6) + 1;
    const expectedLower = ((clampedDay + expectedIljinNum - 1) % 3) + 1;

    expect(result.upper).toBe(expectedUpper);
    expect(result.middle).toBe(expectedMiddle);
    expect(result.lower).toBe(expectedLower);
    expect(result.gwaeCode).toBe(`${expectedUpper}${expectedMiddle}${expectedLower}`);
  });

  it('produces identical results for equivalent solar and lunar birth dates', () => {
    const lunarEquiv = solarToLunar(1995, 5, 14);
    const solarRes = calculateTojeong(BASE_PROFILE, 2027);
    const lunarRes = calculateTojeong(
      {
        ...BASE_PROFILE,
        calendarType: 'lunar',
        isLeapMonth: lunarEquiv.isLeapMonth,
        year: lunarEquiv.year,
        month: lunarEquiv.month,
        day: lunarEquiv.day,
      },
      2027
    );

    expect(lunarRes.gwaeCode).toBe(solarRes.gwaeCode);
    expect(lunarRes.formulaBreakdown.taeseNumber).toBe(
      solarRes.formulaBreakdown.taeseNumber
    );
    expect(lunarRes.formulaBreakdown.wolgeonNumber).toBe(
      solarRes.formulaBreakdown.wolgeonNumber
    );
    expect(lunarRes.formulaBreakdown.iljinNumber).toBe(
      solarRes.formulaBreakdown.iljinNumber
    );
  });

  it('covers all upper (1..8), middle (1..6), lower (1..3) values and handles leap months and 1900..2050 boundaries cleanly', () => {
    const uppers = new Set<number>();
    const middles = new Set<number>();
    const lowers = new Set<number>();

    // Vary birth years (1..8)
    for (let y = 1988; y <= 1995; y++) {
      const r = calculateTojeong({ ...BASE_PROFILE, year: y }, 2026);
      uppers.add(r.upper);
    }

    // Vary lunar months across target years
    for (let ty = 2021; ty <= 2026; ty++) {
      for (let m = 1; m <= 12; m++) {
        const r = calculateTojeong(
          { ...BASE_PROFILE, calendarType: 'lunar', month: m, day: 15 },
          ty
        );
        middles.add(r.middle);
      }
    }

    // Vary days in a lunar month
    for (let d = 1; d <= 29; d++) {
      const r = calculateTojeong(
        { ...BASE_PROFILE, calendarType: 'lunar', month: 4, day: d },
        2026
      );
      lowers.add(r.lower);
    }

    expect(uppers.size).toBe(8);
    expect(middles.size).toBe(6);
    expect(lowers.size).toBe(3);

    // Leap month (1995-08-15 real leap month) & non-existent leap month fallback & 30th day clamping
    const realLeap = calculateTojeong(
      {
        ...BASE_PROFILE,
        calendarType: 'lunar',
        isLeapMonth: true,
        year: 1995,
        month: 8,
        day: 15,
      },
      2026
    );
    expect(realLeap.formulaBreakdown.lunarBirthStr).toContain('윤달');
    expect(realLeap.gwaeCode).toMatch(/^[1-8][1-6][1-3]$/);

    const nonexistentLeap = calculateTojeong(
      {
        ...BASE_PROFILE,
        calendarType: 'lunar',
        isLeapMonth: true,
        year: 2000,
        month: 5,
        day: 30,
      },
      2026
    );
    expect(nonexistentLeap.gwaeCode).toMatch(/^[1-8][1-6][1-3]$/);

    // Boundary years 1900..2050
    const b1900 = calculateTojeong(
      { ...BASE_PROFILE, year: 1900, month: 1, day: 1 },
      1900
    );
    expect(b1900.formulaBreakdown.koreanAge).toBe(1);
    expect(b1900.gwaeCode).toMatch(/^[1-8][1-6][1-3]$/);

    const b2050 = calculateTojeong(
      { ...BASE_PROFILE, year: 1985, month: 12, day: 31 },
      2050
    );
    expect(b2050.formulaBreakdown.koreanAge).toBe(66);
    expect(b2050.gwaeCode).toMatch(/^[1-8][1-6][1-3]$/);
  });

  it('round-trips encodeTojeongShare / decodeTojeongShare cleanly and rejects malformed or polluted tokens', () => {
    const input: BirthInput = {
      name: '이토정',
      gender: 'male',
      calendarType: 'lunar',
      isLeapMonth: true,
      year: 1995,
      month: 8,
      day: 15,
      hour: 21,
      minute: 15,
      unknownTime: false,
      cityId: 'busan',
      birthPlace: '부산 해운대',
      birthLongitude: 129.075,
      birthUtcOffsetMinutes: 540,
      useTrueSolarTime: true,
      useEquationOfTime: true,
      jasiMode: 'jojasi',
    };

    const token = encodeTojeongShare(input, 2026);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);

    const decoded = decodeTojeongShare(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.targetYear).toBe(2026);
    expect(decoded?.input.name).toBe('이토정');
    expect(decoded?.input.gender).toBe('male');
    expect(decoded?.input.calendarType).toBe('lunar');
    expect(decoded?.input.isLeapMonth).toBe(true);
    expect(decoded?.input.year).toBe(1995);
    expect(decoded?.input.month).toBe(8);
    expect(decoded?.input.day).toBe(15);
    expect(decoded?.input.hour).toBe(21);
    expect(decoded?.input.minute).toBe(15);
    expect(decoded?.input.birthPlace).toBe('부산 해운대');
    expect(decoded?.input.birthLongitude).toBeCloseTo(129.075, 3);
    expect(decoded?.input.jasiMode).toBe('jojasi');

    // Reject malformed, oversized, out-of-range, and prototype pollution payloads
    expect(decodeTojeongShare('')).toBeNull();
    expect(decodeTojeongShare('not!valid!token')).toBeNull();
    expect(decodeTojeongShare('a'.repeat(5000))).toBeNull();
    expect(decodeTojeongShare('abcde')).toBeNull(); // mod 4 === 1 invalid b64

    const badVerToken = toBase64UrlForTest(
      JSON.stringify({ v: 2, ty: 2026, y: 1995, mo: 5, d: 14, h: 9, mi: 30 })
    );
    expect(decodeTojeongShare(badVerToken)).toBeNull();

    const outOfRangeToken = toBase64UrlForTest(
      JSON.stringify({ v: 1, ty: 2026, y: 1995, mo: 13, d: 14, h: 9, mi: 30 })
    );
    expect(decodeTojeongShare(outOfRangeToken)).toBeNull();

    const protoToken = toBase64UrlForTest(
      '{"__proto__":{"polluted":true},"v":1,"ty":2026,"n":"테","g":"f","c":"s","y":1995,"mo":5,"d":14,"h":9,"mi":30,"ct":"seoul","tst":1,"j":"y"}'
    );
    expect(decodeTojeongShare(protoToken)).toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const ctorToken = toBase64UrlForTest(
      '{"constructor":{"prototype":{"polluted":true}},"v":1,"ty":2026,"n":"테","g":"f","c":"s","y":1995,"mo":5,"d":14,"h":9,"mi":30,"ct":"seoul","tst":1,"j":"y"}'
    );
    expect(decodeTojeongShare(ctorToken)).toBeNull();
  });
});
