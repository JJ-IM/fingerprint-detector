"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { CopyButton } from "@/components/copy-button";
import { FactList, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Verdict } from "@/components/verdict";
import { formatOffset, offsetOfTimezone } from "@/lib/checks";
import { validateLookupIP } from "@/lib/ip-address";
import type { IPAnalyzeData, IPAnalyzeSuccess } from "@/lib/ip-analyze-response";
import type { Detection } from "@/lib/ip-types";
import { anonymizerText, known, placeText, RISK_LABELS } from "@/lib/ip-view";
import { useIPLookup } from "@/lib/results-store";

const IPMap = dynamic(() => import("@/components/ip-map"), { ssr: false });

export function IPView({ address }: { address: string }) {
  const ip = useIPLookup(address);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 pt-10 pb-10 sm:pt-14">
        <div className="min-w-0">
          <p className="text-muted-foreground">
            {address
              ? "조회한 IP"
              : ip.status === "done" && ip.response.ipSource === "local"
                ? "이 컴퓨터의 IP"
                : "내 IP"}
          </p>
          <h1 className="flex items-center gap-2 font-mono text-2xl font-bold break-all sm:text-4xl">
            {ip.status === "done"
              ? ip.response.data.ip
              : address || (ip.status === "error" ? "확인 불가" : <span className="pending" />)}
            {ip.status === "done" && (
              <CopyButton text={ip.response.data.ip} label="IP 주소 복사" iconOnly />
            )}
          </h1>
        </div>
        <LookupForm showMine={address !== ""} />
      </div>

      {ip.status === "loading" && (
        <p role="status" className="border-t-2 border-foreground pt-3 text-muted-foreground">
          두 곳에 물어보는 중입니다
        </p>
      )}
      {ip.status === "error" && (
        <div role="alert" className="space-y-3 border-t-2 border-flag pt-3">
          <h2 className="text-lg font-bold">{ip.error}</h2>
          {ip.hint && <p className="text-muted-foreground">{ip.hint}</p>}
          {ip.canRetry && <Button onClick={ip.retry}>다시 시도</Button>}
        </div>
      )}
      {ip.status === "done" && <Report response={ip.response} />}

      <CurlUsage />
    </>
  );
}

function LookupForm({ showMine }: { showMine: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = String(new FormData(event.currentTarget).get("ip")).trim();
    const checked = validateLookupIP(input);
    if (!checked.valid) {
      setError(`${checked.error}. ${checked.hint}`);
      return;
    }
    setError(null);
    router.push(`/ip/${checked.ip}`);
  };

  return (
    <form onSubmit={submit} noValidate className="w-full sm:w-[26rem]">
      <div className="flex items-baseline justify-between">
        <label htmlFor="lookup-ip" className="text-sm font-bold">
          다른 IP 조회
        </label>
        {showMine && (
          <Link href="/ip" className="text-sm underline underline-offset-4 hover:text-primary">
            내 IP 보기
          </Link>
        )}
      </div>
      <div className="mt-1.5 flex gap-2">
        <input
          id="lookup-ip"
          name="ip"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="8.8.8.8"
          aria-invalid={error !== null}
          aria-describedby={error ? "lookup-error" : undefined}
          className="h-10 min-w-0 grow rounded-md border border-input bg-card px-3 font-mono text-base placeholder:text-muted-foreground aria-invalid:border-flag"
        />
        <Button type="submit">조회</Button>
      </div>
      {error && (
        <p id="lookup-error" role="alert" className="mt-1.5 text-sm text-flag">
          {error}
        </p>
      )}
    </form>
  );
}

