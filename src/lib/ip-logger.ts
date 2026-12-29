import { getClientIP } from "./client-ip";
import { getTimestamp } from "./debug-logger";
import { LogFile } from "./log-file";
import type { MultiSourceIPResult } from "./multi-source-analyzer";

/**
 * 요청 유형
 * - finger: 브라우저에서 핑거프린트 페이지 방문 (본인 IP)
 * - curl_self: curl로 자기 IP 조회
 * - curl_other: curl로 다른 IP 조회
 */
type RequestSource = "finger" | "curl_self" | "curl_other";

const queryLog = new LogFile("ip-queries.log", 250 * 1024 * 1024);

/**
 * IP 조회 기록 로깅
 * 형식 (P: ProxyCheck 성공, I: ip-api 성공):
 * [Finger] VISIT : XXX.XXX.XXX.XXX - P : 1 / I : 1
 * [CURL] SELF : XXX.XXX.XXX.XXX - P : 1 / I : 1
 * [CURL] OTHER : XXX.XXX.XXX.XXX -> YYY.YYY.YYY.YYY - P : 1 / I : 1
 */
export function logLookup(
  headers: Headers,
  queriedIp: string,
  result: MultiSourceIPResult,
  source: RequestSource
): void {
  const requestIp = getClientIP(headers) ?? "unknown";
  const proxyCheckUsed = result.sources.proxycheck.success;
  const ipApiUsed = result.sources.ipApi.success;

  queryLog.append(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      requestIp,
      queriedIp,
      country: result.basic?.country,
      city: result.basic?.city,
      riskScore: result.security?.riskScore,
      vpn: result.security?.isVPN,
      proxy: result.security?.isProxy,
      tor: result.security?.isTor,
      source,
      userAgent: headers.get("user-agent") || undefined,
      proxyCheckUsed,
      ipApiUsed,
    })
  );

  const labels: Record<RequestSource, string> = {
    finger: `[Finger] VISIT : ${queriedIp}`,
    curl_self: `[CURL] SELF : ${queriedIp}`,
    curl_other: `[CURL] OTHER : ${requestIp} -> ${queriedIp}`,
  };
  console.log(
    `${getTimestamp()} ${labels[source]} - P : ${Number(proxyCheckUsed)} / I : ${Number(ipApiUsed)}`
  );
}
