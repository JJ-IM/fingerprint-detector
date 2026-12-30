import type { SelfIP } from "./client-ip";
import type { MultiSourceIPResult } from "./multi-source-analyzer";

/** /api/ip/analyze의 data. null은 "감지 안 됨"이 아니라 "알 수 없음"이다. */
export function buildAnalyzeData(result: MultiSourceIPResult) {
  const { basic, security, extended } = result;
  if (!basic || !security) {
    throw new Error("buildAnalyzeData requires a successful result");
  }

  return {
    // === 기본 정보 ===
    ip: basic.ip,
    country: basic.country || "Unknown",
    countryCode: basic.countryCode,
    continent: basic.continent,
    city: basic.city || "Unknown",
    region: basic.region,
    regionName: basic.region,
    regionCode: basic.regionCode,
    zipCode: basic.zipCode,
    latitude: basic.latitude,
    longitude: basic.longitude,
    timezone: basic.timezone,

    // === 네트워크 정보 ===
    isp: basic.isp || "Unknown",
    organization: basic.organization,
    asn: basic.asn,
    networkType: basic.networkType,
    hostname: basic.hostname,
    ipRange: basic.ipRange,

    // === 위협 감지 ===
    anonymous: security.isAnonymous,
    vpn: security.isVPN,
    proxy: security.isProxy,
    tor: security.isTor,
    relay: security.isRelay,
    hosting: security.isHosting,
    scraper: security.isScraper,
    compromised: security.isCompromised,
    attackHistory: security.hasAttackHistory,

    // === 위험도 분석 ===
    riskScore: security.riskScore,
    confidenceScore: security.confidenceScore,
    riskLevel: security.riskLevel,

    // === 시간 정보 ===
    firstSeen: security.firstSeen,
    lastSeen: security.lastSeen,

    // === 디바이스 추정 ===
    estimatedDevices: security.estimatedDevices,

    // === VPN 운영자 정보 (있는 경우) ===
    operator: security.operator ?? null,

    // === ip-api 확장 필드 ===
    mobile: extended?.mobile ?? null,
    currency: extended?.currency ?? null,
    district: extended?.district ?? null,
    utcOffset: extended?.utcOffset ?? null,
  };
}

export type IPAnalyzeData = ReturnType<typeof buildAnalyzeData>;

export interface IPAnalyzeSuccess {
  success: true;
  /** query: 직접 지정한 IP, visitor: 접속자 IP, local: 로컬 개발 서버라 이 컴퓨터의 공인 IP */
  ipSource: SelfIP["source"] | "query";
  sources: MultiSourceIPResult["sources"];
  meta: MultiSourceIPResult["meta"];
  detections: MultiSourceIPResult["detections"];
  conflicts: MultiSourceIPResult["conflicts"];
  data: IPAnalyzeData;
}

export interface IPAnalyzeFailure {
  success: false;
  error: string;
  hint?: string;
  code?: string;
  sources?: MultiSourceIPResult["sources"];
  data: null;
}

export type IPAnalyzeResponse = IPAnalyzeSuccess | IPAnalyzeFailure;
