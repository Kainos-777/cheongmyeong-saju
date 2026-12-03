import { describe, expect, it } from 'vitest';
import type { BirthInput } from '../../types/saju';
import { calculateMonthlyFortune, calculateSaju } from '../index';
import {
  MANSERYEOK_SHARE_MAX_LENGTH,
  buildDrilldownMonthsForYear,
  buildDrilldownSewoonForDaewoon,
  buildManseryeokMonth,
  convertCalendarDate,
  decodeManseryeokShare,
  encodeManseryeokShare,
  getManseryeokDayDetail,
  getYearSolarTerms,
  searchDaysByGapja,
} from '../manseryeokCalendar';

function makeInput(overrides: Partial<BirthInput> = {}): BirthInput {
  return {
    name: '홍길동',
    gender: 'male',
    calendarType: 'solar',
    isLeapMonth: false,
    year: 1990,
    month: 5,
    day: 15,
    hour: 10,
    minute: 30,
    unknownTime: false,
    cityId: 'seoul',
    useTrueSolarTime: false,
    useEquationOfTime: false,
    jasiMode: 'yajasi',
    ...overrides,
  };
}

const REF_DATE = new Date(Date.UTC(2026, 5, 1, 3));
const saju = calculateSaju(makeInput(), REF_DATE);

function toB64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

describe('manseryeokCalendar — 24절기', () => {
  it('returns 24 chronological terms 소한..동지 with KASI-accurate KST instants', () => {
    const terms = getYearSolarTerms(2024);
    expect(terms).toHaveLength(24);
    expect(terms[0].name).toBe('소한');
    expect(terms[23].name).toBe('동지');
    for (let i = 1; i < 24; i++) expect(terms[i].timestamp).toBeGreaterThan(terms[i - 1].timestamp);

    const ipchun = terms.find((t) => t.name === '입춘')!;
    expect(ipchun.dateKst).toBe('2024-02-04');
    // Meeus Ch.25 low-precision solar longitude is accurate to < 0.01 deg (~14 min); KASI 2024 입춘 is 17:27 KST
    expect(Math.abs(minutesOf(ipchun.timeKst) - minutesOf('17:27'))).toBeLessThanOrEqual(10);
    expect(ipchun.isJie).toBe(true);
    expect(ipchun.monthBranchKo).toBe('인월');
    expect(ipchun.longitudeDeg).toBe(315);

    const dongji = terms.find((t) => t.name === '동지')!;
    expect(dongji.dateKst).toBe('2024-12-21');
    expect(Math.abs(minutesOf(dongji.timeKst) - minutesOf('18:21'))).toBeLessThanOrEqual(10);
    expect(dongji.isJie).toBe(false);
    expect(dongji.monthBranchKo).toBe('자월');

    expect(terms.filter((t) => t.isJie)).toHaveLength(12);
    expect(getYearSolarTerms(2025).find((t) => t.name === '입춘')!.dateKst).toBe('2025-02-03');
  });
});

