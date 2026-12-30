import { NextRequest, NextResponse } from "next/server";
import { cliJson } from "@/lib/cli-response";
import { resolveSelfIP, UNKNOWN_VISITOR } from "@/lib/client-ip";
import { ProxyCheckAnalyzer } from "@/lib/ip-analyzer";

// curl 요청을 감지하는 함수
function isCurlRequest(request: NextRequest): boolean {
  const userAgent = request.headers.get("user-agent") || "";
  const accept = request.headers.get("accept") || "";

  // curl 요청 감지
  if (userAgent.toLowerCase().includes("curl")) return true;

  // wget 요청 감지
  if (userAgent.toLowerCase().includes("wget")) return true;

  // Accept 헤더가 없거나 */*인 경우 (CLI 도구 특성)
  if (accept === "*/*" || accept === "") return true;

  // httpie 등 다른 CLI 도구
  if (userAgent.toLowerCase().includes("httpie")) return true;

  return false;
}

export async function GET(request: NextRequest) {
  // 브라우저 요청인 경우 메인 페이지로 리다이렉트
  if (!isCurlRequest(request)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const self = await resolveSelfIP(request.headers);
  if (!self) {
    return cliJson(UNKNOWN_VISITOR, 400);
  }

  const result = await new ProxyCheckAnalyzer().analyze(
    self.ip,
    AbortSignal.timeout(3000)
  );
  if (!result.success || !result.basic) {
    return cliJson(
      {
        ip: self.ip,
        error: result.error?.message || "Analysis failed",
        hint: result.error?.hint || null,
      },
      500
    );
  }

  const { basic, security } = result;
  return cliJson({
    ip: basic.ip,
    city: basic.city || null,
    region: basic.region || null,
    country: basic.country || null,
    country_code: basic.countryCode || null,
    continent: basic.continent || null,
    timezone: basic.timezone || null,
    isp: basic.isp || null,
    org: basic.organization || null,
    asn: basic.asn || null,
    network_type: basic.networkType || null,
    location: {
      latitude: basic.latitude,
      longitude: basic.longitude,
    },
    risk: security
      ? {
          score: security.riskScore,
          level: security.riskLevel,
          vpn: security.isVPN,
          proxy: security.isProxy,
          tor: security.isTor,
          hosting: security.isHosting,
          bot: security.isScraper,
          anonymous: security.isAnonymous,
        }
      : null,
    operator: security?.operator
      ? {
          name: security.operator.name,
          anonymity: security.operator.anonymity,
          no_logs: security.operator.noLogs,
        }
      : null,
  });
}
