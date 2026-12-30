import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getClientIP, resolveSelfIP } from "../client-ip";

const SPOOFED = {
  "x-forwarded-for": "1.2.3.4",
  "x-real-ip": "1.2.3.4",
  "true-client-ip": "1.2.3.4",
  "x-client-ip": "1.2.3.4",
  forwarded: "for=1.2.3.4",
};

const fetchMock = vi.fn(async () => Response.json({ query: "9.9.9.9" }));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("TRUST_CF_CONNECTING_IP", "");
  vi.stubEnv("CF_ORIGIN_SECRET", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockClear();
});

describe("설정하지 않은 서버", () => {
  it("방문자가 적어 보낼 수 있는 헤더는 CF-Connecting-IP까지 모두 무시한다", async () => {
    const headers = new Headers({ ...SPOOFED, "cf-connecting-ip": "1.2.3.4" });
    expect(getClientIP(headers)).toBeNull();
    expect(await resolveSelfIP(headers)).toBeNull();
  });
});

describe("TRUST_CF_CONNECTING_IP=true", () => {
  beforeEach(() => vi.stubEnv("TRUST_CF_CONNECTING_IP", "true"));

  it.each([
    ["IPv4", "8.8.8.8"],
    ["IPv6", "2001:4860:4860::8888"],
  ])("위조한 헤더가 섞여도 CF-Connecting-IP를 쓴다 (%s)", async (_, ip) => {
    const headers = new Headers({ ...SPOOFED, "cf-connecting-ip": ip });
    expect(await resolveSelfIP(headers)).toEqual({ ip, source: "visitor" });
  });

  it("CF-Connecting-IP가 없으면 다른 헤더나 서버 IP로 대신하지 않는다", async () => {
    expect(await resolveSelfIP(new Headers(SPOOFED))).toBeNull();
    expect(await resolveSelfIP(new Headers())).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["다른 영역 Worker의 고정 주소", "2a06:98c0:3600::103"],
    ["사설 주소", "192.168.0.10"],
    ["Pseudo IPv4 주소", "240.1.2.3"],
    ["값이 여러 개", "8.8.8.8, 1.1.1.1"],
    ["IP가 아닌 값", "unknown"],
  ])("방문자 IP로 볼 수 없는 값은 버린다: %s", (_, value) => {
    expect(getClientIP(new Headers({ "cf-connecting-ip": value }))).toBeNull();
  });
});

describe("CF_ORIGIN_SECRET", () => {
  beforeEach(() => {
    vi.stubEnv("CF_ORIGIN_SECRET", "s3cret");
    // 비밀값이 있으면 이 설정만으로는 믿지 않는다
    vi.stubEnv("TRUST_CF_CONNECTING_IP", "true");
  });

  it("비밀값이 맞을 때만 CF-Connecting-IP를 믿는다", () => {
    const get = (secret?: string) =>
      getClientIP(
        new Headers({
          "cf-connecting-ip": "8.8.8.8",
          ...(secret === undefined ? {} : { "x-origin-secret": secret }),
        })
      );
    expect(get("s3cret")).toBe("8.8.8.8");
    expect(get("wrong")).toBeNull();
    expect(get()).toBeNull();
  });
});

describe("로컬 개발", () => {
  beforeEach(() => vi.stubEnv("NODE_ENV", "development"));

  it.each(["::1", "127.0.0.1", "::ffff:127.0.0.1"])(
    "같은 컴퓨터(%s)에서 접속하면 그 컴퓨터의 공인 IP를 쓰고 local로 표시한다",
    async (address) => {
      expect(await resolveSelfIP(new Headers({ "x-forwarded-for": address }))).toEqual({
        ip: "9.9.9.9",
        source: "local",
      });
    }
  );

  it("다른 기기에서 접속하거나 헤더를 위조하면 알 수 없음으로 둔다", async () => {
    expect(await resolveSelfIP(new Headers({ "x-forwarded-for": "192.168.0.7" }))).toBeNull();
    expect(await resolveSelfIP(new Headers(SPOOFED))).toBeNull();
  });

  it("배포 환경에서는 loopback으로 접속해도 서버 IP를 보여주지 않는다", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await resolveSelfIP(new Headers({ "x-forwarded-for": "127.0.0.1" }))).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
