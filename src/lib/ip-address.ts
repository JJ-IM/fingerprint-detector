/**
 * IP 주소 파싱과 예약 대역 판별.
 * 서버 라우트와 브라우저 입력 검증이 같은 규칙을 쓰도록 Node 전용 API를 쓰지 않는다.
 */

interface ReservedRange {
  cidr: string;
  name: string;
  description: string;
}

const RESERVED_V4: ReservedRange[] = [
  { cidr: "0.0.0.0/8", name: "Current Network", description: "현재 네트워크 (소스 전용)" },
  { cidr: "255.255.255.255/32", name: "Broadcast", description: "브로드캐스트 주소" },
  { cidr: "127.0.0.0/8", name: "Loopback", description: "루프백 주소 (localhost)" },
  { cidr: "10.0.0.0/8", name: "Private (Class A)", description: "사설망 주소 (RFC 1918)" },
  { cidr: "172.16.0.0/12", name: "Private (Class B)", description: "사설망 주소 (RFC 1918)" },
  { cidr: "192.168.0.0/16", name: "Private (Class C)", description: "사설망 주소 (RFC 1918)" },
  { cidr: "169.254.0.0/16", name: "Link-Local", description: "링크 로컬 주소 (APIPA)" },
  { cidr: "100.64.0.0/10", name: "CGNAT", description: "통신사 내부 NAT 주소 (RFC 6598)" },
  { cidr: "192.0.2.0/24", name: "TEST-NET-1", description: "문서 및 예제용 (RFC 5737)" },
  { cidr: "198.51.100.0/24", name: "TEST-NET-2", description: "문서 및 예제용 (RFC 5737)" },
  { cidr: "203.0.113.0/24", name: "TEST-NET-3", description: "문서 및 예제용 (RFC 5737)" },
  { cidr: "192.0.0.0/24", name: "IETF Protocol", description: "IETF 프로토콜 할당" },
  { cidr: "198.18.0.0/15", name: "Benchmark", description: "네트워크 벤치마크 테스트용 (RFC 2544)" },
  { cidr: "224.0.0.0/4", name: "Multicast", description: "멀티캐스트 주소" },
  { cidr: "240.0.0.0/4", name: "Reserved", description: "미래 사용을 위해 예약됨" },
];

const RESERVED_V6: ReservedRange[] = [
  { cidr: "::/128", name: "Unspecified", description: "IPv6 미지정 주소" },
  { cidr: "::1/128", name: "Loopback", description: "IPv6 루프백 주소" },
  { cidr: "fe80::/10", name: "Link-Local", description: "IPv6 링크 로컬 주소" },
  { cidr: "fc00::/7", name: "Unique Local", description: "IPv6 사설망 주소 (RFC 4193)" },
  { cidr: "ff00::/8", name: "Multicast", description: "IPv6 멀티캐스트 주소" },
  { cidr: "2001:db8::/32", name: "Documentation", description: "문서 및 예제용 (RFC 3849)" },
  { cidr: "100::/64", name: "Discard-Only", description: "폐기 전용 주소 (RFC 6666)" },
];

function parseV4(input: string): number[] | null {
  const parts = input.split(".");
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p))) return null;
  const bytes = parts.map(Number);
  return bytes.every((b) => b <= 255) ? bytes : null;
}

function parseV6(input: string): number[] | null {
  let text = input;

  // 마지막 32비트를 IPv4로 적는 표기 (::ffff:1.2.3.4)
  const lastColon = text.lastIndexOf(":");
  if (text.includes(".")) {
    const v4 = parseV4(text.slice(lastColon + 1));
    if (!v4) return null;
    const high = ((v4[0] << 8) | v4[1]).toString(16);
    const low = ((v4[2] << 8) | v4[3]).toString(16);
    text = `${text.slice(0, lastColon + 1)}${high}:${low}`;
  }

  const halves = text.split("::");
  if (halves.length > 2) return null;
  const toGroups = (half: string) => (half === "" ? [] : half.split(":"));
  const head = toGroups(halves[0]);
  const tail = halves.length === 2 ? toGroups(halves[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;

  const groups = [...head, ...Array<string>(Math.max(missing, 0)).fill("0"), ...tail];
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null;
  return groups.flatMap((g) => {
    const n = parseInt(g, 16);
    return [n >> 8, n & 0xff];
  });
}

function inRange(bytes: number[], cidr: string): boolean {
  const [base, bitsText] = cidr.split("/");
  const baseBytes = parseV4(base) ?? parseV6(base);
  if (!baseBytes || baseBytes.length !== bytes.length) return false;
  let bits = Number(bitsText);
  for (let i = 0; bits > 0; i++, bits -= 8) {
    const mask = bits >= 8 ? 0xff : (0xff << (8 - bits)) & 0xff;
    if ((bytes[i] & mask) !== (baseBytes[i] & mask)) return false;
  }
  return true;
}

/**
 * 헤더나 경로에서 온 값을 순수한 IP로 정리한다.
 * IPv4-mapped IPv6(::ffff:1.2.3.4)는 IPv4로, "1.2.3.4:5678"과 "[::1]:80"은 포트를 뗀다.
 */
export function normalizeIP(input: string): string | null {
  let text = input.trim();
  const bracketed = text.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracketed) text = bracketed[1];
  else if (/^[\d.]+:\d+$/.test(text)) text = text.slice(0, text.indexOf(":"));

  if (parseV4(text)) return text;
  if (!text.includes(":")) return null;

  const v6 = parseV6(text);
  if (!v6) return null;
  const isMapped =
    v6.slice(0, 10).every((b) => b === 0) && v6[10] === 0xff && v6[11] === 0xff;
  return isMapped ? v6.slice(12).join(".") : text.toLowerCase();
}

function findReservedRange(ip: string): ReservedRange | null {
  const v4 = parseV4(ip);
  if (v4) return RESERVED_V4.find((r) => inRange(v4, r.cidr)) ?? null;
  const v6 = parseV6(ip);
  if (v6) return RESERVED_V6.find((r) => inRange(v6, r.cidr)) ?? null;
  return null;
}

/** 공인 인터넷에서 쓸 수 있는 주소인지 */
export function isPublicIP(ip: string): boolean {
  const normalized = normalizeIP(ip);
  return normalized !== null && findReservedRange(normalized) === null;
}

export type IPValidation =
  | { valid: true; ip: string }
  | {
      valid: false;
      code: "INVALID_IP" | "RESERVED_IP";
      error: string;
      hint: string;
    };

/** 사용자가 조회하려고 입력한 IP를 검증한다 */
export function validateLookupIP(input: string): IPValidation {
  const ip = normalizeIP(input);
  if (!ip) {
    const overflow = input.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    const badOctets = overflow?.slice(1).filter((o) => Number(o) > 255) ?? [];
    return {
      valid: false,
      code: "INVALID_IP",
      error: input.includes(":") ? "잘못된 IPv6 형식입니다" : "잘못된 IP 형식입니다",
      hint: badOctets.length
        ? `각 옥텟은 0-255 범위여야 합니다 (${badOctets.join(", ")}은 범위 초과)`
        : "IPv4 (예: 8.8.8.8) 또는 IPv6 형식으로 입력해주세요",
    };
  }

  const range = findReservedRange(ip);
  if (range) {
    return {
      valid: false,
      code: "RESERVED_IP",
      error: `예약된 IP 주소입니다 (${range.name})`,
      hint: range.description,
    };
  }
  return { valid: true, ip };
}
