import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildCliBody } from "../cli-response";
import { buildAnalyzeData } from "../ip-analyze-response";
import { MultiSourceIPAnalyzer } from "../multi-source-analyzer";

vi.mock("../debug-logger", () => ({ debugLog: () => {} }));

type Json = Record<string, unknown>;

// 두 소스가 엇갈리는 8.8.8.8의 실제 사례를 본뜬 가짜 응답
const proxyCheckBody = (ip: string, over: { location?: Json; detections?: Json } = {}) => ({
  status: "ok",
  [ip]: {
    network: {
      asn: "AS15169",
      range: "8.8.8.0/24",
      hostname: "dns.google",
      provider: "Google LLC",
      organisation: "Google LLC",
      type: "Business",
    },
    location: {
      continent_name: "North America",
      country_name: "United States",
      country_code: "US",
      region_name: "California",
      region_code: "CA",
      city_name: "Mountain View",
      postal_code: "94043",
      latitude: 37.422,
      longitude: -122.085,
      timezone: "America/Los_Angeles",
      ...over.location,
    },
    detections: {
      proxy: false,
      vpn: false,
      tor: false,
      hosting: false,
      anonymous: false,
      scraper: false,
      compromised: false,
      risk: 0,
      confidence: 100,
      first_seen: null,
      last_seen: null,
      ...over.detections,
    },
    last_updated: null,
  },
});

const ipApiBody = (ip: string, over: Json = {}) => ({
  status: "success",
  query: ip,
  continent: "North America",
  country: "United States",
  countryCode: "US",
  region: "VA",
  regionName: "Virginia",
  city: "Ashburn",
  district: "",
  zip: "20149",
  lat: 39.03,
  lon: -77.5,
  timezone: "America/New_York",
  offset: -18000,
  currency: "USD",
  isp: "Google LLC",
  org: "Google Public DNS",
  as: "AS15169 Google LLC",
  asname: "GOOGLE",
  reverse: "dns.google",
  mobile: false,
  proxy: true,
  hosting: true,
  ...over,
});

const fetchMock = vi.fn();
const respond = (proxycheck: unknown, ipApi: unknown) =>
  fetchMock.mockImplementation(async (url: string) => {
    const body = url.includes("proxycheck") ? proxycheck : ipApi;
    return body === null
      ? new Response("", { status: 500 })
      : Response.json(body);
  });

// 캐시가 테스트끼리 섞이지 않도록 매번 다른 IP를 쓴다
let n = 0;
let ip = "";
const analyze = () => new MultiSourceIPAnalyzer().analyze(ip);

beforeEach(() => {
  ip = `8.8.8.${++n}`;
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("두 소스가 다르게 답할 때", () => {
  it("ip-api의 proxy 신호로 위험도를 올리지 않고 불일치로 알린다", async () => {
    respond(proxyCheckBody(ip), ipApiBody(ip));
    const result = await analyze();

    expect(result.security).toMatchObject({
      riskScore: 0,
      riskLevel: "low",
      isProxy: false,
      isAnonymous: false,
      isHosting: true,
    });
    expect(result.conflicts).toEqual([
      { field: "proxy", proxycheck: false, ipApi: true },
      { field: "hosting", proxycheck: false, ipApi: true },
    ]);
    expect(result.detections.ipApi).toMatchObject({ proxy: true, hosting: true });
  });

  it("ProxyCheck가 VPN을 감지했고 ip-api도 proxy라고 하면 불일치가 아니다", async () => {
    respond(
      proxyCheckBody(ip, { detections: { vpn: true, anonymous: true, hosting: true, risk: 50 } }),
      ipApiBody(ip)
    );
    const result = await analyze();
    expect(result.conflicts).toEqual([]);
    expect(result.security).toMatchObject({ isVPN: true, isProxy: false, riskScore: 50 });
  });
});

describe("위치 병합", () => {
  it("다른 시간대의 UTC 오프셋을 섞지 않는다", async () => {
    respond(proxyCheckBody(ip), ipApiBody(ip));
    const result = await analyze();
    expect(result.basic).toMatchObject({ city: "Mountain View", timezone: "America/Los_Angeles" });
    expect(result.extended?.utcOffset).toBeUndefined();
  });

  it("같은 국가면 빈 값을 ip-api로 채운다", async () => {
    respond(
      proxyCheckBody(ip, { location: { city_name: null, latitude: null, longitude: null } }),
      ipApiBody(ip)
    );
    expect((await analyze()).basic).toMatchObject({
      city: "Ashburn",
      latitude: 39.03,
      longitude: -77.5,
    });
  });

  it("국가가 다르면 도시와 좌표를 채우지 않는다", async () => {
    respond(
      proxyCheckBody(ip, {
        location: { country_name: "Japan", country_code: "JP", city_name: null, latitude: null, longitude: null },
      }),
      ipApiBody(ip)
    );
    const result = await analyze();
    expect(result.basic).toMatchObject({ countryCode: "JP", city: "Unknown", latitude: null });
    expect(result.conflicts).toContainEqual({ field: "country", proxycheck: "JP", ipApi: "US" });
  });

  it("좌표 0을 없는 값으로 취급하지 않는다", async () => {
    respond(proxyCheckBody(ip, { location: { latitude: 0, longitude: 32.5 } }), ipApiBody(ip));
    const result = await analyze();
    expect(buildAnalyzeData(result)).toMatchObject({ latitude: 0, longitude: 32.5 });
    expect(buildCliBody(result).loc).toBe("0,32.5");
  });
});

describe("한 소스만 성공했을 때", () => {
  it("ip-api만 있으면 위험 점수와 VPN·Tor는 알 수 없음이다", async () => {
    respond(null, ipApiBody(ip));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const data = buildAnalyzeData(await analyze());
    expect(data).toMatchObject({
      riskScore: null,
      riskLevel: "unknown",
      vpn: null,
      tor: null,
      proxy: true,
      utcOffset: -18000,
    });
  });

  it("detections나 location이 빠진 응답에도 죽지 않는다", async () => {
    respond({ status: "ok", [ip]: { network: { asn: null, type: null } } }, null);
    const result = await analyze();
    expect(result.success).toBe(true);
    expect(result.security).toMatchObject({ isProxy: null, riskScore: null });
  });

  it("둘 다 실패하면 실패로 답하고 캐시하지 않는다", async () => {
    respond(null, null);
    expect((await analyze()).success).toBe(false);
    respond(proxyCheckBody(ip), ipApiBody(ip));
    expect((await analyze()).success).toBe(true);
  });
});

describe("외부 API 호출 절약", () => {
  it("동시 요청은 한 번만 부르고, 이후에는 저장된 결과를 쓴다", async () => {
    respond(proxyCheckBody(ip), ipApiBody(ip));
    await Promise.all([analyze(), analyze(), analyze()]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const cached = await analyze();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cached.meta.cached).toBe(true);
  });
});

describe("CLI 응답", () => {
  it("0과 false를 빠뜨리지 않는다", async () => {
    respond(proxyCheckBody(ip, { detections: { confidence: 0 } }), ipApiBody(ip));
    const body = JSON.parse(JSON.stringify(buildCliBody(await analyze())));
    expect(body.security).toMatchObject({ risk_score: 0, proxy: false, confidence: 0 });
    expect(body.mobile).toBe(false);
    expect(body._meta.source_conflicts).toHaveLength(2);
    expect(body.org).toBe("AS15169 Google LLC");
  });
});
