/**
 * Next.js Instrumentation
 * 서버 시작 시 API 상태 체크 및 초기화
 */

export async function register() {
  // 서버 사이드에서만 실행
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // 외부 API가 느려도 서버 시작을 막지 않는다
    void checkApiStatus();
    warnIfVisitorIPUnavailable();
  }
}

function warnIfVisitorIPUnavailable() {
  const { NODE_ENV, CF_ORIGIN_SECRET, TRUST_CF_CONNECTING_IP } = process.env;
  if (NODE_ENV !== "production" || CF_ORIGIN_SECRET || TRUST_CF_CONNECTING_IP === "true") return;
  console.warn(
    "방문자 IP를 확인하지 않습니다. Cloudflare 뒤에서 실행한다면 TRUST_CF_CONNECTING_IP나 CF_ORIGIN_SECRET을 설정하세요 (README의 \"방문자 IP\")."
  );
}

async function checkApiStatus() {
  const [proxyCheckStatus, ipApiStatus] = await Promise.all([
    checkProxyCheck(),
    checkIpApi(),
  ]);

  console.log("\n");
  console.log("╔═══════════════════════════════════════════════════════════╗");
  console.log("║           🔍 Fingerprint Detector - API Status            ║");
  console.log("╠═══════════════════════════════════════════════════════════╣");

  console.log(
    `║  ProxyCheck.io : ${proxyCheckStatus.ok ? "✅ 정상" : "❌ 실패"} (${
      proxyCheckStatus.latency
    }ms)`.padEnd(60) + "║"
  );
  console.log(
    `║  IP-API.com    : ${ipApiStatus.ok ? "✅ 정상" : "❌ 실패"} (${
      ipApiStatus.latency
    }ms)`.padEnd(60) + "║"
  );
  console.log("╚═══════════════════════════════════════════════════════════╝");
  console.log("\n");
}

async function checkProxyCheck(): Promise<{ ok: boolean; latency: number }> {
  const start = Date.now();
  try {
    const apiKey = process.env.PROXYCHECK_API_KEY || "";
    const url = apiKey
      ? `https://proxycheck.io/v2/8.8.8.8?key=${apiKey}&vpn=1&asn=1`
      : "https://proxycheck.io/v2/8.8.8.8?vpn=1&asn=1";

    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });

    const data = await response.json();
    const latency = Date.now() - start;

    return {
      ok: response.ok && (data.status === "ok" || data.status === "warning"),
      latency,
    };
  } catch {
    return {
      ok: false,
      latency: Date.now() - start,
    };
  }
}

async function checkIpApi(): Promise<{ ok: boolean; latency: number }> {
  const start = Date.now();
  try {
    const response = await fetch(
      "http://ip-api.com/json/8.8.8.8?fields=status",
      {
        signal: AbortSignal.timeout(5000),
      }
    );

    const data = await response.json();
    const latency = Date.now() - start;

    return {
      ok: data.status === "success",
      latency,
    };
  } catch {
    return {
      ok: false,
      latency: Date.now() - start,
    };
  }
}
