import { NextRequest } from "next/server";
import { cliJson, cliResultResponse } from "@/lib/cli-response";
import { resolveSelfIP } from "@/lib/client-ip";
import { logLookup } from "@/lib/ip-logger";
import { MultiSourceIPAnalyzer } from "@/lib/multi-source-analyzer";

/**
 * CLI 요청: 클라이언트 IP 분석
 * curl localhost:3000 → 요청자의 IP 정보 반환
 */
export async function GET(request: NextRequest) {
  const self = await resolveSelfIP(request.headers);
  if (!self) {
    return cliJson(
      {
        error: "IP 주소를 감지할 수 없습니다",
        hint: "curl <host>/8.8.8.8 처럼 조회할 IP를 직접 지정해주세요",
      },
      400
    );
  }

  const result = await new MultiSourceIPAnalyzer().analyze(self.ip);
  logLookup(request.headers, self.ip, result, "curl_self");

  return cliResultResponse(
    result,
    self.ip,
    self.source === "server"
      ? "로컬·사설망에서 접속해 서버의 공인 IP를 대신 표시합니다"
      : undefined
  );
}