describe('manseryeokCalendar — 월 달력 그리드', () => {
  const feb = buildManseryeokMonth(2024, 2, undefined, { today: new Date(Date.UTC(2024, 1, 10, 3)) });

  it('builds a 42-cell Sunday-start grid with correct month membership & today flag', () => {
    expect(feb.days).toHaveLength(42);
    expect(feb.days[0].weekday).toBe(0);
    expect(feb.days.every((c, i) => c.weekday === i % 7)).toBe(true);
    expect(feb.days.filter((c) => c.isCurrentMonth)).toHaveLength(29);
    const first = feb.days.find((c) => c.isCurrentMonth)!;
    expect(first.solar).toEqual({ year: 2024, month: 2, day: 1 });
    expect(first.weekday).toBe(4); // 2024-02-01 = Thursday
    const today = feb.days.filter((c) => c.isToday);
    expect(today).toHaveLength(1);
    expect(today[0].solar.day).toBe(10);
    expect(today[0].lunar).toMatchObject({ year: 2024, month: 1, day: 1, isLeapMonth: false, label: '1.1' });
  });

  it('marks solar terms, 손없는날, and header pillars (갑진년 병인월)', () => {
    expect(feb.yearGapja.korean).toBe('갑진');
    expect(feb.monthGapja.korean).toBe('병인');
    expect(feb.solarTermsInMonth.map((t) => t.name)).toEqual(['입춘', '우수']);

    const ipchunCell = feb.days.find((c) => c.isCurrentMonth && c.solar.day === 4)!;
    expect(ipchunCell.solarTerm?.name).toBe('입춘');
    expect(ipchunCell.solarTerm?.hanja).toBe('立春');
    expect(ipchunCell.solarTerm?.timeKst).toMatch(/^\d{2}:\d{2}$/);

    for (const c of feb.days) {
      const r = c.lunar.day % 10;
      expect(c.isSonEomneunNal).toBe(r === 9 || r === 0);
      expect(c.dayGapja.nayeumName.length).toBeGreaterThan(0);
      expect(c.userRelation).toBeUndefined();
    }
  });

  it('derives 12건제 from month branch & day branch, repeating on the 절입일', () => {
    const d3 = getManseryeokDayDetail(2024, 2, 3);
    const d4 = getManseryeokDayDetail(2024, 2, 4);
    expect(d3.monthGapja.korean).toBe('을축');
    expect(d4.monthGapja.korean).toBe('병인');
    expect(d3.yearGapja.korean).toBe('계묘');
    expect(d4.yearGapja.korean).toBe('갑진');
    expect(d4.twelveOfficer.name).toBe(d3.twelveOfficer.name); // 절입일 중복
    for (const d of [d3, d4]) {
      expect(d.twelveOfficer.index).toBe(
        (((d.dayGapja.branchIndex - d.monthGapja.branchIndex) % 12) + 12) % 12
      );
    }
    // a 인일 inside 인월 is 건(建)
    const inDay = buildManseryeokMonth(2024, 3).days.find(
      (c) => c.isCurrentMonth && c.solar.day < 5 && c.dayGapja.branchIndex === 2
    );
    if (inDay) expect(inDay.twelveOfficer.name).toBe('건');
  });

  it('adds userRelation when a reference saju is provided', () => {
    const month = buildManseryeokMonth(2026, 6, saju);
    for (const c of month.days) {
      expect(c.userRelation).toBeDefined();
      expect(['합', '충', '귀인', '평']).toContain(c.userRelation!.relationTag);
      expect(c.userRelation!.score).toBeGreaterThanOrEqual(35);
      expect(c.userRelation!.score).toBeLessThanOrEqual(96);
    }
    const clash = month.days.find(
      (c) => (c.dayGapja.branchIndex - saju.pillars.day.branch.index + 12) % 12 === 6
    )!;
    expect(clash.userRelation!.relationTag).toBe('충');
  });
});

describe('manseryeokCalendar — 일진 상세', () => {
  it('computes day pillar, 오서둔법 hour pillars, 황도시 and 28수', () => {
    const d = getManseryeokDayDetail(2024, 1, 1, saju);
    expect(d.dayGapja.korean).toBe('갑자');
    expect(d.dayGapja.index).toBe(0);
    expect(d.weekdayKo).toBe('월요일');
    expect(d.nayeum.nameKo).toBe(d.dayGapja.nayeumName);
    expect(d.hourPillars).toHaveLength(12);
    expect(d.hourPillars[0].gapjaKo).toBe('갑자');
    expect(d.hourPillars[1].gapjaKo).toBe('을축');
    expect(d.hourPillars[0].timeRange).toBe('23:30~01:30');
    expect(d.hourPillars.every((h) => typeof h.tenGod === 'string')).toBe(true);
    expect(d.hourPillars.filter((h) => h.isAuspicious)).toHaveLength(6);
    expect(d.hourPillars[8].hourGod).toBe('청룡'); // 자일 청룡 = 신시
    expect(d.userRelation).toBeDefined();

    expect(getManseryeokDayDetail(2000, 1, 1).dayGapja.korean).toBe('무오');
    expect(getManseryeokDayDetail(2024, 1, 2).hourPillars[0].gapjaKo).toBe('병자'); // 을일 자시

    expect(['길', '보통', '주의']).toContain(d.twelveOfficer.suitability.이사);
    expect(Object.keys(d.twelveOfficer.suitability).sort()).toEqual(['개업', '계약', '이사', '혼인'].sort());
  });

  it('28수 obeys the 七曜 weekday rule (각=목요일, 방=일요일)', () => {
    const weekdayOf: Record<string, number> = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };
    for (let day = 1; day <= 28; day++) {
      const d = getManseryeokDayDetail(2025, 7, day);
      expect(weekdayOf[d.twentyEightMansion.element]).toBe(d.weekday);
      expect(d.twentyEightMansion.index).toBeGreaterThanOrEqual(0);
      expect(d.twentyEightMansion.index).toBeLessThan(28);
    }
    const idx = (a: number) => getManseryeokDayDetail(2025, 7, a).twentyEightMansion.index;
    expect((idx(2) - idx(1) + 28) % 28).toBe(1);
  });

  it('exposes solar term context and termToday on 절입일', () => {
    const d = getManseryeokDayDetail(2024, 2, 4);
    expect(d.solarTermContext.termToday?.name).toBe('입춘');
    expect(d.solarTermContext.activeJieTermName).toBe('입춘');
    expect(d.solarTermContext.nextJieDateKst).toBe('2024-03-05');
  });
});

