import { describe, expect, it } from 'vitest';
import type { BirthInput, ElementKey } from '../../types/saju';
import { PRESET_PROFILES, SIXTY_GAPJA, calculateSaju } from '../index';
import {
  NAYEUM_TABLE,
  computeSajuDeepAnalysis,
  getGapjaIndex,
  getGongmang,
  getNayeum,
} from '../sajuDeepAnalysis';

function makeInput(overrides: Partial<BirthInput> = {}): BirthInput {
  return {
    name: '심층테스트',
    gender: 'male',
    calendarType: 'solar',
    isLeapMonth: false,
    year: 2000,
    month: 1,
    day: 1,
    hour: 12,
    minute: 0,
    unknownTime: false,
    cityId: 'seoul',
    useTrueSolarTime: false,
    useEquationOfTime: false,
    jasiMode: 'yajasi',
    ...overrides,
  };
}

const VALID_ELEMENTS = new Set<ElementKey>([
  'wood',
  'fire',
  'earth',
  'metal',
  'water',
]);

describe('Saju Deep Analysis Engine (납음 · 공망 · 조후 · 구조 종합)', () => {
  it('maps all 60 Gapja pairs cleanly to 30 distinct Nayeum entries', () => {
    expect(NAYEUM_TABLE).toHaveLength(30);
    const uniqueTableNames = new Set(NAYEUM_TABLE.map((entry) => entry.nameKo));
    expect(uniqueTableNames.size).toBe(30);

    const seenPairs = new Set<string>();
    for (let i = 0; i < SIXTY_GAPJA.length; i++) {
      const gapja = SIXTY_GAPJA[i];
      expect(getGapjaIndex(gapja.stemIndex, gapja.branchIndex)).toBe(gapja.index);

      const nayeum = getNayeum(gapja.stemIndex, gapja.branchIndex);
      expect(nayeum.nameKo.length).toBeGreaterThanOrEqual(2);
      expect(nayeum.hanja.length).toBeGreaterThanOrEqual(2);
      expect(VALID_ELEMENTS.has(nayeum.element)).toBe(true);
      expect(nayeum.metaphor.length).toBeGreaterThan(5);
      expect(nayeum.trait.length).toBeGreaterThan(10);
      seenPairs.add(nayeum.nameKo);

      if (i % 2 === 1) {
        const prev = SIXTY_GAPJA[i - 1];
        expect(getNayeum(prev.stemIndex, prev.branchIndex)).toEqual(nayeum);
      }
    }

    expect(seenPairs.size).toBe(30);

    // Explicit classical anchor checks
    expect(getNayeum(0, 0)).toMatchObject({
      nameKo: '해중금',
      hanja: '海中金',
      element: 'metal',
    });
    expect(getNayeum(1, 1)).toMatchObject({
      nameKo: '해중금',
      hanja: '海中金',
      element: 'metal',
    });
    // 기묘 (index 15 -> stem 5, branch 3) -> 성두토
    expect(getNayeum(5, 3)).toMatchObject({
      nameKo: '성두토',
      hanja: '城頭土',
      element: 'earth',
    });
    // 무오 (index 54 -> stem 4, branch 6) -> 천상화
    expect(getNayeum(4, 6)).toMatchObject({
      nameKo: '천상화',
      hanja: '天上火',
      element: 'fire',
    });
    // 계해 (index 59 -> stem 9, branch 11) -> 대해수
    expect(getNayeum(9, 11)).toMatchObject({
      nameKo: '대해수',
      hanja: '大海水',
      element: 'water',
    });

    // Graceful handling of unknown / invalid indices
    expect(getNayeum(-1, -1).nameKo).toBe('미상');
    expect(getNayeum(0, 1).nameKo).toBe('미상');
  });

  it('computes Gongmang accurately across all 6 Xun (including 무오=54 -> 자·축)', () => {
    const expectedXun: {
      rangeStart: number;
      xunName: string;
      branches: [string, string];
      branchHanja: [string, string];
      branchIndices: [number, number];
    }[] = [
      {
        rangeStart: 0,
        xunName: '갑자순',
        branches: ['술', '해'],
        branchHanja: ['戌', '亥'],
        branchIndices: [10, 11],
      },
      {
        rangeStart: 10,
        xunName: '갑술순',
        branches: ['신', '유'],
        branchHanja: ['申', '酉'],
        branchIndices: [8, 9],
      },
      {
        rangeStart: 20,
        xunName: '갑신순',
        branches: ['오', '미'],
        branchHanja: ['午', '未'],
        branchIndices: [6, 7],
      },
      {
        rangeStart: 30,
        xunName: '갑오순',
        branches: ['진', '사'],
        branchHanja: ['辰', '巳'],
        branchIndices: [4, 5],
      },
      {
        rangeStart: 40,
        xunName: '갑진순',
        branches: ['인', '묘'],
        branchHanja: ['寅', '卯'],
        branchIndices: [2, 3],
      },
      {
        rangeStart: 50,
        xunName: '갑인순',
        branches: ['자', '축'],
        branchHanja: ['子', '丑'],
        branchIndices: [0, 1],
      },
    ];

    for (const xun of expectedXun) {
      for (let offset = 0; offset < 10; offset++) {
        const res = getGongmang(xun.rangeStart + offset);
        expect(res).toEqual({
          xunName: xun.xunName,
          branches: xun.branches,
          branchHanja: xun.branchHanja,
          branchIndices: xun.branchIndices,
        });
      }
    }

    // Explicit check: 무오일 (gapja 54) -> 갑인순 -> 자·축 공망
    expect(getGongmang(54)).toEqual({
      xunName: '갑인순',
      branches: ['자', '축'],
      branchHanja: ['子', '丑'],
      branchIndices: [0, 1],
    });

    // Normalization check for negative/overflow values
    expect(getGongmang(-6)).toEqual(getGongmang(54));
    expect(getGongmang(114)).toEqual(getGongmang(54));
  });

  it('produces accurate Johu seasonal analysis across all four seasons', () => {
    const seasonalSamples: {
      label: string;
      seasonToken: string;
      input: BirthInput;
    }[] = [
      {
        label: 'spring',
        seasonToken: '봄',
        input: makeInput({ year: 2024, month: 3, day: 20 }),
      },
      {
        label: 'summer',
        seasonToken: '여름',
        input: makeInput({ year: 2024, month: 6, day: 20 }),
      },
      {
        label: 'autumn',
        seasonToken: '가을',
        input: makeInput({ year: 2024, month: 9, day: 20 }),
      },
      {
        label: 'winter',
        seasonToken: '겨울',
        input: makeInput({ year: 1992, month: 12, day: 15, hour: 0, minute: 30 }),
      },
    ];

    for (const sample of seasonalSamples) {
      const saju = calculateSaju(sample.input, new Date(2025, 0, 15));
      const deep = computeSajuDeepAnalysis(saju);

      expect(deep.johu.seasonLabel).toContain(sample.seasonToken);
      expect(deep.johu.climateSummary.length).toBeGreaterThan(20);
      expect(deep.johu.balancingHint.length).toBeGreaterThan(20);
      expect(VALID_ELEMENTS.has(deep.johu.supplementElement)).toBe(true);
    }

    // Cold winter water-heavy chart prioritizes warm fire Johu
    const coldWinterChart = calculateSaju(
      makeInput({ year: 1992, month: 12, day: 15, hour: 0, minute: 30 }),
      new Date(2025, 0, 15)
    );
    const coldDeep = computeSajuDeepAnalysis(coldWinterChart);
    expect(coldDeep.johu.supplementElement).toBe('fire');
  });

  it('computes deep analysis cleanly for standard charts and unknownTime: true charts', () => {
    // 2000-01-01 12:00 Seoul (TST OFF) -> 기묘년 병자월 무오일 무오시
    const baseChart = calculateSaju(
      makeInput({
        year: 2000,
        month: 1,
        day: 1,
        hour: 12,
        minute: 0,
        useTrueSolarTime: false,
      }),
      new Date(2025, 0, 15)
    );
    const deep = computeSajuDeepAnalysis(baseChart);

    expect(deep.pillarNayeum.year.nameKo).toBe('성두토');
    expect(deep.pillarNayeum.month.nameKo).toBe('간하수');
    expect(deep.pillarNayeum.day.nameKo).toBe('천상화');
    expect(deep.pillarNayeum.hour?.nameKo).toBe('천상화');

    expect(deep.gongmang.xunName).toBe('갑인순');
    expect(deep.gongmang.branchIndices).toEqual([0, 1]);
    expect(deep.gongmang.affectedPillars).toContain('month'); // 병자월 자(0) 공망
    expect(deep.gongmang.relievedPillars).toContain('month'); // 자오충 해공
    expect(deep.gongmang.summary.length).toBeGreaterThan(20);
    expect(deep.gongmang.modernAdvice.length).toBeGreaterThan(20);

    expect(deep.structuralSynthesis.tenGodGroupScores).toHaveLength(5);
    expect(
      deep.structuralSynthesis.tenGodGroupScores.reduce(
        (sum, item) => sum + item.percentage,
        0
      )
    ).toBe(100);
    expect(deep.structuralSynthesis.careerAdvice.length).toBeGreaterThan(20);
    expect(deep.structuralSynthesis.lifestyleAdvice.length).toBeGreaterThan(20);
    expect(deep.executiveSummary.length).toBeGreaterThan(40);
    expect(deep.executiveSummary).not.toContain('undefined');
    expect(deep.executiveSummary).not.toContain('NaN');

    // unknownTime: true stability check
    const unknownChart = calculateSaju(
      makeInput({
        year: 1995,
        month: 5,
        day: 14,
        unknownTime: true,
      }),
      new Date(2025, 0, 15)
    );
    const unknownDeep = computeSajuDeepAnalysis(unknownChart);

    expect(unknownDeep.pillarNayeum.hour).toBeNull();
    expect(unknownDeep.pillarNayeum.year.nameKo.length).toBeGreaterThanOrEqual(2);
    expect(unknownDeep.pillarNayeum.month.nameKo.length).toBeGreaterThanOrEqual(2);
    expect(unknownDeep.pillarNayeum.day.nameKo.length).toBeGreaterThanOrEqual(2);
    expect(unknownDeep.gongmang.affectedPillars).not.toContain('hour');
    expect(
      unknownDeep.structuralSynthesis.tenGodGroupScores.reduce(
        (sum, item) => sum + item.percentage,
        0
      )
    ).toBe(100);
    expect(unknownDeep.executiveSummary.length).toBeGreaterThan(40);
    expect(unknownDeep.executiveSummary).not.toContain('undefined');
    expect(unknownDeep.executiveSummary).not.toContain('NaN');

    // All preset profiles remain stable
    for (const preset of PRESET_PROFILES) {
      const presetDeep = computeSajuDeepAnalysis(
        calculateSaju(preset, new Date(2025, 0, 15))
      );
      expect(presetDeep.pillarNayeum.hour).not.toBeNull();
      expect(presetDeep.executiveSummary.length).toBeGreaterThan(30);
    }
  });
});
