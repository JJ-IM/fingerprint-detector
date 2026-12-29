import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// 국기 이모지 변환
export function getFlagEmoji(countryCode: string): string {
  if (!countryCode || countryCode.length !== 2) return "";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

// 라벨 포맷팅
export function formatLabel(label: string): string {
  return label
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

/** WebGL이 돌려주는 Int32Array 같은 형식화 배열도 배열로 다룬다 */
function toList(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
    return Array.from(value as unknown as ArrayLike<unknown>);
  }
  return null;
}

function formatEntry(entry: unknown): string {
  if (entry === null || typeof entry !== "object") return formatValue(entry);
  const { brand, version, name, type } = entry as Record<string, unknown>;
  if (brand) return [brand, version].filter(Boolean).join(" ");
  if (name) return String(name);
  if (type) return String(type);
  return JSON.stringify(entry);
}

// 값 포맷팅
export function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "N/A";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  const list = toList(value);
  if (list) return list.length === 0 ? "Empty" : list.map(formatEntry).join(", ");
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, v]) => `${key}: ${formatValue(v)}`)
      .join(" · ");
  }
  return String(value);
}

/** 객체와 배열 안쪽까지 검색할 수 있는 문자열 */
export function searchableText(value: unknown): string {
  return `${formatValue(value)} ${JSON.stringify(value) ?? ""}`.toLowerCase();
}

const AUTOMATION_NAMES = /headless|phantomjs|selenium|puppeteer|playwright/i;

// 의심스러운 값 체크
export function checkSuspicious(label: string, value: unknown): boolean {
  if (label === "webdriver") return value === true;
  return AUTOMATION_NAMES.test(searchableText(value));
}

/** 정상 브라우저에서도 비어 있거나 없을 수 있어 "누락"으로 세지 않는 항목 */
const OFTEN_EMPTY = new Set([
  "vendor",
  "vendorSub",
  "doNotTrack",
  "userAgentData",
  "deviceMemory",
  "saveData",
  "model",
  "platformVersion",
  "architecture",
  "bitness",
  "formFactors",
  "outputLatency",
  "plugins",
  "mimeTypes",
]);

// 누락된 값 체크
export function checkMissing(key: string, value: unknown): boolean {
  if (OFTEN_EMPTY.has(key)) return false;
  if (value === null || value === undefined || value === "") return true;
  return Array.isArray(value) && value.length === 0;
}

// 언어 포맷팅
export function formatLanguages(languages: string[]): string {
  if (!languages || languages.length === 0) return "N/A";
  return languages.slice(0, 3).join(", ") + (languages.length > 3 ? "..." : "");
}

// 텍스트 자르기
export function truncateText(text: string, maxLength: number): string {
  if (!text) return "N/A";
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

// 속성 개수 카운트
export function countProperties(obj: Record<string, unknown>): number {
  let count = 0;

  function countNested(o: unknown): void {
    if (o && typeof o === "object" && !Array.isArray(o)) {
      for (const value of Object.values(o)) {
        count++;
        countNested(value);
      }
    }
  }

  countNested(obj);
  return count;
}

// 데이터 품질 분석
export function analyzeDataQuality(data: Record<string, unknown>): {
  suspicious: number;
  missing: number;
  total: number;
  score: number;
} {
  let suspicious = 0;
  let missing = 0;
  let total = 0;

  function analyze(obj: Record<string, unknown>): void {
    for (const [key, value] of Object.entries(obj)) {
      total++;
      if (checkSuspicious(key, value)) suspicious++;
      if (checkMissing(key, value)) missing++;

      if (value && typeof value === "object" && !Array.isArray(value)) {
        analyze(value as Record<string, unknown>);
      }
    }
  }

  analyze(data);

  const issues = suspicious + missing;
  const score = total > 0 ? Math.round(((total - issues) / total) * 100) : 0;

  return { suspicious, missing, total, score };
}
