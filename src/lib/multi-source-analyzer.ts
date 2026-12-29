/**
 * 통합 IP 분석기 (Multi-Source IP Analyzer)
 *
 * ProxyCheck.io와 ip-api.com을 병렬로 호출해 병합한다.
 * 한쪽이 실패하면 다른 쪽 결과만으로 답한다. 병합 규칙은 ip-merge.ts에 있다.
 */

import { ProxyCheckAnalyzer } from "./ip-analyzer";
import { IpApiAnalyzer, type IpApiDetections } from "./ip-api-analyzer";
import { debugLog } from "./debug-logger";
import {
  findSourceConflicts,
  mergeBasicInfo,
  mergeSecurityInfo,
  securityFromIpApi,
  type SourceConflict,
} from "./ip-merge";
import type { IPBasicInfo, IPSecurityInfo } from "./ip-types";

interface SourceStatus {
  success: boolean;
  error?: string;
}

export interface MultiSourceIPResult {
  success: boolean;
  basic: IPBasicInfo | null;
  security: IPSecurityInfo | null;

  sources: {
    proxycheck: SourceStatus;
    ipApi: SourceStatus;
  };

  /** 병합 전에 각 소스가 실제로 답한 감지 값 */
  detections: {
    proxycheck: IPSecurityInfo | null;
    ipApi: IpApiDetections | null;
  };
  conflicts: SourceConflict[];

  meta: {
    primarySource: "proxycheck.io" | "ip-api.com" | "merged";
    mergedAt: string;
    /** 이번 요청에서 외부 API를 부르지 않고 저장된 결과를 썼는지 */
    cached: boolean;
    responseTime: {
      proxycheck: number | null;
      ipApi: number | null;
      total: number;
    };
  };

  // ip-api 전용 필드
  extended?: {
    mobile?: boolean;
    currency?: string;
    district?: string;
    utcOffset?: number;
  };

  error?: {
    code: string;
    message: string;
    hint?: string;
  };
}

const API_TIMEOUT = 3000;

const CACHE_TTL = 10 * 60_000;
/** 한 소스가 실패한 결과는 금방 다시 시도하도록 짧게 둔다 */
const PARTIAL_CACHE_TTL = 30_000;
const CACHE_MAX_ENTRIES = 500;

const cache = new Map<string, { result: MultiSourceIPResult; expires: number }>();
const inFlight = new Map<string, Promise<MultiSourceIPResult>>();

async function timed<T>(name: string, run: (signal: AbortSignal) => Promise<T>) {
  const start = Date.now();
  const result = await run(AbortSignal.timeout(API_TIMEOUT));
  const time = Date.now() - start;
  debugLog("MultiSource", `${name} completed in ${time}ms`);
  return { result, time };
}

export class MultiSourceIPAnalyzer {
  private proxyCheckAnalyzer = new ProxyCheckAnalyzer();
  private ipApiAnalyzer = new IpApiAnalyzer();

  /** @param ip 검증된 공인 IP (validateLookupIP 또는 resolveSelfIP를 거친 값) */
  async analyze(ip: string): Promise<MultiSourceIPResult> {
    const startTime = Date.now();

    const cached = cache.get(ip);
    if (cached && cached.expires > startTime) {
      const { result } = cached;
      return {
        ...result,
        meta: {
          ...result.meta,
          cached: true,
          responseTime: { proxycheck: null, ipApi: null, total: 0 },
        },
      };
    }

    let pending = inFlight.get(ip);
    if (!pending) {
      pending = this.fetchAndMerge(ip, startTime).finally(() =>
        inFlight.delete(ip)
      );
      inFlight.set(ip, pending);
    }
    const result = await pending;

    if (result.success) {
      const complete = result.sources.proxycheck.success && result.sources.ipApi.success;
      cache.delete(ip);
      cache.set(ip, {
        result,
        expires: Date.now() + (complete ? CACHE_TTL : PARTIAL_CACHE_TTL),
      });
      if (cache.size > CACHE_MAX_ENTRIES) {
        cache.delete(cache.keys().next().value!);
      }
    }
    return result;
  }

  private async fetchAndMerge(
    ip: string,
    startTime: number
  ): Promise<MultiSourceIPResult> {
    // 두 분석기는 실패·타임아웃을 예외 대신 success: false로 돌려준다
    const [proxyCheck, ipApi] = await Promise.all([
      timed("proxycheck", (s) => this.proxyCheckAnalyzer.analyze(ip, s)),
      timed("ip-api", (s) => this.ipApiAnalyzer.analyze(ip, s)),
    ]);

    const pc = proxyCheck.result;
    const ia = ipApi.result;
    const pcData =
      pc.success && pc.basic && pc.security
        ? { basic: pc.basic, security: pc.security }
        : null;
    const iaData =
      ia.success && ia.basic && ia.detections
        ? { basic: ia.basic, detections: ia.detections, raw: ia.raw }
        : null;

    const common = {
      sources: {
        proxycheck: { success: !!pcData, error: pc.error?.message },
        ipApi: { success: !!iaData, error: ia.error?.message },
      },
      detections: {
        proxycheck: pcData?.security ?? null,
        ipApi: iaData?.detections ?? null,
      },
      meta: {
        mergedAt: new Date().toISOString(),
        cached: false,
        responseTime: {
          proxycheck: proxyCheck.time,
          ipApi: ipApi.time,
          total: Date.now() - startTime,
        },
      },
      extended: iaData?.raw && {
        mobile: iaData.raw.mobile,
        currency: iaData.raw.currency,
        district: iaData.raw.district || undefined,
        // 위치가 갈리면 시간대와 맞지 않는 오프셋이 되므로 시간대가 같을 때만 싣는다
        utcOffset:
          !pcData || pcData.basic.timezone === iaData.basic.timezone
            ? iaData.raw.offset
            : undefined,
      },
    };

    if (pcData && iaData) {
      return {
        ...common,
        success: true,
        basic: mergeBasicInfo(pcData.basic, iaData.basic),
        security: mergeSecurityInfo(pcData.security, iaData.detections),
        conflicts: findSourceConflicts(pcData, iaData),
        meta: { ...common.meta, primarySource: "merged" },
      };
    }
    if (pcData) {
      return {
        ...common,
        success: true,
        ...pcData,
        conflicts: [],
        meta: { ...common.meta, primarySource: "proxycheck.io" },
      };
    }
    if (iaData) {
      return {
        ...common,
        success: true,
        basic: iaData.basic,
        security: securityFromIpApi(iaData.detections),
        conflicts: [],
        meta: { ...common.meta, primarySource: "ip-api.com" },
      };
    }
    return {
      ...common,
      success: false,
      basic: null,
      security: null,
      conflicts: [],
      meta: { ...common.meta, primarySource: "merged" },
      error: {
        code: "ALL_SOURCES_FAILED",
        message: "모든 IP 분석 소스에서 실패했습니다",
        hint: "네트워크 연결을 확인하거나 잠시 후 다시 시도해주세요",
      },
    };
  }
}
