import { NextRequest, NextResponse } from "next/server";
import { resolveSelfIP, type SelfIP } from "@/lib/client-ip";
import { validateLookupIP } from "@/lib/ip-address";
import { buildAnalyzeData } from "@/lib/ip-analyze-response";
import { logLookup } from "@/lib/ip-logger";
import { MultiSourceIPAnalyzer } from "@/lib/multi-source-analyzer";

/**
 * 통합 IP 분석 API (ProxyCheck.io + ip-api.com 병렬 호출)
 *
 * GET /api/ip/analyze            접속자 IP
 * GET /api/ip/analyze?ip=8.8.8.8 지정한 IP
 *
 * 병합 규칙은 lib/ip-merge.ts 참고. 값이 null이면 "알 수 없음"이다.
 */
export async function GET(request: NextRequest) {
  try {
    const queryIp = request.nextUrl.searchParams.get("ip");

    let ip: string;
    let ipSource: SelfIP["source"] | "query";
    if (queryIp) {
      const validation = validateLookupIP(queryIp);
      if (!validation.valid) {
        const { error, hint, code } = validation;
        return failure({ error, hint, code }, 400);
      }
      ip = validation.ip;
      ipSource = "query";
    } else {
      const self = await resolveSelfIP(request.headers);
      if (!self) {
        return failure(
          {
            error: "IP 주소를 감지할 수 없습니다",
            hint: "?ip=x.x.x.x 파라미터로 직접 지정해주세요",
            code: "NO_IP",
          },
          400
        );
      }
      ip = self.ip;
      ipSource = self.source;
    }

    const result = await new MultiSourceIPAnalyzer().analyze(ip);
    logLookup(request.headers, ip, result, "finger");

    if (!result.success) {
      return failure(
        {
          error: result.error?.message || "IP 분석에 실패했습니다",
          hint: result.error?.hint,
          code: result.error?.code,
          sources: result.sources,
        },
        502
      );
    }

    return NextResponse.json({
      success: true,
      ipSource,
      sources: result.sources,
      meta: result.meta,
      detections: result.detections,
      conflicts: result.conflicts,
      data: buildAnalyzeData(result),
    });
  } catch (error) {
    console.error("[IP Analyze] Unexpected error:", error);
    return failure(
      {
        error: "서버 오류가 발생했습니다",
        hint: "잠시 후 다시 시도해주세요",
        code: "SERVER_ERROR",
      },
      500
    );
  }
}

function failure(body: Record<string, unknown>, status: number) {
  return NextResponse.json({ success: false, ...body, data: null }, { status });
}
