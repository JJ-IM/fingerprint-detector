import FingerprintJS, { type LoadOptions } from "@fingerprintjs/fingerprintjs";
import { runChecks, type CheckResult } from "./checks";
import { FingerprintCollector, type OnCategory } from "./fingerprint";
import { sha256Hex } from "./hash";
import { runProbes, type Probes } from "./probes";
import type { FingerprintData } from "./types";

export interface EnhancedFingerprintResult {
  raw: FingerprintData;
  fingerprintjs: {
    visitorId: string;
    /** FingerprintJS가 플랫폼 종류에 따라 정하는 값. 이 방문을 측정한 결과가 아니다 */
    confidence: number;
  } | null;
  /** 핵심 값 묶음의 SHA-256. 보안 연결이 아니면 계산할 수 없어 null */
  combinedHash: string | null;
  checks: CheckResult[];
  probes: Probes;
  meta: {
    collectedAt: string;
    collectionTimeMs: number;
  };
}

export async function collectFingerprint(
  onCategory?: OnCategory
): Promise<EnhancedFingerprintResult> {
  const startTime = performance.now();
  const [raw, fingerprintjs, probes] = await Promise.all([
    new FingerprintCollector().collect(onCategory),
    getVisitorId(),
    runProbes(),
  ]);

  return {
    raw,
    fingerprintjs,
    combinedHash: await sha256Hex(combineIdentifiers(raw, fingerprintjs?.visitorId)),
    checks: runChecks(raw, probes),
    probes,
    meta: {
      collectedAt: new Date().toISOString(),
      collectionTimeMs: Math.round(performance.now() - startTime),
    },
  };
}

async function getVisitorId(): Promise<EnhancedFingerprintResult["fingerprintjs"]> {
  try {
    // monitoring은 외부 서버로 설치 통계를 보내는 옵션. 타입 정의에는 빠져 있다
    const options: LoadOptions & { monitoring: boolean } = {
      monitoring: false,
      delayFallback: 0,
    };
    const agent = await FingerprintJS.load(options);
    const { visitorId, confidence } = await agent.get();
    return { visitorId, confidence: confidence.score };
  } catch (error) {
    console.error("[Fingerprint] FingerprintJS failed:", error);
    return null;
  }
}

/** 통합 해시에 들어가는 값. 창 크기나 배터리처럼 자주 바뀌는 값은 넣지 않는다. */
export function combineIdentifiers(raw: FingerprintData, visitorId = ""): string {
  const { canvas, webgl, audio, fonts, hardware, screen, timing, navigator } = raw;
  return JSON.stringify([
    visitorId,
    canvas.hash,
    webgl.unmaskedRenderer ?? webgl.renderer,
    audio.audioHash,
    fonts.detectedFonts,
    hardware.hardwareConcurrency,
    hardware.deviceMemory,
    // 휴대폰을 돌려도 같은 값이 나오도록 정렬한다
    [Number(screen.width), Number(screen.height)].sort((a, b) => a - b),
    screen.colorDepth,
    timing.timezone,
    navigator.languages,
    navigator.platform,
  ]);
}
