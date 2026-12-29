import type { FingerprintData } from "./types";

/**
 * 사이트가 읽어 간 식별 신호 목록.
 *
 * tier는 "사람마다 얼마나 갈리는가"에 대한 정성적 구분이다. 방문자 통계가 없으므로
 * 고유성 %나 엔트로피 비트 수로 환산하지 않는다.
 */
export type SignalTier = "strong" | "medium" | "weak";

export interface ExposedSignal {
  id: string;
  label: string;
  tier: SignalTier;
  /** 읽지 못했으면 null, undefined 또는 빈 값 */
  value: unknown;
  exposed: boolean;
}

export const TIER_LABELS: Record<SignalTier, { title: string; description: string }> = {
  strong: { title: "잘 구분됨", description: "기기와 설치 구성에 따라 값이 크게 갈립니다" },
  medium: { title: "조합하면 구분됨", description: "혼자서는 흔하지만 여럿을 합치면 좁혀집니다" },
  weak: { title: "거의 같음", description: "대부분의 사람이 비슷한 값을 가집니다" },
};

const has = (value: unknown) =>
  value !== null &&
  value !== undefined &&
  value !== "" &&
  !(Array.isArray(value) && value.length === 0);

export function getExposedSignals(raw: FingerprintData): ExposedSignal[] {
  const { navigator, screen, webgl, canvas, audio, fonts, timing, clientHints } = raw;
  const signals: Array<[string, string, SignalTier, unknown]> = [
    ["canvas", "Canvas 그림", "strong", canvas.hash],
    ["webgl", "그래픽 카드", "strong", webgl.unmaskedRenderer ?? webgl.renderer],
    ["audio", "오디오 처리", "strong", audio.audioHash],
    ["fonts", "설치된 글꼴", "strong", fonts.detectedFonts],
    ["screen", "화면 크기", "medium", screen.width],
    ["userAgent", "브라우저와 버전", "medium", navigator.userAgent],
    ["osVersion", "운영체제 상세 버전", "medium", clientHints.platformVersion],
    ["languages", "언어 목록", "medium", navigator.languages],
    ["timezone", "시간대", "medium", timing.timezone],
    ["cores", "CPU 코어 수", "medium", navigator.hardwareConcurrency],
    ["memory", "메모리 용량", "medium", navigator.deviceMemory],
    ["platform", "운영체제 종류", "weak", navigator.platform],
    ["colorDepth", "색상 심도", "weak", screen.colorDepth],
    ["touch", "터치 지원", "weak", navigator.maxTouchPoints],
  ];
  return signals.map(([id, label, tier, value]) => ({ id, label, tier, value, exposed: has(value) }));
}
