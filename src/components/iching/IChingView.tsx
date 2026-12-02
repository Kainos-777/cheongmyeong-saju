import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Download,
  Heart,
  History,
  Layers,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  ICHING_CATEGORY_META,
  TRIGRAM_META,
  buildIChingShareUrl,
  castAllSixLines,
  castIChingFromLines,
  castMeihuaDivination,
  decodeIChingShare,
  encodeIChingShare,
  getLinePositionLabel,
  tossThreeCoins,
  type HexagramEntry,
  type IChingCategory,
  type IChingMethod,
  type IChingOmen,
  type IChingReading,
  type YaoValue,
} from '../../engine/ichingEngine';
import {
  escapeXmlText,
  isSafeShareToken,
  safeStorageGet,
  safeStorageSet,
  sanitizeUserText,
  secureRandomInt,
} from '../../security/sanitize';
import { copyToClipboard } from '../elementUtils';

export interface IChingViewProps {
  initialReading?: IChingReading | null;
  onSwitchMode?: (mode: 'saju' | 'tojeong' | 'iching') => void;
}

const HISTORY_STORAGE_KEY = 'cheongmyeong:iching-history:v1';
const MAX_HISTORY_ITEMS = 10;

const UNSAFE_INPUT_CHARS_RE =
  /[\u0000-\u001F\u007F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

const CATEGORY_ORDER: IChingCategory[] = [
  'love',
  'career',
  'wealth',
  'decision',
  'relationship',
  'general',
];

const LINE_STAGE_LABELS = [
  '초효(初爻 · 1효)',
  '이효(二爻 · 2효)',
  '삼효(三爻 · 3효)',
  '사효(四爻 · 4효)',
  '오효(五爻 · 5효)',
  '상효(上爻 · 6효)',
] as const;

interface StoredIChingHistoryItem {
  token: string;
  primaryNumber: number;
  primaryNameKo: string;
  primaryNameHanja: string;
  unicodeSymbol: string;
  category: IChingCategory;
  question: string;
  method: IChingMethod;
  omen: IChingOmen;
  createdAt: number;
}

const VALID_CATEGORIES = new Set<IChingCategory>(CATEGORY_ORDER);
const VALID_OMENS = new Set<IChingOmen>(['대길', '길', '중평', '신중', '전환']);

function isValidHistoryArray(value: unknown): value is StoredIChingHistoryItem[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    const rec = item as Record<string, unknown>;
    return (
      typeof rec.token === 'string' &&
      isSafeShareToken(rec.token, 2048) &&
      typeof rec.primaryNumber === 'number' &&
      Number.isInteger(rec.primaryNumber) &&
      rec.primaryNumber >= 1 &&
      rec.primaryNumber <= 64 &&
      typeof rec.primaryNameKo === 'string' &&
      typeof rec.primaryNameHanja === 'string' &&
      typeof rec.unicodeSymbol === 'string' &&
      typeof rec.category === 'string' &&
      VALID_CATEGORIES.has(rec.category as IChingCategory) &&
      typeof rec.question === 'string' &&
      (rec.method === 'coin' || rec.method === 'meihua') &&
      typeof rec.omen === 'string' &&
      VALID_OMENS.has(rec.omen as IChingOmen) &&
      typeof rec.createdAt === 'number' &&
      Number.isFinite(rec.createdAt)
    );
  });
}

function getOmenColorVar(omen: IChingOmen): string {
  switch (omen) {
    case '대길':
      return 'var(--accent-gold)';
    case '길':
      return 'var(--color-wood)';
    case '중평':
      return 'var(--color-water)';
    case '전환':
      return 'var(--color-earth)';
    case '신중':
      return 'var(--color-fire)';
  }
}

function getCategoryIcon(category: IChingCategory) {
  switch (category) {
    case 'love':
      return Heart;
    case 'career':
      return Briefcase;
    case 'wealth':
      return Wallet;
    case 'decision':
      return Compass;
    case 'relationship':
      return Users;
    case 'general':
    default:
      return Sparkles;
  }
}

function getYaoNameBadge(yao: YaoValue): {
  title: string;
  isYang: boolean;
  isMoving: boolean;
  marker: string;
} {
  switch (yao) {
    case 6:
      return { title: '6 노음(변효)', isYang: false, isMoving: true, marker: '✕' };
    case 7:
      return { title: '7 소양', isYang: true, isMoving: false, marker: '' };
    case 8:
      return { title: '8 소음', isYang: false, isMoving: false, marker: '' };
    case 9:
      return { title: '9 노양(변효)', isYang: true, isMoving: true, marker: '○' };
  }
}

function sanitizeInputWhileTyping(raw: string): string {
  const cleaned = raw.replace(UNSAFE_INPUT_CHARS_RE, '');
  if (cleaned.length <= 80) return cleaned;
  let sliced = cleaned.slice(0, 80);
  const lastCode = sliced.charCodeAt(sliced.length - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    sliced = sliced.slice(0, -1);
  }
  return sliced;
}