describe('manseryeokCalendar — 양음력 변환', () => {
  it('converts solar → lunar and back (설날, 윤달)', () => {
    const s2l = convertCalendarDate({ direction: 'solar-to-lunar', year: 2024, month: 2, day: 10 });
    expect(s2l.lunar).toMatchObject({ year: 2024, month: 1, day: 1, isLeapMonth: false });
    expect(s2l.weekdayKo).toBe('토요일');
    expect(s2l.adjusted).toBe(false);

    const leap = convertCalendarDate({ direction: 'lunar-to-solar', year: 2023, month: 2, day: 1, isLeapMonth: true });
    expect(leap.solar).toEqual({ year: 2023, month: 3, day: 22 });
    expect(leap.lunar.isLeapMonth).toBe(true);
    expect(leap.lunar.label).toBe('윤2.1');

    const back = convertCalendarDate({ direction: 'lunar-to-solar', year: 2025, month: 1, day: 1 });
    expect(back.solar).toEqual({ year: 2025, month: 1, day: 29 });
    // 2025-01-29 is before 2025 입춘 (2025-02-03), so 사주 세차 is still 갑진년
    expect(back.yearGapja.korean).toBe('갑진');
    expect(typeof back.solarTermName).toBe('string');

    // After 2025 입춘 (2025-02-03) -> 을사년
    const afterIpchun2025 = convertCalendarDate({ direction: 'solar-to-lunar', year: 2025, month: 2, day: 4 });
    expect(afterIpchun2025.yearGapja.korean).toBe('을사');
    expect(afterIpchun2025.monthGapja.korean).toBe('무인');
  });

  it('clamps out-of-range input and rejects invalid params', () => {
    const clamped = convertCalendarDate({ direction: 'solar-to-lunar', year: 1800, month: 14, day: 40 });
    expect(clamped.solar).toEqual({ year: 1900, month: 12, day: 31 });
    expect(clamped.adjusted).toBe(true);
    const badLeap = convertCalendarDate({ direction: 'lunar-to-solar', year: 2024, month: 3, day: 1, isLeapMonth: true });
    expect(badLeap.adjusted).toBe(true);
    expect(badLeap.lunar.isLeapMonth).toBe(false);
    expect(() => convertCalendarDate({ direction: 'solar-to-lunar', year: Number.NaN, month: 1, day: 1 })).toThrow();
    expect(() =>
      convertCalendarDate({ direction: 'x' as never, year: 2024, month: 1, day: 1 })
    ).toThrow();
  });
});

describe('manseryeokCalendar — 60갑자 검색', () => {
  it('finds every 갑자일 of 2024 and normalizes negative / overflow indices', () => {
    const hits = searchDaysByGapja(2024, 0);
    expect(hits).toHaveLength(7);
    expect(hits[0].solar).toEqual({ year: 2024, month: 1, day: 1 });
    for (const h of hits) {
      expect(getManseryeokDayDetail(h.solar.year, h.solar.month, h.solar.day).dayGapja.index).toBe(0);
      expect(h.solar.year).toBe(2024);
      expect(h.twelveOfficer.name.length).toBe(1);
    }
    expect(searchDaysByGapja(2024, -60)).toEqual(hits);
    expect(searchDaysByGapja(2024, 120)).toEqual(hits);
    const muo = searchDaysByGapja(2000, 54);
    expect(muo[0].solar).toEqual({ year: 2000, month: 1, day: 1 });
  });
});

describe('manseryeokCalendar — 대운·세운·월운 드릴다운', () => {
  it('builds exactly 10 sewoon years spanning the daewoon cycle', () => {
    expect(saju.daewoon.length).toBeGreaterThan(0);
    saju.daewoon.forEach((cycle, idx) => {
      const years = buildDrilldownSewoonForDaewoon(saju, idx);
      expect(years).toHaveLength(10);
      expect(years[0].year).toBe(cycle.startYear);
      expect(years[9].year).toBe(cycle.endYear);
    });
    expect(buildDrilldownSewoonForDaewoon(saju, 999)).toHaveLength(10);
    expect(buildDrilldownSewoonForDaewoon({ ...saju, daewoon: [] }, 0)).toEqual([]);
  });

  it('delegates monthly drilldown to calculateMonthlyFortune', () => {
    const months = buildDrilldownMonthsForYear(saju, 2027);
    expect(months).toHaveLength(12);
    expect(months).toEqual(
      calculateMonthlyFortune({
        targetYear: 2027,
        dayMaster: saju.dayMaster,
        dayBranchIndex: saju.pillars.day.branch.index,
        yongshin: saju.yongshin,
      })
    );
  });
});

