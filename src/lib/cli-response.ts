import type { MultiSourceIPResult } from "./multi-source-analyzer";

export function cliJson(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body, null, 2) + "\n", {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-cache",
      ...headers,
    },
  });
}

/** ipinfo.io 스타일 CLI 응답. undefined 필드는 JSON에서 빠지고 null은 "알 수 없음"으로 남는다. */
export function buildCliBody(result: MultiSourceIPResult, note?: string) {
  const { basic, security, sources, meta, extended, conflicts } = result;
  if (!basic) throw new Error("buildCliBody requires a successful result");

  return {
    // === 기본 정보 ===
    ip: basic.ip,
    hostname: basic.hostname || undefined,
    city: basic.city || undefined,
    region: basic.region || undefined,
    country: basic.country || undefined,
    country_code: basic.countryCode || undefined,
    continent: basic.continent || undefined,
    postal: basic.zipCode || undefined,
    timezone: basic.timezone || undefined,
    loc:
      basic.latitude !== null && basic.longitude !== null
        ? `${basic.latitude},${basic.longitude}`
        : undefined,

    // === 네트워크 정보 ===
    org: [basic.asn, basic.organization].filter(Boolean).join(" ") || undefined,
    isp: basic.isp || undefined,
    asn: basic.asn || undefined,
    network_type:
      basic.networkType !== "Unknown" ? basic.networkType : undefined,
    ip_range: basic.ipRange || undefined,

    // === 보안 분석 ===
    security: security
      ? {
          risk_score: security.riskScore,
          risk_level: security.riskLevel,
          vpn: security.isVPN,
          proxy: security.isProxy,
          tor: security.isTor,
          relay: security.isRelay,
          hosting: security.isHosting,
          anonymous: security.isAnonymous,
          bot: security.isScraper,
          compromised: security.isCompromised,
          confidence: security.confidenceScore ?? undefined,
        }
      : undefined,

    // === VPN 운영자 정보 (있는 경우) ===
    operator: security?.operator
      ? {
          name: security.operator.name,
          anonymity: security.operator.anonymity,
          no_logs: security.operator.noLogs,
        }
      : undefined,

    // === 확장 정보 (ip-api 전용) ===
    mobile: extended?.mobile,
    currency: extended?.currency || undefined,

    // === 메타 정보 ===
    _meta: {
      sources: {
        proxycheck: sources.proxycheck.success ? "ok" : "failed",
        ip_api: sources.ipApi.success ? "ok" : "failed",
      },
      primary_source: meta.primarySource,
      source_conflicts: conflicts.length
        ? conflicts.map((c) => ({
            field: c.field,
            proxycheck: c.proxycheck,
            ip_api: c.ipApi,
          }))
        : undefined,
      cached: meta.cached || undefined,
      note,
      response_time_ms: meta.responseTime.total,
      analyzed_at: meta.mergedAt,
    },
  };
}

export function cliResultResponse(
  result: MultiSourceIPResult,
  ip: string,
  note?: string
): Response {
  if (!result.success || !result.basic) {
    return cliJson(
      {
        ip,
        error: result.error?.message || "Analysis failed",
        hint: result.error?.hint || null,
        sources: result.sources,
      },
      500
    );
  }
  return cliJson(buildCliBody(result, note), 200, {
    "X-Response-Time": `${result.meta.responseTime.total}ms`,
  });
}
