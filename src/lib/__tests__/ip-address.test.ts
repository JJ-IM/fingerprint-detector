import { describe, expect, it } from "vitest";
import { getClientIP } from "../client-ip";
import { isPublicIP, normalizeIP, validateLookupIP } from "../ip-address";

describe("isPublicIP", () => {
  it.each([
    "172.2.3.4", // 예전에는 "172.2" 접두사만 보고 사설망으로 처리했다
    "172.15.255.255",
    "172.32.0.1",
    "172.217.25.14",
    "8.8.8.8",
    "2001:4860:4860::8888",
    "::ffff:8.8.8.8",
  ])("%s는 공인 주소", (ip) => expect(isPublicIP(ip)).toBe(true));

  it.each([
    "172.16.0.1",
    "172.20.10.2",
    "172.31.255.255",
    "10.1.2.3",
    "192.168.0.10",
    "127.0.0.53",
    "100.64.0.1",
    "169.254.1.1",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "febf::1",
    "fd12:3456::1",
    "2001:db8::1",
    "::ffff:192.168.0.1",
    "not-an-ip",
  ])("%s는 공인 주소가 아님", (ip) => expect(isPublicIP(ip)).toBe(false));
});

describe("normalizeIP", () => {
  it.each([
    [" 8.8.8.8 ", "8.8.8.8"],
    ["8.8.8.8:51234", "8.8.8.8"],
    ["[2001:DB8::1]:443", "2001:db8::1"],
    ["::ffff:1.2.3.4", "1.2.3.4"],
    ["256.1.1.1", null],
    ["1.2.3", null],
    ["1::2::3", null],
    ["12345::1", null],
    ["", null],
  ])("%s → %s", (input, expected) => expect(normalizeIP(input)).toBe(expected));
});

describe("validateLookupIP", () => {
  it("예약 주소와 잘못된 형식을 구분한다", () => {
    expect(validateLookupIP("192.168.0.10")).toMatchObject({ code: "RESERVED_IP" });
    expect(validateLookupIP("999.1.1.1")).toMatchObject({
      code: "INVALID_IP",
      hint: expect.stringContaining("999"),
    });
    expect(validateLookupIP("8.8.8.8")).toEqual({ valid: true, ip: "8.8.8.8" });
  });
});

describe("getClientIP", () => {
  it("Cloudflare 헤더, x-forwarded-for의 첫 값 순으로 읽는다", () => {
    expect(
      getClientIP(
        new Headers({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "8.8.8.8" })
      )
    ).toBe("1.1.1.1");
    expect(getClientIP(new Headers({ "x-forwarded-for": "8.8.8.8, 10.0.0.1" }))).toBe("8.8.8.8");
    expect(getClientIP(new Headers())).toBeNull();
  });
});
