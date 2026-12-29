/**
 * 디버그 로거
 * - 디버그 로그를 파일로 저장 (250MB 제한)
 * - 터미널에는 사용자 요청 로그만 출력
 */

import { LogFile } from "./log-file";

const debugFile = new LogFile("debug.log", 250 * 1024 * 1024);

// 타임스탬프 생성 (ISO 8601, 타임존 생략)
// TZ 환경변수에 따라 시간대 적용 (기본: Asia/Seoul)
export function getTimestamp(): string {
  const tz = process.env.TZ || "Asia/Seoul";
  const now = new Date();

  // 해당 타임존으로 변환
  const formatted = now.toLocaleString("sv-SE", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  // "2025-12-13 17:02:30" -> "2025-12-13T17:02:30"
  return `[${formatted.replace(" ", "T")}]`;
}

/**
 * 디버그 로그 (파일에만 저장, 터미널 출력 안함)
 */
export function debugLog(category: string, message: string): void {
  debugFile.append(`${getTimestamp()} [${category}] ${message}`);
}
