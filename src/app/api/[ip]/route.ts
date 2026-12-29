import { NextRequest } from "next/server";
import { cliJson } from "@/lib/cli-response";
import { validateLookupIP } from "@/lib/ip-address";
import {
  MultiSourceIPAnalyzer,
  type MultiSourceIPResult,
} from "@/lib/multi-source-analyzer";

/**
 * 특정 IP 분석 API
 *
 * curl http://localhost:3000/api/8.8.8.8
 */

interface RouteParams {
  params: Promise<{ ip: string }>;
}

const HEADERS = {
  "Cache-Control": "no-cache, no-store, must-revalidate",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const query = decodeURIComponent((await params).ip);
  const validation = validateLookupIP(query);
  if (!validation.valid) {
    return cliJson(
      { error: validation.error, query, hint: validation.hint },
      400,
      HEADERS
    );
  }

  const result = await new MultiSourceIPAnalyzer().analyze(validation.ip);
  if (!result.success || !result.basic) {
    return cliJson(
      {
        error: result.error?.message || "Analysis failed",
        query,
        hint: result.error?.hint,
        sources: result.sources,
      },
      500,
      HEADERS
    );
  }
  return cliJson(buildBody(result), 200, HEADERS);
}

function buildBody(result: MultiSourceIPResult) {
  const { security, sources, meta, extended, conflicts } = result;
  const basic = result.basic!;

  return {
    // 기본 정보
    ip: basic.ip,
    city: basic.city || null,
    region: basic.region || null,
    country: basic.country || null,
    country_code: basic.countryCode || null,
    continent: basic.continent || null,
    postal: basic.zipCode || null,
    timezone: basic.timezone || null,

    // 좌표 (지도용)
    loc:
      basic.latitude !== null && basic.longitude !== null
        ? `${basic.latitude},${basic.longitude}`
        : null,
    latitude: basic.latitude,
    longitude: basic.longitude,

    // 네트워크 정보
    isp: basic.isp || null,
    org: basic.organization || null,
    asn: basic.asn || null,
    network_type: basic.networkType || null,
    hostname: basic.hostname || null,
    ip_range: basic.ipRange || null,

    // 위협 분석. null은 "감지 안 됨"이 아니라 "알 수 없음"
    risk: security
      ? {
          score: security.riskScore,
          level: security.riskLevel,
          vpn: security.isVPN,
          proxy: security.isProxy,
          tor: security.isTor,
          hosting: security.isHosting,
          anonymous: security.isAnonymous,
          bot: security.isScraper,
          compromised: security.isCompromised,
          confidence: security.confidenceScore,
        }
      : null,

    // VPN 운영자 정보
    operator: security?.operator
      ? {
          name: security.operator.name,
          anonymity: security.operator.anonymity,
          no_logs: security.operator.noLogs,
        }
      : null,

    // 확장 정보 (ip-api 전용)
    mobile: extended?.mobile ?? null,
    currency: extended?.currency || null,

    // 메타 정보
    _meta: {
      sources: {
        proxycheck: sources.proxycheck.success ? "ok" : "failed",
        ipapi: sources.ipApi.success ? "ok" : "failed",
      },
      primary: meta.primarySource,
      source_conflicts: conflicts.length ? conflicts : undefined,
      cached: meta.cached || undefined,
      response_time: `${meta.responseTime.total}ms`,
      analyzed_at: meta.mergedAt,
    },
  };
}
