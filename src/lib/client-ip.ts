import { createHash, timingSafeEqual } from "node:crypto";
import { isPublicIP, normalizeIP } from "./ip-address";

/** 다른 Cloudflare 영역의 Worker가 보낸 요청에 붙는 고정 주소. 방문자의 IP가 아니다. */
const WORKER_SUBREQUEST_IP = "2a06:98c0:3600::103";

function sameSecret(a: string, b: string): boolean {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** 요청이 우리 Cloudflare를 거쳐 왔다고 볼 수 있는지 */
function isFromCloudflare(headers: Headers): boolean {
  const secret = process.env.CF_ORIGIN_SECRET;
  if (secret) return sameSecret(headers.get("x-origin-secret") ?? "", secret);
  return process.env.TRUST_CF_CONNECTING_IP === "true";
}

/**
 * 방문자 IP. 믿을 수 있는 값이 없으면 추측하지 않고 null을 돌려준다.
 *
 * X-Forwarded-For와 X-Real-IP는 방문자가 직접 적어 보낼 수 있어 쓰지 않는다.
 * CF-Connecting-IP도 Cloudflare를 거치지 않고 서버에 바로 접속하면 지어낼 수 있으므로,
 * 환경 변수로 배포 구성을 밝힌 경우에만 믿는다 (README의 "방문자 IP" 참고).
 */
export function getClientIP(headers: Headers): string | null {
  if (!isFromCloudflare(headers)) return null;
  const ip = normalizeIP(headers.get("cf-connecting-ip") ?? "");
  return ip && isPublicIP(ip) && ip !== WORKER_SUBREQUEST_IP ? ip : null;
}

/**
 * 개발 서버에 같은 컴퓨터에서 접속했는지.
 * 헤더가 없으면 Next.js가 소켓 주소를 x-forwarded-for에 채운다. 배포 환경에서는 쓰지 않는다.
 */
function isLocalDevelopment(headers: Headers): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  const ip = normalizeIP(headers.get("x-forwarded-for") ?? "");
  return ip === "::1" || (ip?.startsWith("127.") ?? false);
}

const EGRESS_TTL = 60_000;
let egress: { ip: string; expires: number } | null = null;

async function getOwnPublicIP(): Promise<string | null> {
  if (egress && egress.expires > Date.now()) return egress.ip;
  try {
    const response = await fetch("http://ip-api.com/json/?fields=query", {
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    const data: { query?: string } = await response.json();
    if (!data.query) return null;
    egress = { ip: data.query, expires: Date.now() + EGRESS_TTL };
    return data.query;
  } catch {
    return null;
  }
}

export interface SelfIP {
  ip: string;
  /**
   * visitor: Cloudflare가 알려준 방문자 IP
   * local: 개발 서버와 같은 컴퓨터에서 접속해, 그 컴퓨터의 공인 IP를 쓴 값
   */
  source: "visitor" | "local";
}

/** 접속자 자신의 IP. 알 수 없으면 null이며, 배포 환경에서 서버 IP로 대신하지 않는다. */
export async function resolveSelfIP(headers: Headers): Promise<SelfIP | null> {
  const ip = getClientIP(headers);
  if (ip) return { ip, source: "visitor" };
  if (!isLocalDevelopment(headers)) return null;
  const own = await getOwnPublicIP();
  return own ? { ip: own, source: "local" } : null;
}

export const UNKNOWN_VISITOR = {
  error: "방문자의 IP를 확인할 수 없습니다",
  hint: "믿을 수 있는 접속 정보가 없어 추측하지 않습니다. 조회할 IP를 직접 지정해주세요 (예: /8.8.8.8)",
};