function Report({ response }: { response: IPAnalyzeSuccess }) {
  const { data, ipSource, sources } = response;
  const failed = [
    !sources.proxycheck.success && "ProxyCheck",
    !sources.ipApi.success && "ip-api",
  ].filter(Boolean);

  return (
    <div className="space-y-14">
      {(ipSource === "local" || failed.length > 0) && (
        <div className="space-y-1 text-notice">
          {ipSource === "local" && (
            <p>로컬 개발 서버에 접속해, 이 서버를 실행한 컴퓨터의 공인 IP를 보여줍니다.</p>
          )}
          {failed.length > 0 && (
            <p>{failed.join(", ")}에서 답을 받지 못해 일부 항목이 비어 있습니다.</p>
          )}
        </div>
      )}

      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2">
        <Section title="위치" description="IP 등록 정보로 추정한 위치라 실제와 수십 km 이상 다를 수 있습니다.">
          <div className="h-64 border">
            {data.latitude !== null && data.longitude !== null ? (
              <IPMap latitude={data.latitude} longitude={data.longitude} />
            ) : (
              <p className="grid h-full place-items-center text-muted-foreground">
                좌표를 알 수 없습니다
              </p>
            )}
          </div>
          <FactList facts={placeFacts(data)} />
        </Section>
        <div className="space-y-14">
          <Section title="위험 점수">
            <RiskScale data={data} />
          </Section>
          <Section title="네트워크">
            <FactList facts={networkFacts(data)} />
          </Section>
        </div>
      </div>

      <SourceTable response={response} />
      {data.operator && <OperatorSection operator={data.operator} />}
    </div>
  );
}

function placeFacts(data: IPAnalyzeData) {
  const offset = data.timezone ? offsetOfTimezone(data.timezone, new Date()) : null;
  return [
    { label: "위치", value: placeText(data) },
    { label: "국가 코드", value: known(data.countryCode), mono: true },
    { label: "대륙", value: known(data.continent) },
    { label: "우편번호", value: known(data.zipCode), mono: true },
    {
      label: "좌표",
      value:
        data.latitude !== null && data.longitude !== null
          ? `${data.latitude}, ${data.longitude}`
          : null,
      mono: true,
    },
    {
      label: "시간대",
      value:
        offset === null ? (
          known(data.timezone)
        ) : (
          <>
            {data.timezone} <span className="whitespace-nowrap">({formatOffset(offset)})</span>
          </>
        ),
    },
    { label: "통화", value: known(data.currency) },
  ];
}

function networkFacts(data: IPAnalyzeData) {
  const { ip, subnet } = data.estimatedDevices;
  const seen = (iso: string | null) => (iso ? new Date(iso).toLocaleString("ko-KR") : null);
  return [
    { label: "통신사", value: known(data.isp) },
    { label: "조직", value: known(data.organization) },
    { label: "ASN", value: known(data.asn), mono: true },
    { label: "망 종류", value: known(data.networkType) },
    { label: "호스트 이름", value: known(data.hostname), mono: true },
    { label: "IP 대역", value: known(data.ipRange), mono: true },
    {
      label: "추정 기기 수",
      value: ip === null && subnet === null ? null : `이 IP ${ip ?? "?"}대, 대역 ${subnet ?? "?"}대`,
    },
    // 위협으로 감지된 적이 있는 IP에만 있는 값이다
    ...(data.firstSeen ? [{ label: "처음 감지", value: seen(data.firstSeen) }] : []),
    ...(data.lastSeen ? [{ label: "마지막 감지", value: seen(data.lastSeen) }] : []),
  ];
}

function RiskScale({ data }: { data: IPAnalyzeData }) {
  const { riskScore, riskLevel, confidenceScore } = data;
  if (riskScore === null) {
    return (
      <p>
        <strong className="text-2xl">알 수 없음</strong>
        <span className="mt-1 block text-sm text-muted-foreground">
          위험 점수는 ProxyCheck만 제공하는데 이번에는 답을 받지 못했습니다.
        </span>
      </p>
    );
  }
  return (
    <div>
      <p className="flex items-baseline gap-3">
        <strong className="text-5xl leading-none tabular-nums">{riskScore}</strong>
        <span className="text-muted-foreground">/ 100</span>
        <span className="text-lg font-bold">{RISK_LABELS[riskLevel]}</span>
      </p>
      <div aria-hidden className="mt-5">
        <div className="relative h-3 border border-foreground bg-card">
          <div
            className={riskScore > 50 ? "h-full bg-flag" : "h-full bg-foreground"}
            style={{ width: `${riskScore}%` }}
          />
          {[25, 50, 75].map((at) => (
            <span
              key={at}
              className="absolute top-full h-1.5 border-l border-foreground"
              style={{ left: `${at}%` }}
            />
          ))}
        </div>
        <div className="mt-2 grid grid-cols-4 text-center text-xs text-muted-foreground">
          <span>낮음</span>
          <span>보통</span>
          <span>높음</span>
          <span>매우 높음</span>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        ProxyCheck가 매긴 점수입니다. 데이터센터 IP는 다른 문제가 없어도 보통 33점입니다.
        {confidenceScore !== null && ` ProxyCheck가 밝힌 판정 신뢰도는 ${confidenceScore}%입니다.`}
      </p>
    </div>
  );
}

