import { isPublicIP, normalizeIP } from "./ip-address";

/**
 * 요청 헤더에서 접속자 IP를 읽는다.
 *
 * 이 헤더들은 앞단 프록시가 덮어쓰지 않으면 접속자가 마음대로 보낼 수 있다.
 * 어떤 헤더를 믿을지는 배포 구성에 달려 있으므로, 바꿀 때는 이 함수만 고치면 된다.
 */
export function getClientIP(headers: Headers): string | null {
  const candidates = [
    headers.get("cf-connecting-ip"),
    headers.get("x-forwarded-for")?.split(",")[0],
    headers.get("x-real-ip"),
  ];
  for (const candidate of candidates) {
    const ip = candidate ? normalizeIP(candidate) : null;
    if (ip) return ip;
  }
  return null;
}

const EGRESS_TTL = 60_000;
let egress: { ip: string; expires: number } | null = null;

async function getServerEgressIP(): Promise<string | null> {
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
   * visitor: 요청 헤더에서 읽은 접속자 IP
   * server: 로컬·사설망 접속이라 서버의 공인 IP로 대신한 값
   */
  source: "visitor" | "server";
}

/** 접속자 자신의 IP. 로컬·사설망에서 접속하면 서버의 공인 IP로 대신하고 그 사실을 알린다. */
export async function resolveSelfIP(headers: Headers): Promise<SelfIP | null> {
  const ip = getClientIP(headers);
  if (ip && isPublicIP(ip)) return { ip, source: "visitor" };
  const serverIP = await getServerEgressIP();
  return serverIP ? { ip: serverIP, source: "server" } : null;
}