function formatDateTimeKo(timestamp: number): string {
  try {
    const d = new Date(timestamp);
    if (!Number.isFinite(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}.${m}.${day} ${hh}:${mm}`;
  } catch {
    return '';
  }
}

function wrapSvgTextLines(
  text: string,
  maxChars: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines: string[] = [];
  let remaining = clean;
  while (remaining.length > 0 && lines.length < maxLines) {
    if (remaining.length <= maxChars) {
      lines.push(remaining);
      break;
    }
    let sliceIdx = maxChars;
    const spaceIdx = remaining.lastIndexOf(' ', maxChars);
    if (spaceIdx > Math.floor(maxChars * 0.55)) {
      sliceIdx = spaceIdx;
    }
    const chunk = remaining.slice(0, sliceIdx).trim();
    remaining = remaining.slice(sliceIdx).trim();
    if (lines.length === maxLines - 1 && remaining.length > 0) {
      lines.push(`${chunk.slice(0, Math.max(1, maxChars - 1))}…`);
      break;
    }
    lines.push(chunk);
  }
  return lines;
}

function buildHexagramSvgLinesMarkup(
  binaryKey: string,
  movingIndices: readonly number[],
  x: number,
  yTop: number,
  barWidth: number,
  barHeight: number,
  rowGap: number,
  solidColor: string,
  movingColor: string,
): string {
  const movingSet = new Set(movingIndices);
  const parts: string[] = [];
  // Render top (index 5) down to bottom (index 0)
  for (let row = 0; row < 6; row++) {
    const lineIndex = 5 - row;
    const isYang = binaryKey[lineIndex] === '1';
    const isMoving = movingSet.has(lineIndex);
    const fill = isMoving ? movingColor : solidColor;
    const y = yTop + row * (barHeight + rowGap);

    if (isYang) {
      parts.push(
        `<rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="5" fill="${fill}" />`,
      );
    } else {
      const segW = Math.round((barWidth - 26) / 2);
      parts.push(
        `<rect x="${x}" y="${y}" width="${segW}" height="${barHeight}" rx="5" fill="${fill}" />`,
      );
      parts.push(
        `<rect x="${x + barWidth - segW}" y="${y}" width="${segW}" height="${barHeight}" rx="5" fill="${fill}" />`,
      );
    }

    if (isMoving) {
      const cy = y + barHeight / 2;
      const cx = x + barWidth + 24;
      if (isYang) {
        parts.push(
          `<circle cx="${cx}" cy="${cy}" r="8" fill="none" stroke="${movingColor}" stroke-width="3" />`,
        );
      } else {
        parts.push(
          `<path d="M${cx - 6} ${cy - 6} L${cx + 6} ${cy + 6} M${cx + 6} ${cy - 6} L${cx - 6} ${cy + 6}" stroke="${movingColor}" stroke-width="3" stroke-linecap="round" />`,
        );
      }
    }
  }
  return parts.join('\n');
}

function generateIChingTalismanSvg(
  reading: IChingReading,
  themeMode: 'obsidian' | 'hanji',
): string {
  const isHanji = themeMode === 'hanji';
  const bg0 = isHanji ? '#f7f4ec' : '#06070b';
  const bg1 = isHanji ? '#efe8da' : '#0e1320';
  const surface = isHanji ? '#ffffff' : '#121724';
  const border = isHanji ? 'rgba(23,21,18,0.14)' : 'rgba(230,194,122,0.28)';
  const textPrimary = isHanji ? '#171512' : '#f5f2eb';
  const textSecondary = isHanji ? '#484239' : '#c7c2b7';
  const textMuted = isHanji ? '#665e51' : '#9299a8';
  const gold = isHanji ? '#946212' : '#e6c27a';
  const goldSoft = isHanji ? 'rgba(148,98,18,0.1)' : 'rgba(230,194,122,0.12)';
  const barDefault = isHanji ? '#221e19' : '#e8e3d9';

  const catLabel = escapeXmlText(ICHING_CATEGORY_META[reading.category].label);
  const questionText = reading.question
    ? `“${reading.question}”`
    : '마음속에 품은 물음에 대한 주역의 답';
  const questionLines = wrapSvgTextLines(questionText, 24, 2);
  const focusLines = wrapSvgTextLines(reading.focusGuidance, 26, 4);
  const imageLines = wrapSvgTextLines(reading.primaryHexagram.imageKo, 27, 2);

  const primaryName = escapeXmlText(
    `${reading.primaryHexagram.number}괘 ${reading.primaryHexagram.nameKo} (${reading.primaryHexagram.nameHanja})`,
  );
  const primaryKeyword = escapeXmlText(reading.primaryHexagram.coreKeyword);
  const ruleTitle = escapeXmlText(reading.focusRuleTitle);
  const omenText = escapeXmlText(reading.primaryHexagram.omen);
  const judgementHanja = escapeXmlText(reading.primaryHexagram.judgementHanja);

  const hasRelating = reading.relatingHexagram !== null;
  const primarySvgLines = buildHexagramSvgLinesMarkup(
    reading.primaryHexagram.binaryKey,
    reading.movingLineIndices,
    hasRelating ? 150 : 370,
    560,
    hasRelating ? 260 : 340,
    18,
    16,
    barDefault,
    gold,
  );

  const relatingSvgMarkup =
    reading.relatingHexagram !== null
      ? `
      <text x="540" y="665" text-anchor="middle" fill="${gold}" font-size="38" font-weight="700" font-family="'Noto Sans KR', sans-serif">→</text>
      ${buildHexagramSvgLinesMarkup(
        reading.relatingHexagram.binaryKey,
        [],
        640,
        560,
        260,
        18,
        16,
        barDefault,
        gold,
      )}
      <text x="280" y="792" text-anchor="middle" fill="${textMuted}" font-size="22" font-family="'Noto Sans KR', sans-serif">본괘 (현재)</text>
      <text x="770" y="792" text-anchor="middle" fill="${gold}" font-size="22" font-weight="600" font-family="'Noto Sans KR', sans-serif">지괘 → ${escapeXmlText(reading.relatingHexagram.nameKo)}</text>
    `
      : `
      <text x="540" y="792" text-anchor="middle" fill="${textMuted}" font-size="23" font-family="'Noto Sans KR', sans-serif">육효 부동(不動) · 본괘 괘사 중심</text>
    `;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
  <defs>
    <linearGradient id="ichingBg" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0%" stop-color="${bg0}" />
      <stop offset="55%" stop-color="${bg1}" />
      <stop offset="100%" stop-color="${bg0}" />
    </linearGradient>
    <radialGradient id="ichingHalo" cx="50%" cy="28%" r="48%">
      <stop offset="0%" stop-color="${gold}" stop-opacity="0.18" />
      <stop offset="100%" stop-color="${bg0}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#ichingBg)" />
  <rect width="1080" height="1920" fill="url(#ichingHalo)" />
  <rect x="42" y="42" width="996" height="1836" rx="44" fill="none" stroke="${border}" stroke-width="2" />

  <text x="540" y="138" text-anchor="middle" fill="${gold}" font-size="25" font-weight="600" letter-spacing="6" font-family="'Noto Sans KR', sans-serif">청명각 · 주역 육효 부적 카드</text>

  <rect x="380" y="180" width="320" height="48" rx="24" fill="${goldSoft}" stroke="${border}" />
  <text x="540" y="212" text-anchor="middle" fill="${gold}" font-size="22" font-weight="700" font-family="'Noto Sans KR', sans-serif">${catLabel} · ${omenText}</text>

  ${questionLines
    .map(
      (line, idx) =>
        `<text x="540" y="${290 + idx * 44}" text-anchor="middle" fill="${textSecondary}" font-size="30" font-weight="500" font-family="'Noto Sans KR', sans-serif">${escapeXmlText(line)}</text>`,
    )
    .join('\n')}

  <text x="540" y="438" text-anchor="middle" fill="${textPrimary}" font-size="56" font-weight="700" font-family="'Noto Serif KR', serif">${primaryName}</text>
  <text x="540" y="494" text-anchor="middle" fill="${gold}" font-size="28" font-weight="600" font-family="'Noto Sans KR', sans-serif">${primaryKeyword}</text>

  <rect x="92" y="528" width="896" height="304" rx="28" fill="${surface}" stroke="${border}" stroke-width="1.5" />
  ${primarySvgLines}
  ${relatingSvgMarkup}

  <rect x="92" y="870" width="896" height="114" rx="24" fill="${goldSoft}" stroke="${border}" />
  <text x="540" y="920" text-anchor="middle" fill="${gold}" font-size="24" font-weight="700" font-family="'Noto Serif KR', serif">${judgementHanja}</text>
  <text x="540" y="960" text-anchor="middle" fill="${textSecondary}" font-size="22" font-family="'Noto Sans KR', sans-serif">${ruleTitle}</text>

  <rect x="92" y="1020" width="896" height="370" rx="28" fill="${surface}" stroke="${border}" stroke-width="1.5" />
  <text x="140" y="1084" fill="${gold}" font-size="24" font-weight="700" font-family="'Noto Sans KR', sans-serif">주희(朱熹) 핵심 점단 해답</text>
  ${focusLines
    .map(
      (line, idx) =>
        `<text x="140" y="${1146 + idx * 52}" fill="${textPrimary}" font-size="29" font-family="'Noto Sans KR', sans-serif">${escapeXmlText(line)}</text>`,
    )
    .join('\n')}

  <rect x="92" y="1426" width="896" height="236" rx="28" fill="${surface}" stroke="${border}" stroke-width="1.5" />
  <text x="140" y="1488" fill="${gold}" font-size="23" font-weight="700" font-family="'Noto Sans KR', sans-serif">대상전(大象傳) · 삶의 자세</text>
  ${imageLines
    .map(
      (line, idx) =>
        `<text x="140" y="${1548 + idx * 50}" fill="${textSecondary}" font-size="27" font-family="'Noto Sans KR', sans-serif">${escapeXmlText(line)}</text>`,
    )
    .join('\n')}

  <text x="540" y="1760" text-anchor="middle" fill="${textMuted}" font-size="22" font-family="'Noto Sans KR', sans-serif">호괘(속사정): ${escapeXmlText(reading.nuclearHexagram.nameKo)} · 착괘(반대 관점): ${escapeXmlText(reading.oppositeHexagram.nameKo)}</text>
  <text x="540" y="1826" text-anchor="middle" fill="${textSecondary}" font-size="23" font-family="'Noto Sans KR', sans-serif">청명각(淸明閣) 무료 주역 64괘 점단 · 기기 내 안전 풀이</text>
</svg>`;
}

async function downloadIChingTalismanPng(
  reading: IChingReading,
  themeMode: 'obsidian' | 'hanji',
): Promise<'png' | 'svg'> {
  const svgMarkup = generateIChingTalismanSvg(reading, themeMode);
  const safeBase = `cheongmyeong-iching-${reading.primaryHexagram.number}`;

  const triggerDownload = (href: string, filename: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  let blobUrl = '';
  try {
    const svgBlob = new Blob([svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    blobUrl = URL.createObjectURL(svgBlob);
    const img = new window.Image();

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('SVG raster load failed'));
      img.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.drawImage(img, 0, 0, 1080, 1920);
    const pngUrl = canvas.toDataURL('image/png');
    triggerDownload(pngUrl, `${safeBase}-talisman.png`);
    return 'png';
  } catch {
    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      svgMarkup,
    )}`;
    triggerDownload(svgUrl, `${safeBase}-talisman.svg`);
    return 'svg';
  } finally {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  }
}

interface HexagramVectorDiagramProps {
  hexagram: HexagramEntry;
  rawLines?: readonly YaoValue[];
  highlightIndices?: readonly number[];
  size?: 'md' | 'sm';
}

function HexagramVectorDiagram({
  hexagram,
  rawLines,
  highlightIndices,
  size = 'md',
}: HexagramVectorDiagramProps) {
  const highlightSet = useMemo(() => {
    if (highlightIndices) return new Set(highlightIndices);
    if (!rawLines) return new Set<number>();
    const s = new Set<number>();
    rawLines.forEach((v, idx) => {
      if (v === 6 || v === 9) s.add(idx);
    });
    return s;
  }, [highlightIndices, rawLines]);

  const width = size === 'sm' ? 96 : 154;
  const height = size === 'sm' ? 76 : 124;
  const barWidth = size === 'sm' ? 76 : 104;
  const barX =
    size === 'sm'
      ? 10
      : rawLines
        ? 14
        : Math.round((width - barWidth) / 2);
  const barHeight = size === 'sm' ? 7 : 11;
  const rowGap = size === 'sm' ? 5 : 9;
  const yStart = size === 'sm' ? 6 : 8;
  const splitGap = size === 'sm' ? 10 : 14;
  const segW = (barWidth - splitGap) / 2;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={size === 'sm' ? 'h-[76px] w-[96px]' : 'h-[124px] w-[154px]'}
      role="img"
      aria-label={`${hexagram.nameKo}(${hexagram.nameHanja}) 6효 괘상`}
    >
      {[5, 4, 3, 2, 1, 0].map((lineIndex, row) => {
        const isYang = hexagram.binaryKey[lineIndex] === '1';
        const rawVal = rawLines?.[lineIndex];
        const isMoving = highlightSet.has(lineIndex);
        const y = yStart + row * (barHeight + rowGap);
        const fill = isMoving
          ? rawLines
            ? rawVal === 6
              ? 'var(--color-fire)'
              : 'var(--accent-gold)'
            : 'var(--color-wood)'
          : 'var(--text-primary)';

        return (
          <g key={lineIndex}>
            {isYang ? (
              <rect
                x={barX}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={barHeight / 2}
                fill={fill}
              />
            ) : (
              <>
                <rect
                  x={barX}
                  y={y}
                  width={segW}
                  height={barHeight}
                  rx={barHeight / 2}
                  fill={fill}
                />
                <rect
                  x={barX + barWidth - segW}
                  y={y}
                  width={segW}
                  height={barHeight}
                  rx={barHeight / 2}
                  fill={fill}
                />
              </>
            )}

            {size === 'md' && Boolean(rawLines) && isMoving && (
              <g>
                {rawVal === 6 ? (
                  <path
                    d={`M${barX + barWidth + 13} ${y + 1.5} L${barX + barWidth + 22} ${y + barHeight - 1.5} M${barX + barWidth + 22} ${y + 1.5} L${barX + barWidth + 13} ${y + barHeight - 1.5}`}
                    stroke="var(--color-fire)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                ) : (
                  <circle
                    cx={barX + barWidth + 17.5}
                    cy={y + barHeight / 2}
                    r={4.5}
                    fill="none"
                    stroke="var(--accent-gold)"
                    strokeWidth="2.2"
                  />
                )}
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

interface BrassCoinProps {
  face: 0 | 1; // 1 = 앞면(陽·3), 0 = 뒷면(陰·2)
  spinning: boolean;
  delayIndex: number;
}

function BrassCoin({ face, spinning, delayIndex }: BrassCoinProps) {
  return (
    <motion.div
      animate={
        spinning
          ? {
              rotateY: [0, 360, 720],
              y: [0, -14, 0],
              scale: [1, 1.08, 1],
            }
          : { rotateY: 0, y: 0, scale: 1 }
      }
      transition={{
        duration: 0.48,
        delay: delayIndex * 0.05,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 shadow-md sm:h-[72px] sm:w-[72px]"
      style={{
        background:
          face === 1
            ? 'radial-gradient(circle at 32% 30%, color-mix(in srgb, var(--accent-gold) 44%, var(--surface-2)), color-mix(in srgb, var(--accent-gold) 18%, var(--surface-1)))'
            : 'radial-gradient(circle at 32% 30%, var(--surface-2), var(--surface-1))',
        borderColor:
          face === 1 ? 'var(--accent-gold)' : 'var(--border-strong)',
      }}
      aria-label={face === 1 ? '앞면 양(3점)' : '뒷면 음(2점)'}
    >
      {/* Inner square coin hole inspired by 조선 상평통보 */}
      <span
        className="flex h-5 w-5 items-center justify-center rounded-[3px] border text-[10px] font-bold"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor:
            face === 1
              ? 'color-mix(in srgb, var(--accent-gold) 65%, transparent)'
              : 'var(--border-subtle)',
          color: face === 1 ? 'var(--accent-gold)' : 'var(--text-muted)',
        }}
      >
        {face === 1 ? '陽' : '陰'}
      </span>
      <span
        className="pointer-events-none absolute top-1 text-[9px] font-bold"
        style={{ color: face === 1 ? 'var(--accent-gold)' : 'var(--text-muted)' }}
      >
        {face === 1 ? '앞 · 3' : '뒤 · 2'}
      </span>
      <span
        className="pointer-events-none absolute bottom-1 text-[9px] font-medium"
        style={{ color: 'var(--text-muted)' }}
      >
        {face === 1 ? '字' : '背'}
      </span>
    </motion.div>
  );
}

export function IChingView({
  initialReading = null,
  onSwitchMode,
}: IChingViewProps) {
  const [category, setCategory] = useState<IChingCategory>(
    initialReading?.category ?? 'decision',
  );
  const [question, setQuestion] = useState<string>(
    initialReading?.question ?? '',
  );
  const [method, setMethod] = useState<IChingMethod>(
    initialReading?.method ?? 'coin',
  );

  // Coin toss incremental state (bottom index 0 .. top index 5)
  const [drawnLines, setDrawnLines] = useState<YaoValue[]>(() =>
    initialReading ? [...initialReading.rawLines] : [],
  );
  const [lastCoins, setLastCoins] = useState<[0 | 1, 0 | 1, 0 | 1]>([1, 0, 1]);
  const [isSpinning, setIsSpinning] = useState(false);
  const spinTimerRef = useRef<number | null>(null);

  // Meihua lucky number state
  const [seedInput, setSeedInput] = useState<string>('');

  // Current reading & UI state
  const [reading, setReading] = useState<IChingReading | null>(initialReading);
  const [expandedLineIndices, setExpandedLineIndices] = useState<Set<number>>(
    () =>
      new Set(
        initialReading
          ? initialReading.movingLineIndices.length > 0
            ? initialReading.movingLineIndices
            : [0]
          : [],
      ),
  );
  const [history, setHistory] = useState<StoredIChingHistoryItem[]>(() => {
    const stored = safeStorageGet(HISTORY_STORAGE_KEY, isValidHistoryArray);
    return stored ?? [];
  });
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savingCard, setSavingCard] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!initialReading) return;
    setReading(initialReading);
    setCategory(initialReading.category);
    setQuestion(initialReading.question);
    setMethod(initialReading.method);
    setDrawnLines([...initialReading.rawLines]);
    setExpandedLineIndices(
      new Set(
        initialReading.movingLineIndices.length > 0
          ? initialReading.movingLineIndices
          : [0],
      ),
    );
  }, [initialReading]);

  const recordHistory = useCallback((nextReading: IChingReading) => {
    const token = encodeIChingShare(nextReading);
    const entry: StoredIChingHistoryItem = {
      token,
      primaryNumber: nextReading.primaryHexagram.number,
      primaryNameKo: nextReading.primaryHexagram.nameKo,
      primaryNameHanja: nextReading.primaryHexagram.nameHanja,
      unicodeSymbol: nextReading.primaryHexagram.unicodeSymbol,
      category: nextReading.category,
      question: nextReading.question,
      method: nextReading.method,
      omen: nextReading.primaryHexagram.omen,
      createdAt: nextReading.createdAt,
    };

    setHistory((prev) => {
      const merged = [
        entry,
        ...prev.filter((item) => item.token !== entry.token),
      ].slice(0, MAX_HISTORY_ITEMS);
      safeStorageSet(HISTORY_STORAGE_KEY, merged);
      return merged;
    });
  }, []);

  const commitReading = useCallback(
    (nextReading: IChingReading) => {
      setReading(nextReading);
      setExpandedLineIndices(
        new Set(
          nextReading.movingLineIndices.length > 0
            ? nextReading.movingLineIndices
            : [0],
        ),
      );
      setStatusMessage(null);
      setCopiedLink(false);
      recordHistory(nextReading);
    },
    [recordHistory],
  );

  const handleTossSingleLine = () => {
    if (isSpinning || drawnLines.length >= 6) return;
    const result = tossThreeCoins();
    setLastCoins(result.coins);
    setIsSpinning(true);

    const nextLines = [...drawnLines, result.value];
    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
    }
    spinTimerRef.current = window.setTimeout(() => {
      spinTimerRef.current = null;
      setIsSpinning(false);
      setDrawnLines(nextLines);
      if (nextLines.length === 6) {
        const tuple = nextLines as [
          YaoValue,
          YaoValue,
          YaoValue,
          YaoValue,
          YaoValue,
          YaoValue,
        ];
        const nextReading = castIChingFromLines(tuple, {
          method: 'coin',
          category,
          question: sanitizeUserText(question, 80),
        });
        commitReading(nextReading);
      }
    }, 340);
  };

  const handleInstantCastAllSix = () => {
    if (isSpinning) return;
    const remaining = 6 - drawnLines.length;
    const allLines =
      remaining === 6
        ? castAllSixLines()
        : ([
            ...drawnLines,
            ...Array.from({ length: remaining }, () => tossThreeCoins().value),
          ] as [YaoValue, YaoValue, YaoValue, YaoValue, YaoValue, YaoValue]);

    setLastCoins(tossThreeCoins().coins);
    setDrawnLines(allLines);
    const nextReading = castIChingFromLines(allLines, {
      method: 'coin',
      category,
      question: sanitizeUserText(question, 80),
    });
    commitReading(nextReading);
  };

  const handleCastMeihua = () => {
    const parsedSeed = seedInput.trim() ? Number(seedInput.trim()) : undefined;
    const safeSeed =
      typeof parsedSeed === 'number' &&
      Number.isFinite(parsedSeed) &&
      parsedSeed >= 1 &&
      parsedSeed <= 999
        ? Math.round(parsedSeed)
        : undefined;

    const nextReading = castMeihuaDivination({
      question: sanitizeUserText(question, 80),
      category,
      date: new Date(),
      seedNumber: safeSeed,
    });
    commitReading(nextReading);
  };

  const handleResetCasting = () => {
    setDrawnLines([]);
    setReading(null);
    setStatusMessage(null);
    setCopiedLink(false);
  };

  const handleCopyShareLink = async () => {
    if (!reading) return;
    const url = buildIChingShareUrl(reading);
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedLink(true);
      setStatusMessage('무료 주역점 링크가 클립보드에 복사되었습니다.');
      window.setTimeout(() => setCopiedLink(false), 2400);
    } else {
      setStatusMessage('복사에 실패했습니다. 주소창 또는 브라우저 권한을 확인해 주세요.');
    }
  };

  const handleDownloadTalisman = async () => {
    if (!reading || savingCard) return;
    setSavingCard(true);
    try {
      const currentTheme =
        typeof document !== 'undefined' &&
        document.documentElement.dataset.theme === 'hanji'
          ? 'hanji'
          : 'obsidian';
      const kind = await downloadIChingTalismanPng(reading, currentTheme);
      setStatusMessage(
        kind === 'png'
          ? '9:16 괘상 부적 카드(PNG)가 저장되었습니다.'
          : '9:16 괘상 부적 카드(SVG)가 저장되었습니다.',
      );
    } finally {
      setSavingCard(false);
    }
  };

  const handleOpenHistoryItem = (item: StoredIChingHistoryItem) => {
    const decoded = decodeIChingShare(item.token);
    if (!decoded) return;
    setCategory(decoded.category);
    setQuestion(decoded.question);
    setMethod(decoded.method);
    setDrawnLines([...decoded.rawLines]);
    setReading(decoded);
    setExpandedLineIndices(
      new Set(
        decoded.movingLineIndices.length > 0 ? decoded.movingLineIndices : [0],
      ),
    );
    setHistoryOpen(false);
    setStatusMessage(null);
  };

  const handleClearHistory = () => {
    setHistory([]);
    safeStorageSet(HISTORY_STORAGE_KEY, []);
  };

  const toggleLineAccordion = (idx: number) => {
    setExpandedLineIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const toggleExpandAllLines = () => {
    if (expandedLineIndices.size === 6) {
      setExpandedLineIndices(new Set());
    } else {
      setExpandedLineIndices(new Set([0, 1, 2, 3, 4, 5]));
    }
  };

  const nowPreview = useMemo(() => formatDateTimeKo(Date.now()), []);

  const currentDomainCards = useMemo(() => {
    if (!reading) return [];
    const primary = reading.primaryHexagram;
    return [
      {
        key: 'love' as const,
        title: '연애 · 인연',
        icon: Heart,
        text: primary.domains.love,
        active:
          reading.category === 'love' || reading.category === 'relationship',
      },
      {
        key: 'career' as const,
        title: '일 · 커리어',
        icon: Briefcase,
        text: primary.domains.career,
        active: reading.category === 'career',
      },
      {
        key: 'wealth' as const,
        title: '재물 · 투자',
        icon: Wallet,
        text: primary.domains.wealth,
        active: reading.category === 'wealth',
      },
      {
        key: 'decision' as const,
        title: '결정의 지혜',
        icon: Compass,
        text: primary.domains.decision,
        active:
          reading.category === 'decision' || reading.category === 'general',
      },
    ];
  }, [reading]);

  return (
    <section
      className="mx-auto w-full max-w-4xl space-y-5 overflow-x-clip px-3 py-4 sm:px-6 sm:py-6"
      aria-label="주역 64괘 육효 점단"
    >
      {/* Hero & Question Composer */}
      <div className="apple-card p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                color: 'var(--accent-gold)',
              }}
            >
              <Sparkles className="h-3 w-3" />
              문왕 64괘 · 주희 《역학계몽》 변효 점단
            </div>
            <h1 className="mt-2 font-serif-kr text-xl font-bold tracking-tight sm:text-2xl">
              주역(周易) 육효 점단
            </h1>
            <p className="mt-1 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              마음속 갈림길을 한 문장으로 적고, 3엽전 여섯 번의 울림이나 매화역수로 지금의 괘상을 펼쳐 보세요.
            </p>
          </div>

          {onSwitchMode && (
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSwitchMode('saju')}
                className="inline-flex min-h-[34px] items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                정통사주
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('tojeong')}
                className="inline-flex min-h-[34px] items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                토정비결
              </button>
            </div>
          )}
        </div>

        {/* Category Pills */}
        <div className="mt-5">
          <span
            className="block text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            질문 주제 선택
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5 sm:gap-2">
            {CATEGORY_ORDER.map((catKey) => {
              const meta = ICHING_CATEGORY_META[catKey];
              const Icon = getCategoryIcon(catKey);
              const selected = category === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setCategory(catKey)}
                  aria-pressed={selected}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: selected
                      ? 'var(--accent-gold-soft)'
                      : 'var(--surface-1)',
                    borderColor: selected
                      ? 'var(--accent-gold)'
                      : 'var(--border-subtle)',
                    color: selected
                      ? 'var(--accent-gold)'
                      : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sanitized Question Input */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="iching-question-input"
              className="text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              품고 있는 질문 (선택 · 최대 80자)
            </label>
            <span
              className="tabular-nums text-[11px]"
              style={{ color: 'var(--text-muted)' }}
            >
              {question.length}/80
            </span>
          </div>

          <div className="relative mt-1.5">
            <input
              id="iching-question-input"
              type="text"
              value={question}
              maxLength={80}
              onChange={(e) => setQuestion(sanitizeInputWhileTyping(e.target.value))}
              placeholder={ICHING_CATEGORY_META[category].promptPlaceholder}
              className="w-full rounded-2xl border px-3.5 py-2.5 pr-16 text-sm transition-colors"
              style={{
                backgroundColor: 'var(--surface-1)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {question.length > 0 && (
              <button
                type="button"
                onClick={() => setQuestion('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  color: 'var(--text-muted)',
                }}
              >
                지우기
              </button>
            )}
          </div>

          <p
            className="mt-2 flex items-center gap-1.5 text-[11px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-wood)' }} />
            <span>질문 내용은 서버로 전송되지 않고 기기 내에서만 안전하게 풀이됩니다</span>
          </p>
        </div>

        {/* Method Tabs */}
        <div className="mt-5">
          <div
            className="grid grid-cols-1 gap-1.5 rounded-2xl border p-1 sm:grid-cols-2"
            style={{
              backgroundColor: 'var(--surface-1)',
              borderColor: 'var(--border-subtle)',
            }}
            role="tablist"
            aria-label="점단 방식 선택"
          >
            {(
              [
                {
                  id: 'coin' as const,
                  title: '① 정통 3엽전 6효 점치기',
                  sub: '초효부터 상효까지 직접 엽전 던지기',
                },
                {
                  id: 'meihua' as const,
                  title: '② 매화역수 시간·숫자 점',
                  sub: '지금 시각과 직관의 숫자로 즉시 입괘',
                },
              ] as const
            ).map((tab) => {
              const active = method === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMethod(tab.id)}
                  className="relative flex min-h-[48px] flex-col items-start justify-center rounded-xl px-3.5 py-2 text-left transition-colors"
                  style={{
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="iching-method-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-xl border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--accent-gold)',
                        boxShadow: 'var(--shadow-card)',
                      }}
                    />
                  )}
                  <span className="relative z-10 text-xs font-bold sm:text-sm">
                    {tab.title}
                  </span>
                  <span
                    className="relative z-10 text-[11px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {tab.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Method Interactive Stage */}
        <div className="mt-4">
          {method === 'coin' ? (
            <div
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: 'var(--surface-1)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12">
                {/* Brass Coin Tray */}
                <div className="flex flex-col items-center gap-3 md:col-span-7">
                  <div className="flex items-center justify-center gap-3 sm:gap-4">
                    {lastCoins.map((face, idx) => (
                      <BrassCoin
                        key={idx}
                        face={face}
                        spinning={isSpinning}
                        delayIndex={idx}
                      />
                    ))}
                  </div>

                  <p className="text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {drawnLines.length < 6 ? (
                      <>
                        다음 순서:{' '}
                        <strong style={{ color: 'var(--accent-gold)' }}>
                          {LINE_STAGE_LABELS[drawnLines.length]}
                        </strong>{' '}
                        (아래에서 위로 6번 쌓아 올립니다)
                      </>
                    ) : (
                      <span style={{ color: 'var(--color-wood)' }}>
                        여섯 효가 모두 완성되었습니다. 아래에서 풀이를 확인하거나 새로 점쳐 보세요.
                      </span>
                    )}
                  </p>

                  <div className="flex w-full flex-wrap items-center justify-center gap-2">
                    {drawnLines.length < 6 ? (
                      <>
                        <button
                          type="button"
                          onClick={handleTossSingleLine}
                          disabled={isSpinning}
                          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-transform active:scale-[0.98] disabled:opacity-60 sm:text-sm"
                          style={{
                            backgroundColor: 'var(--accent-gold)',
                            color: 'var(--accent-gold-ink)',
                          }}
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {isSpinning
                              ? '엽전 던지는 중...'
                              : `엽전 던지기 (${drawnLines.length + 1}/6)`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleInstantCastAllSix}
                          disabled={isSpinning}
                          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors hover:opacity-90 disabled:opacity-60 sm:text-sm"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          6효 한 번에 펼치기
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResetCasting}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold transition-transform active:scale-[0.98] sm:text-sm"
                        style={{
                          backgroundColor: 'var(--accent-gold)',
                          color: 'var(--accent-gold-ink)',
                        }}
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>새로 6효 점치기</span>
                      </button>
                    )}

                    {drawnLines.length > 0 && drawnLines.length < 6 && (
                      <button
                        type="button"
                        onClick={handleResetCasting}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        초기화
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Bottom-to-Top Drawn Lines Stack */}
                <div
                  className="rounded-xl border p-3 md:col-span-5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
                    <span style={{ color: 'var(--text-muted)' }}>쌓이는 육효 (위 상효 ← 아래 초효)</span>
                    <span className="tabular-nums" style={{ color: 'var(--accent-gold)' }}>
                      {drawnLines.length}/6
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {[5, 4, 3, 2, 1, 0].map((idx) => {
                      const val = drawnLines[idx];
                      const meta = val ? getYaoNameBadge(val) : null;
                      return (
                        <div
                          key={idx}
                          className="flex h-7 items-center justify-between gap-2 rounded-lg px-2 text-[11px]"
                          style={{
                            backgroundColor: val
                              ? meta?.isMoving
                                ? 'var(--accent-gold-soft)'
                                : 'var(--surface-1)'
                              : 'transparent',
                            border: '1px dashed var(--border-subtle)',
                          }}
                        >
                          <span
                            className="w-10 shrink-0 font-medium"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {idx === 0
                              ? '초효'
                              : idx === 5
                                ? '상효'
                                : `${idx + 1}효`}
                          </span>

                          <div className="flex flex-1 items-center justify-center">
                            {meta ? (
                              meta.isYang ? (
                                <span
                                  className="h-1.5 w-20 rounded-full"
                                  style={{
                                    backgroundColor: meta.isMoving
                                      ? 'var(--accent-gold)'
                                      : 'var(--text-primary)',
                                  }}
                                />
                              ) : (
                                <span className="flex w-20 items-center justify-between">
                                  <span
                                    className="h-1.5 w-[35px] rounded-full"
                                    style={{
                                      backgroundColor: meta.isMoving
                                        ? 'var(--color-fire)'
                                        : 'var(--text-primary)',
                                    }}
                                  />
                                  <span
                                    className="h-1.5 w-[35px] rounded-full"
                                    style={{
                                      backgroundColor: meta.isMoving
                                        ? 'var(--color-fire)'
                                        : 'var(--text-primary)',
                                    }}
                                  />
                                </span>
                              )
                            ) : (
                              <span
                                className="text-[10px]"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                대기 중
                              </span>
                            )}
                          </div>

                          <span
                            className="w-16 shrink-0 text-right font-semibold"
                            style={{
                              color: meta?.isMoving
                                ? val === 6
                                  ? 'var(--color-fire)'
                                  : 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                            }}
                          >
                            {meta ? `${meta.title.split(' ')[0]} ${meta.marker}` : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: 'var(--surface-1)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <div
                    className="flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Clock className="h-3.5 w-3.5" style={{ color: 'var(--accent-gold)' }} />
                    <span>현재 천시(天時) 기준</span>
                  </div>
                  <div
                    className="mt-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {nowPreview} · 소강절 매화역수 입괘
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="iching-meihua-seed"
                      className="block text-xs font-semibold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      떠오르는 숫자 (선택 · 1~999)
                    </label>
                    <button
                      type="button"
                      onClick={() => setSeedInput(String(secureRandomInt(1, 999)))}
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--accent-gold)' }}
                    >
                      무작위 뽑기
                    </button>
                  </div>
                  <input
                    id="iching-meihua-seed"
                    type="number"
                    min={1}
                    max={999}
                    inputMode="numeric"
                    value={seedInput}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9]/g, '').slice(0, 3);
                      setSeedInput(v);
                    }}
                    placeholder="비우면 시각+질문으로 입괘"
                    className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="button"
                    onClick={handleCastMeihua}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-transform active:scale-[0.98] sm:text-sm"
                    style={{
                      backgroundColor: 'var(--accent-gold)',
                      color: 'var(--accent-gold-ink)',
                    }}
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>매화역수 입괘</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reading Result Presentation */}
      <AnimatePresence mode="wait">
        {reading && (
          <motion.div
            key={`${reading.primaryHexagram.number}-${reading.rawLines.join('')}-${reading.createdAt}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
            className="space-y-4"
          >
            {/* 1. Monumental 본괘 → 지괘 Transition Card */}
            <div className="apple-card p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    {ICHING_CATEGORY_META[reading.category].label}
                  </span>
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      borderColor: getOmenColorVar(reading.primaryHexagram.omen),
                      color: getOmenColorVar(reading.primaryHexagram.omen),
                    }}
                  >
                    {reading.overallTone}
                  </span>
                </div>
                <span
                  className="tabular-nums text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {reading.method === 'coin' ? '정통 3엽전법' : '매화역수'} ·{' '}
                  {formatDateTimeKo(reading.createdAt)}
                </span>
              </div>

              {reading.question && (
                <p
                  className="mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium sm:text-sm"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span style={{ color: 'var(--accent-gold)' }}>질문 · </span>
                  {reading.question}
                </p>
              )}

              <div className="mt-4 grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_auto_1fr]">
                {/* 본괘 (Primary Hexagram) */}
                <div
                  className="flex min-w-0 flex-col justify-between rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-bold tracking-wider"
                        style={{ color: 'var(--accent-gold)' }}
                      >
                        본괘(本卦) · 현재 상황
                      </span>
                      <span
                        className="tabular-nums text-xs font-semibold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        제{reading.primaryHexagram.number}괘
                      </span>
                    </div>

                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl leading-none" aria-hidden="true">
                        {reading.primaryHexagram.unicodeSymbol}
                      </span>
                      <h2 className="font-serif-kr text-xl font-bold sm:text-2xl">
                        {reading.primaryHexagram.nameKo}
                      </h2>
                      <span
                        className="font-serif-kr text-sm"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {reading.primaryHexagram.nameHanja}
                      </span>
                    </div>

                    <p
                      className="mt-1 text-xs font-semibold"
                      style={{ color: 'var(--accent-gold)' }}
                    >
                      {reading.primaryHexagram.coreKeyword}
                    </p>
                  </div>

                  <div className="my-4 flex flex-col items-center">
                    <HexagramVectorDiagram
                      hexagram={reading.primaryHexagram}
                      rawLines={reading.rawLines}
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px]">
                      <span
                        className="rounded-full px-2 py-0.5"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        상괘 {TRIGRAM_META[reading.primaryHexagram.upperTrigram].symbol}{' '}
                        {TRIGRAM_META[reading.primaryHexagram.upperTrigram].nameKo}(
                        {TRIGRAM_META[reading.primaryHexagram.upperTrigram].natureKo})
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        하괘 {TRIGRAM_META[reading.primaryHexagram.lowerTrigram].symbol}{' '}
                        {TRIGRAM_META[reading.primaryHexagram.lowerTrigram].nameKo}(
                        {TRIGRAM_META[reading.primaryHexagram.lowerTrigram].natureKo})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    <span>○ 9 노양(양→음 변효)</span>
                    <span>✕ 6 노음(음→양 변효)</span>
                  </div>
                </div>

                {/* Transition Arrow */}
                <div className="flex items-center justify-center py-1 md:px-1">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-full border"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      borderColor: 'var(--accent-gold)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <ArrowDown className="h-4 w-4 md:hidden" />
                    <ArrowRight className="hidden h-4 w-4 md:block" />
                  </div>
                </div>

                {/* 지괘 (Relating Hexagram) or Stationary Notice */}
                <div
                  className="flex min-w-0 flex-col justify-between rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {reading.relatingHexagram ? (
                    <>
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[11px] font-bold tracking-wider"
                            style={{ color: 'var(--color-wood)' }}
                          >
                            지괘(之卦) · 변화의 방향
                          </span>
                          <span
                            className="tabular-nums text-xs font-semibold"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            제{reading.relatingHexagram.number}괘
                          </span>
                        </div>

                        <div className="mt-2 flex items-baseline gap-2">
                          <span className="text-2xl leading-none" aria-hidden="true">
                            {reading.relatingHexagram.unicodeSymbol}
                          </span>
                          <h2 className="font-serif-kr text-xl font-bold sm:text-2xl">
                            {reading.relatingHexagram.nameKo}
                          </h2>
                          <span
                            className="font-serif-kr text-sm"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {reading.relatingHexagram.nameHanja}
                          </span>
                        </div>

                        <p
                          className="mt-1 text-xs font-semibold"
                          style={{ color: 'var(--color-wood)' }}
                        >
                          {reading.relatingHexagram.coreKeyword}
                        </p>
                      </div>

                      <div className="my-4 flex flex-col items-center">
                        <HexagramVectorDiagram
                          hexagram={reading.relatingHexagram}
                          highlightIndices={reading.movingLineIndices}
                        />
                        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px]">
                          <span
                            className="rounded-full px-2 py-0.5"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            상괘 {TRIGRAM_META[reading.relatingHexagram.upperTrigram].symbol}{' '}
                            {TRIGRAM_META[reading.relatingHexagram.upperTrigram].nameKo}(
                            {TRIGRAM_META[reading.relatingHexagram.upperTrigram].natureKo})
                          </span>
                          <span
                            className="rounded-full px-2 py-0.5"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            하괘 {TRIGRAM_META[reading.relatingHexagram.lowerTrigram].symbol}{' '}
                            {TRIGRAM_META[reading.relatingHexagram.lowerTrigram].nameKo}(
                            {TRIGRAM_META[reading.relatingHexagram.lowerTrigram].natureKo})
                          </span>
                        </div>
                      </div>

                      <p className="text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        변효 {reading.movingLineIndices.length}개가 음양 반전되어 향하는 결말
                      </p>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                      <span
                        className="rounded-full px-3 py-1 text-[11px] font-bold"
                        style={{
                          backgroundColor: 'var(--accent-gold-soft)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        육효 부동(六爻 不動)
                      </span>
                      <h3 className="mt-3 font-serif-kr text-base font-bold">
                        변화 없이 고유한 자리에 머무는 괘
                      </h3>
                      <p
                        className="mt-2 max-w-xs text-xs leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        여섯 효 가운데 6(노음)이나 9(노양) 변효가 나오지 않아 지괘로 옮겨가지 않습니다. 지금 본괘의 괘사를 온전한 답으로 삼으세요.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* 호괘 (Nuclear) & 착괘 (Opposite) Compact Strip */}
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div
                  className="flex min-w-0 items-center gap-3 rounded-2xl border p-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="shrink-0">
                    <HexagramVectorDiagram
                      hexagram={reading.nuclearHexagram}
                      size="sm"
                    />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-bold"
                      style={{ color: 'var(--accent-gold)' }}
                    >
                      호괘(互卦) · 숨은 속사정
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5">
                      <span className="font-serif-kr text-sm font-bold">
                        {reading.nuclearHexagram.number}괘{' '}
                        {reading.nuclearHexagram.nameKo}
                      </span>
                      <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {reading.nuclearHexagram.nameHanja}
                      </span>
                    </div>
                    <p
                      className="mt-0.5 text-[11px] leading-snug"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {reading.nuclearHexagram.coreKeyword}
                    </p>
                  </div>
                </div>

                <div
                  className="flex min-w-0 items-center gap-3 rounded-2xl border p-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="shrink-0">
                    <HexagramVectorDiagram
                      hexagram={reading.oppositeHexagram}
                      size="sm"
                    />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-bold"
                      style={{ color: 'var(--color-water)' }}
                    >
                      착괘(錯卦) · 반대 관점
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5">
                      <span className="font-serif-kr text-sm font-bold">
                        {reading.oppositeHexagram.number}괘{' '}
                        {reading.oppositeHexagram.nameKo}
                      </span>
                      <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {reading.oppositeHexagram.nameHanja}
                      </span>
                    </div>
                    <p
                      className="mt-0.5 text-[11px] leading-snug"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {reading.oppositeHexagram.coreKeyword}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Authentic Zhu Xi Focus Reading Highlight Card */}
            <div
              className="apple-card p-4 sm:p-6"
              style={{
                borderColor:
                  'color-mix(in srgb, var(--accent-gold) 45%, var(--border-subtle))',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-gold-soft)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  주희(朱熹) 《역학계몽》 정통 점단 법칙
                </span>
              </div>

              <h3 className="mt-3 font-serif-kr text-lg font-bold sm:text-xl">
                {reading.focusRuleTitle}
              </h3>

              <p
                className="mt-2.5 text-sm leading-relaxed sm:text-[15px]"
                style={{ color: 'var(--text-primary)' }}
              >
                {reading.focusGuidance}
              </p>

              <div
                className="mt-4 rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span
                    className="text-xs font-bold"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    괘사(卦辭) 원문 · {reading.primaryHexagram.nameKo}
                  </span>
                  <span className="font-serif-kr text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {reading.primaryHexagram.judgementHanja}
                  </span>
                </div>
                <p
                  className="mt-2 font-serif-kr text-sm leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {reading.primaryHexagram.judgementKo}
                </p>
                <p
                  className="mt-2 border-t pt-2 text-xs leading-relaxed"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <strong style={{ color: 'var(--accent-gold)' }}>대상전(大象傳): </strong>
                  {reading.primaryHexagram.imageKo}
                </p>
              </div>
            </div>

            {/* 3. 6-Line Accordion (Moving Lines Highlighted) */}
            <div className="apple-card p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4" style={{ color: 'var(--accent-gold)' }} />
                  <h3 className="font-serif-kr text-base font-bold sm:text-lg">
                    여섯 효 전체 풀이 (상효 → 초효)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={toggleExpandAllLines}
                  className="rounded-full border px-3 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {expandedLineIndices.size === 6 ? '전체 접기' : '전체 펼치기'}
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {[5, 4, 3, 2, 1, 0].map((idx) => {
                  const rawVal = reading.rawLines[idx];
                  const meta = getYaoNameBadge(rawVal);
                  const posLabel = getLinePositionLabel(idx, meta.isYang);
                  const isOpen = expandedLineIndices.has(idx);
                  const showRelatingReference =
                    (reading.movingLineIndices.length === 4 ||
                      reading.movingLineIndices.length === 5) &&
                    !meta.isMoving &&
                    reading.relatingHexagram !== null;

                  return (
                    <div
                      key={idx}
                      className="overflow-hidden rounded-2xl border transition-colors"
                      style={{
                        backgroundColor: meta.isMoving
                          ? 'color-mix(in srgb, var(--accent-gold-soft) 60%, var(--surface-1))'
                          : 'var(--surface-1)',
                        borderColor: meta.isMoving
                          ? 'var(--accent-gold)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleLineAccordion(idx)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                      >
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="font-serif-kr text-xs font-bold sm:text-sm">
                            {posLabel}
                          </span>
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: meta.isMoving
                                ? 'var(--accent-gold)'
                                : 'var(--bg-elevated)',
                              color: meta.isMoving
                                ? 'var(--accent-gold-ink)'
                                : 'var(--text-muted)',
                            }}
                          >
                            {meta.title} {meta.marker}
                          </span>
                          {showRelatingReference && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{
                                backgroundColor: 'var(--accent-gold-soft)',
                                color: 'var(--color-wood)',
                              }}
                            >
                              주희 지괘 불변효 참고
                            </span>
                          )}
                        </div>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                          style={{ color: 'var(--text-muted)' }}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                          >
                            <div
                              className="border-t px-3.5 py-3 text-xs leading-relaxed sm:text-sm"
                              style={{
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              <p>{reading.primaryHexagram.lines[idx]}</p>
                              {showRelatingReference && reading.relatingHexagram && (
                                <p
                                  className="mt-2 rounded-xl px-3 py-2 text-xs"
                                  style={{
                                    backgroundColor: 'var(--bg-elevated)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  <strong style={{ color: 'var(--color-wood)' }}>
                                    지괘({reading.relatingHexagram.nameKo}) 동일 자리:{' '}
                                  </strong>
                                  {reading.relatingHexagram.lines[idx]}
                                </p>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. 4대 영역 (연애 · 일 · 재물 · 결정) */}
            <div className="apple-card p-4 sm:p-6">
              <h3 className="font-serif-kr text-base font-bold sm:text-lg">
                삶의 네 가지 영역별 풀이
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {currentDomainCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.key}
                      className="rounded-2xl border p-3.5"
                      style={{
                        backgroundColor: card.active
                          ? 'color-mix(in srgb, var(--accent-gold-soft) 55%, var(--surface-1))'
                          : 'var(--surface-1)',
                        borderColor: card.active
                          ? 'var(--accent-gold)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold sm:text-sm">
                          <Icon
                            className="h-4 w-4"
                            style={{
                              color: card.active
                                ? 'var(--accent-gold)'
                                : 'var(--text-muted)',
                            }}
                          />
                          <span>{card.title}</span>
                        </div>
                        {card.active && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-gold)',
                              color: 'var(--accent-gold-ink)',
                            }}
                          >
                            질문 초점
                          </span>
                        )}
                      </div>
                      <p
                        className="mt-2 text-xs leading-relaxed sm:text-[13px]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {card.text}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5. Share & 9:16 Talisman Card Action Bar */}
            <div className="apple-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-transform active:scale-[0.98] sm:text-sm"
                    style={{
                      backgroundColor: 'var(--accent-gold)',
                      color: 'var(--accent-gold-ink)',
                    }}
                  >
                    {copiedLink ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Share2 className="h-4 w-4" />
                    )}
                    <span>
                      {copiedLink ? '링크 복사 완료!' : '무료 주역점 링크 복사'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadTalisman}
                    disabled={savingCard}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors hover:opacity-90 disabled:opacity-60 sm:text-sm"
                    style={{
                      backgroundColor: 'var(--surface-1)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Download className="h-4 w-4" style={{ color: 'var(--accent-gold)' }} />
                    <span>
                      {savingCard ? '카드 생성 중...' : '9:16 괘상 부적 카드 저장'}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleResetCasting}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  새로운 질문 점치기
                </button>
              </div>

              {statusMessage && (
                <p
                  role="status"
                  className="mt-2.5 text-xs font-medium"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  {statusMessage}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Local Recent Divination History (max 10, safe localStorage) */}
      {history.length > 0 && (
        <div className="apple-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setHistoryOpen((prev) => !prev)}
              aria-expanded={historyOpen}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <History className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
              <span className="text-xs font-bold sm:text-sm">
                최근 점괘 기록 ({history.length}/10 · 이 기기에만 저장)
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${
                  historyOpen ? 'rotate-180' : ''
                }`}
                style={{ color: 'var(--text-muted)' }}
              />
            </button>

            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium"
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 className="h-3 w-3" />
              비우기
            </button>
          </div>

          <AnimatePresence initial={false}>
            {historyOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {history.map((item) => (
                    <button
                      key={`${item.token}-${item.createdAt}`}
                      type="button"
                      onClick={() => handleOpenHistoryItem(item)}
                      className="flex min-w-0 items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span aria-hidden="true">{item.unicodeSymbol}</span>
                          <span className="truncate text-xs font-bold">
                            {item.primaryNumber}괘 {item.primaryNameKo}
                          </span>
                          <span
                            className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-gold-soft)',
                              color: 'var(--accent-gold)',
                            }}
                          >
                            {item.omen}
                          </span>
                        </div>
                        <p
                          className="mt-0.5 truncate text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {item.question || ICHING_CATEGORY_META[item.category].label}
                        </p>
                      </div>
                      <span
                        className="shrink-0 tabular-nums text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {formatDateTimeKo(item.createdAt)}
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}

export default IChingView;
