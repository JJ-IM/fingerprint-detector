import type { IPAnalyzeData } from "./ip-analyze-response";
import type { RiskLevel } from "./ip-types";

/** API가 모를 때 보내는 빈 문자열과 "Unknown"을 null로 바꾼다 */
export const known = (value: string | null | undefined): string | null =>
  value && value !== "Unknown" ? value : null;

export const RISK_LABELS: Record<RiskLevel, string> = {
  low: "낮음",
  medium: "보통",
  high: "높음",
  critical: "매우 높음",
  unknown: "알 수 없음",
};

export function placeText(data: IPAnalyzeData): string | null {
  const parts = [data.city, data.region, data.country].filter(known);
  // 싱가포르처럼 도시와 국가 이름이 같은 곳은 한 번만 쓴다
  return parts.filter((part, i) => parts.indexOf(part) === i).join(", ") || null;
}

export function riskText(data: IPAnalyzeData): string | null {
  return data.riskScore === null
    ? null
    : `${data.riskScore} / 100, ${RISK_LABELS[data.riskLevel]}`;
}

/** 익명화 도구 판정을 한 줄로 요약한다. 하나라도 모르면 "없음"이라고 하지 않는다 */
export function anonymizerText(data: IPAnalyzeData): string | null {
  const tools = [
    ["VPN", data.vpn],
    ["프록시", data.proxy],
    ["Tor", data.tor],
    ["릴레이", data.relay],
  ] as const;
  const found = tools.filter(([, detected]) => detected).map(([name]) => name);
  if (found.length) return `${found.join(", ")} 감지`;
  const unknown = [data.vpn, data.proxy, data.tor].some((d) => d === null);
  return unknown ? null : "VPN, 프록시, Tor 감지되지 않음";
}
