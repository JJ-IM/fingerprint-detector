import type { IpApiDetections } from "./ip-api-analyzer";
import {
  calculateRiskLevel,
  type Detection,
  type IPBasicInfo,
  type IPSecurityInfo,
} from "./ip-types";

const hasText = (value: string | null | undefined): value is string =>
  !!value && value !== "Unknown";

const firstText = (...values: string[]) => values.find(hasText) ?? values[0];

/**
 * 위치·네트워크 정보 병합. ProxyCheck를 우선한다.
 *
 * 빈 위치 값을 ip-api로 채우는 것은 두 소스의 국가가 같을 때만 한다.
 * 국가가 다르면 "한 소스의 국가 + 다른 소스의 도시"라는 없는 장소가 만들어진다.
 */
export function mergeBasicInfo(
  proxyCheck: IPBasicInfo,
  ipApi: IPBasicInfo
): IPBasicInfo {
  const network = {
    ip: proxyCheck.ip,
    isp: firstText(proxyCheck.isp, ipApi.isp),
    organization: firstText(proxyCheck.organization, ipApi.organization),
    asn: firstText(proxyCheck.asn, ipApi.asn),
    networkType:
      proxyCheck.networkType !== "Unknown"
        ? proxyCheck.networkType
        : ipApi.networkType,
    hostname: proxyCheck.hostname || ipApi.hostname,
    ipRange: proxyCheck.ipRange || ipApi.ipRange,
  };

  if (!hasText(proxyCheck.countryCode)) return { ...ipApi, ...network };
  if (proxyCheck.countryCode !== ipApi.countryCode) {
    return { ...proxyCheck, ...network };
  }

  const useProxyCheckCoords =
    proxyCheck.latitude !== null && proxyCheck.longitude !== null;
  const coords = useProxyCheckCoords ? proxyCheck : ipApi;
  return {
    ...network,
    country: firstText(proxyCheck.country, ipApi.country),
    countryCode: proxyCheck.countryCode,
    continent: firstText(proxyCheck.continent, ipApi.continent),
    city: firstText(proxyCheck.city, ipApi.city),
    region: firstText(proxyCheck.region, ipApi.region),
    regionCode: firstText(proxyCheck.regionCode, ipApi.regionCode),
    zipCode: firstText(proxyCheck.zipCode, ipApi.zipCode),
    latitude: coords.latitude,
    longitude: coords.longitude,
    timezone: firstText(proxyCheck.timezone, ipApi.timezone),
  };
}

/**
 * 보안 정보 병합.
 *
 * 위협 판정과 위험 점수는 위협 탐지가 전문인 ProxyCheck 값을 그대로 쓴다.
 * ip-api의 proxy는 "Proxy·VPN·Tor"를 묶은 넓은 신호라서, 두 소스가 다르게 말하면
 * 위협으로 단정하지 않고 findSourceConflicts()로 불일치를 드러낸다.
 *
 * hosting은 위협이 아니라 네트워크 종류를 설명하는 값이므로 한쪽만 감지해도 true로 둔다.
 */
export function mergeSecurityInfo(
  proxyCheck: IPSecurityInfo,
  ipApi: IpApiDetections
): IPSecurityInfo {
  return {
    ...proxyCheck,
    isProxy: proxyCheck.isProxy ?? ipApi.proxy,
    isHosting: proxyCheck.isHosting || ipApi.hosting,
  };
}

/** ip-api만 성공했을 때. 제공하지 않는 값은 "감지 안 됨"이 아니라 "알 수 없음"이다. */
export function securityFromIpApi(ipApi: IpApiDetections): IPSecurityInfo {
  return {
    isAnonymous: ipApi.proxy,
    isVPN: null,
    isProxy: ipApi.proxy,
    isTor: null,
    isRelay: null,
    isHosting: ipApi.hosting,
    isScraper: null,
    isCompromised: null,
    hasAttackHistory: null,
    riskScore: null,
    confidenceScore: null,
    riskLevel: calculateRiskLevel(null),
    firstSeen: null,
    lastSeen: null,
    estimatedDevices: { ip: null, subnet: null },
  };
}

export interface SourceConflict {
  field: "proxy" | "hosting" | "country";
  proxycheck: string | boolean;
  ipApi: string | boolean;
}

/** 두 소스가 서로 다르게 답한 항목 */
export function findSourceConflicts(
  proxyCheck: { basic: IPBasicInfo; security: IPSecurityInfo },
  ipApi: { basic: IPBasicInfo; detections: IpApiDetections }
): SourceConflict[] {
  const conflicts: SourceConflict[] = [];
  const { security } = proxyCheck;

  // ip-api의 proxy는 VPN·Tor를 포함하므로 ProxyCheck의 같은 묶음과 비교한다
  const anonymizers: Detection[] = [
    security.isAnonymous,
    security.isProxy,
    security.isVPN,
    security.isTor,
  ];
  if (anonymizers.some((d) => d !== null)) {
    const detected = anonymizers.some(Boolean);
    if (detected !== ipApi.detections.proxy) {
      conflicts.push({
        field: "proxy",
        proxycheck: detected,
        ipApi: ipApi.detections.proxy,
      });
    }
  }

  if (
    security.isHosting !== null &&
    security.isHosting !== ipApi.detections.hosting
  ) {
    conflicts.push({
      field: "hosting",
      proxycheck: security.isHosting,
      ipApi: ipApi.detections.hosting,
    });
  }

  if (
    hasText(proxyCheck.basic.countryCode) &&
    hasText(ipApi.basic.countryCode) &&
    proxyCheck.basic.countryCode !== ipApi.basic.countryCode
  ) {
    conflicts.push({
      field: "country",
      proxycheck: proxyCheck.basic.countryCode,
      ipApi: ipApi.basic.countryCode,
    });
  }
  return conflicts;
}