const ANSWERS = new Map<Detection | undefined, string>([
  [true, "감지"],
  [false, "아님"],
  [null, "알 수 없음"],
  [undefined, "제공 안 함"],
]);

interface DetectionRow {
  label: string;
  meaning: string;
  proxycheck: Detection | undefined;
  /** undefined: 이 소스가 다루지 않는 항목 */
  ipApi: Detection | undefined;
  final: Detection;
  /** 감지되어도 위협은 아닌 항목 */
  neutral?: boolean;
}

function SourceTable({ response }: { response: IPAnalyzeSuccess }) {
  const { data, detections, conflicts, sources, meta } = response;
  const pc = detections.proxycheck;
  const api = detections.ipApi;
  // 답을 받지 못한 소스는 "제공 안 함"이 아니라 "알 수 없음"이다
  const fromPC = (value: Detection | undefined) => (pc ? value : null);
  const fromApi = (value: Detection | undefined) => (api ? value : null);

  const rows: DetectionRow[] = [
    { label: "VPN", meaning: "VPN 서버로 알려진 IP", proxycheck: fromPC(pc?.isVPN), ipApi: undefined, final: data.vpn },
    { label: "프록시", meaning: "ip-api는 VPN과 Tor까지 묶어 답합니다", proxycheck: fromPC(pc?.isProxy), ipApi: fromApi(api?.proxy), final: data.proxy },
    { label: "Tor", meaning: "Tor 출구 노드", proxycheck: fromPC(pc?.isTor), ipApi: undefined, final: data.tor },
    { label: "릴레이", meaning: "iCloud 비공개 릴레이 같은 서비스", proxycheck: fromPC(pc?.isRelay), ipApi: undefined, final: data.relay, neutral: true },
    { label: "호스팅", meaning: "데이터센터나 클라우드", proxycheck: fromPC(pc?.isHosting), ipApi: fromApi(api?.hosting), final: data.hosting, neutral: true },
    { label: "봇", meaning: "웹 페이지를 긁어 가는 IP", proxycheck: fromPC(pc?.isScraper), ipApi: undefined, final: data.scraper },
    { label: "침해된 기기", meaning: "악성코드에 감염된 것으로 알려진 IP", proxycheck: fromPC(pc?.isCompromised), ipApi: undefined, final: data.compromised },
    { label: "공격 이력", meaning: "공격에 쓰인 기록", proxycheck: fromPC(pc?.hasAttackHistory), ipApi: undefined, final: data.attackHistory },
    { label: "모바일 회선", meaning: "이동통신망", proxycheck: undefined, ipApi: fromApi(api?.mobile), final: data.mobile, neutral: true },
  ];
  const countryConflict = conflicts.find((c) => c.field === "country");
  const cell = "py-2.5 pr-2 align-top md:pr-4";

  return (
    <Section
      title="감지 결과"
      description={`두 곳의 답을 나란히 보여줍니다. 답이 다르면 위협 판정은 이 분야를 전문으로 하는 ProxyCheck를 따르고, 호스팅은 한쪽만 감지해도 감지로 봅니다. ${anonymizerText(data) ? "" : "익명화 도구 일부는 이번에 확인하지 못했습니다."}`}
      aside={
        meta.cached
          ? "10분 안에 조회한 결과를 다시 보여줍니다"
          : `응답 시간 ProxyCheck ${latency(sources.proxycheck.success, meta.responseTime.proxycheck)}, ip-api ${latency(sources.ipApi.success, meta.responseTime.ipApi)}`
      }
    >
      <table className="w-full table-fixed text-left">
        <thead>
          <tr className="border-b text-sm text-muted-foreground">
            <th scope="col" className="w-[26%] pr-2 pb-1.5 font-normal md:w-[40%]">항목</th>
            <th scope="col" className="pr-2 pb-1.5 font-normal">ProxyCheck</th>
            <th scope="col" className="pr-2 pb-1.5 font-normal">ip-api</th>
            <th scope="col" className="pb-1.5 font-normal">결과</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const differs =
              typeof row.proxycheck === "boolean" &&
              typeof row.ipApi === "boolean" &&
              row.proxycheck !== row.ipApi;
            return (
              <tr key={row.label} className="border-b last:border-b-0">
                <th scope="row" className={`${cell} font-bold`}>
                  {row.label}
                  <span className="hidden text-sm font-normal text-muted-foreground md:block">
                    {row.meaning}
                  </span>
                </th>
                <td className={`${cell} text-sm leading-6`}>{ANSWERS.get(row.proxycheck)}</td>
                <td className={`${cell} text-sm leading-6`}>{ANSWERS.get(row.ipApi)}</td>
                <td className="py-2.5 align-top">
                  <DetectionVerdict detected={row.final} neutral={row.neutral} />
                  {differs && <span className="mt-1 block text-sm text-notice">답이 서로 다름</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {countryConflict && (
        <p className="mt-3 text-sm text-notice">
          국가도 서로 다르게 답했습니다. ProxyCheck {String(countryConflict.proxycheck)}, ip-api{" "}
          {String(countryConflict.ipApi)}. 위치는 ProxyCheck를 따릅니다.
        </p>
      )}
    </Section>
  );
}

const latency = (success: boolean, ms: number | null) =>
  success && ms !== null ? `${ms} ms` : "응답 없음";

function DetectionVerdict({ detected, neutral }: { detected: Detection; neutral?: boolean }) {
  if (detected === null) return <Verdict status="unknown" label="알 수 없음" />;
  if (!detected) return <Verdict status="pass" label="아님" />;
  return <Verdict status={neutral ? "notice" : "flag"} label="감지" />;
}

function OperatorSection({ operator }: { operator: NonNullable<IPAnalyzeData["operator"]> }) {
  return (
    <Section title="VPN 운영사">
      <FactList
        facts={[
          { label: "이름", value: known(operator.name) },
          { label: "사이트", value: known(operator.url), mono: true },
          { label: "익명성", value: known(operator.anonymity) },
          { label: "인지도", value: known(operator.popularity) },
          { label: "프로토콜", value: operator.protocols.join(", ") || null },
          {
            label: "접속 기록",
            value:
              operator.noLogs === null
                ? null
                : operator.noLogs
                  ? "남기지 않는다고 밝힘"
                  : "남김",
          },
        ]}
      />
    </Section>
  );
}

const noSubscription = () => () => {};

function CurlUsage() {
  const host = useSyncExternalStore(noSubscription, () => location.host, () => "ip.zer0.kr");
  const commands = [
    { label: "내 IP", command: `curl -L ${host}` },
    { label: "다른 IP", command: `curl -L ${host}/8.8.8.8` },
  ];
  return (
    <div className="mt-14">
      <Section title="터미널에서 조회" description="같은 결과를 JSON으로 받습니다.">
        <ul>
          {commands.map(({ label, command }) => (
            <li key={label} className="flex items-center gap-4 border-b py-1 last:border-b-0">
              <span className="w-16 shrink-0 text-sm text-muted-foreground">{label}</span>
              <code className="min-w-0 grow font-mono text-sm">{command}</code>
              <CopyButton text={command} label={`${label} 조회 명령 복사`} iconOnly />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