describe('manseryeokCalendar — URL 공유 코덱', () => {
  it('round-trips a birth input through a URL-safe token', () => {
    const input = makeInput({
      calendarType: 'lunar',
      isLeapMonth: true,
      year: 2023,
      month: 2,
      day: 10,
      birthPlace: '서울특별시 종로구',
      birthLongitude: 126.9784,
      birthUtcOffsetMinutes: 540,
      useTrueSolarTime: true,
      jasiMode: 'jojasi',
    });
    const token = encodeManseryeokShare(input);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeLessThanOrEqual(MANSERYEOK_SHARE_MAX_LENGTH);
    const decoded = decodeManseryeokShare(token)!;
    expect(decoded).toMatchObject({
      name: '홍길동',
      gender: 'male',
      calendarType: 'lunar',
      isLeapMonth: true,
      year: 2023,
      month: 2,
      day: 10,
      hour: 10,
      minute: 30,
      cityId: 'seoul',
      birthPlace: '서울특별시 종로구',
      birthLongitude: 126.9784,
      birthUtcOffsetMinutes: 540,
      useTrueSolarTime: true,
      jasiMode: 'jojasi',
    });
  });

  it('strips HTML/script payloads and caps name length', () => {
    const token = encodeManseryeokShare(
      makeInput({ name: '<script>alert("x")</script>' + '가'.repeat(200), birthPlace: '<img src=x onerror=alert(1)>' })
    );
    const decoded = decodeManseryeokShare(token)!;
    expect(decoded.name).not.toMatch(/[<>"'`&]/);
    expect(decoded.name.length).toBeLessThanOrEqual(40);
    expect(decoded.birthPlace ?? '').not.toMatch(/[<>"']/);
    expect(() => encodeManseryeokShare(makeInput({ month: 13 }))).toThrow();
  });

  it('rejects malicious, tampered, and oversized tokens', () => {
    expect(decodeManseryeokShare('')).toBeNull();
    expect(decodeManseryeokShare('A'.repeat(MANSERYEOK_SHARE_MAX_LENGTH + 1))).toBeNull();
    expect(decodeManseryeokShare('abc+/=')).toBeNull();
    expect(decodeManseryeokShare('<script>')).toBeNull();
    expect(decodeManseryeokShare('A')).toBeNull();
    expect(decodeManseryeokShare(toB64Url('not json'))).toBeNull();
    expect(decodeManseryeokShare(toB64Url('[1,2,3]'))).toBeNull();

    const base = { v: 1, n: 'x', g: 'm', c: 's', y: 1990, mo: 5, d: 15, h: 10, mi: 30, ci: 'seoul', ts: 0, j: 'y' };
    expect(decodeManseryeokShare(toB64Url(JSON.stringify(base)))).not.toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, mo: 13 })))).toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, d: 31, mo: 2 })))).toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, y: 2101 })))).toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, h: 24 })))).toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, y: '1990' })))).toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, ci: '../../etc' })))).toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, g: 'x' })))).toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, v: 2 })))).toBeNull();
    expect(decodeManseryeokShare(toB64Url(JSON.stringify({ ...base, c: 'l', lp: 1, y: 2024, mo: 3 })))).toBeNull();

    const polluted = decodeManseryeokShare(
      toB64Url('{"__proto__":{"polluted":true},"v":1,"n":"x","g":"m","c":"s","y":1990,"mo":5,"d":15,"h":10,"mi":30,"ci":"seoul","ts":0,"j":"y"}')
    );
    expect(polluted).not.toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(polluted, 'polluted')).toBe(false);

    const xssDecoded = decodeManseryeokShare(
      toB64Url(JSON.stringify({ ...base, n: '<svg onload=alert(1)>홍길동', bp: '"><script>evil()</script>부산' }))
    );
    expect(xssDecoded).not.toBeNull();
    expect(xssDecoded!.name).not.toMatch(/[<>"'`&\\]/);
    expect(xssDecoded!.birthPlace ?? '').not.toMatch(/[<>"'`&\\]/);

    const bigPayload = toB64Url(JSON.stringify({ ...base, n: 'x'.repeat(2000) }));
    expect(bigPayload.length).toBeGreaterThan(MANSERYEOK_SHARE_MAX_LENGTH);
    expect(decodeManseryeokShare(bigPayload)).toBeNull();
  });
});
