import { checkIPTimezone, type CheckResult } from "./checks";
import { useFingerprint, useIPLookup } from "./results-store";

/** 브라우저 점검에 IP와 비교하는 점검을 더한 전체 목록. 수집이 끝나기 전에는 null */
export function useChecks(): CheckResult[] | null {
  const { result } = useFingerprint();
  const ip = useIPLookup();
  if (!result) return null;

  const isVisitorIP = ip.status === "done" && ip.response.ipSource === "visitor";
  const reason =
    ip.status === "loading"
      ? "IP를 조회하는 중"
      : ip.status === "error"
        ? "IP를 조회하지 못함"
        : isVisitorIP
          ? "IP의 시간대를 알 수 없음"
          : "로컬 접속이라 방문자의 IP가 없음";
  const ipCheck = checkIPTimezone(
    result.raw,
    isVisitorIP ? ip.response.data.timezone : null,
    reason
  );

  const after = result.checks.findIndex((c) => c.id === "timezone") + 1;
  return [...result.checks.slice(0, after), ipCheck, ...result.checks.slice(after)];
}
