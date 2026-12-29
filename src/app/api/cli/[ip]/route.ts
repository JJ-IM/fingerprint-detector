import { NextRequest } from "next/server";
import { cliJson, cliResultResponse } from "@/lib/cli-response";
import { validateLookupIP } from "@/lib/ip-address";
import { logLookup } from "@/lib/ip-logger";
import { MultiSourceIPAnalyzer } from "@/lib/multi-source-analyzer";

interface RouteParams {
  params: Promise<{ ip: string }>;
}

/**
 * CLI 요청: 특정 IP 분석
 * curl localhost:3000/8.8.8.8 → 해당 IP 정보 반환
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const input = decodeURIComponent((await params).ip);
  const validation = validateLookupIP(input);
  if (!validation.valid) {
    return cliJson(
      { ip: input, error: validation.error, hint: validation.hint },
      400
    );
  }

  const result = await new MultiSourceIPAnalyzer().analyze(validation.ip);
  logLookup(request.headers, validation.ip, result, "curl_other");
  return cliResultResponse(result, validation.ip);
}
