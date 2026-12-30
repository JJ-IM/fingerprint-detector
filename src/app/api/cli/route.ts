import { NextRequest } from "next/server";
import { cliJson, cliResultResponse } from "@/lib/cli-response";
import { resolveSelfIP, UNKNOWN_VISITOR } from "@/lib/client-ip";
import { logLookup } from "@/lib/ip-logger";
import { MultiSourceIPAnalyzer } from "@/lib/multi-source-analyzer";

/**
 * CLI 요청: 클라이언트 IP 분석
 * curl localhost:3000 → 요청자의 IP 정보 반환
 */
export async function GET(request: NextRequest) {
  const self = await resolveSelfIP(request.headers);
  if (!self) {
    return cliJson(UNKNOWN_VISITOR, 400);
  }

  const result = await new MultiSourceIPAnalyzer().analyze(self.ip);
  logLookup(request.headers, self.ip, result, "curl_self");

  return cliResultResponse(
    result,
    self.ip,
    self.source === "local"
      ? "로컬 개발 서버라서 이 컴퓨터의 공인 IP를 표시합니다"
      : undefined
  );
}
