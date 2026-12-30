"use client";

import Link from "next/link";
import { CheckList } from "@/components/check-list";
import { CopyButton } from "@/components/copy-button";
import { RidgePrint } from "@/components/ridge-print";
import { FactList, Section } from "@/components/section";
import { SignalCard } from "@/components/signal-card";
import { Button } from "@/components/ui/button";
import { describeBrowser } from "@/lib/browser-facts";
import { countByStatus, type CheckResult } from "@/lib/checks";
import { getExposedSignals } from "@/lib/exposure";
import type { EnhancedFingerprintResult } from "@/lib/fingerprint-enhanced";
import { anonymizerText, known, placeText, riskText } from "@/lib/ip-view";
import { useFingerprint, useIPLookup } from "@/lib/results-store";
import { useChecks } from "@/lib/use-checks";

const textLink = "underline underline-offset-4 hover:text-primary";

export function SummaryView() {
  const { partial, result, failed } = useFingerprint();
  const checks = useChecks();
  const findings = checks?.filter((c) => c.status === "flag" || c.status === "notice") ?? [];

  return (
    <div className="space-y-14">
      <div className="grid gap-10 pt-10 sm:pt-14 md:grid-cols-[1fr_19rem] md:gap-16">
        <div className="flex flex-col justify-between gap-10">
          <Headline result={result} checks={checks} failed={failed} />
          {!failed && <Identifiers result={result} />}
        </div>
        {!failed && <PrintCard result={result} />}
      </div>

      {findings.length > 0 && (
        <Section
          title="살펴볼 값"
          aside={
            <Link href="/fingerprint/checks" className={textLink}>
              점검 {checks?.length}개 모두 보기
            </Link>
          }
        >
          <CheckList checks={findings} />
        </Section>
      )}

      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2">
        <Section title="브라우저와 기기">
          <FactList facts={describeBrowser(partial)} />
        </Section>
        <IPSection />
      </div>

      <Section
        title="신호마다 다른 무늬"
        description="사이트가 방문자를 구분할 때 쓰는 값 14가지입니다. 무늬는 값에서 그려지므로, 다른 브라우저에서 열어 비교하면 어느 값이 다른지 보입니다."
      >
        <SignalCard signals={result && getExposedSignals(result.raw)} />
      </Section>
    </div>
  );
}

function Headline({
  result,
  checks,
  failed,
}: {
  result: EnhancedFingerprintResult | null;
  checks: CheckResult[] | null;
  failed: boolean;
}) {
  const heading = "text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.15]";

  if (failed) {
    return (
      <div role="alert">
        <h1 className={heading}>브라우저를 검사하지 못했습니다</h1>
        <p className="mt-4 mb-6 text-muted-foreground">
          페이지를 새로 고치면 처음부터 다시 검사합니다.
        </p>
        <Button onClick={() => location.reload()}>새로 고침</Button>
      </div>
    );
  }
  if (!result || !checks) {
    return (
      <div role="status">
        <h1 className={heading}>브라우저를 살펴보는 중입니다</h1>
      </div>
    );
  }

  const counts = countByStatus(checks);
  const signals = getExposedSignals(result.raw);
  const exposed = signals.filter((s) => s.exposed).length;

  return (
    <div>
      <h1 className={heading}>
        {counts.flag > 0
          ? `자동화나 위변조로 보이는 값이 ${counts.flag}개 있습니다`
          : "위변조나 자동화 흔적이 없습니다"}
      </h1>
      <p className="mt-5 max-w-[34rem] text-lg text-pretty">
        사이트가 방문자를 구분할 때 쓰는 신호 {signals.length}개 중 {exposed}개를 이
        브라우저에서 읽을 수 있습니다.
      </p>
      <p className="mt-2 text-muted-foreground">
        <Link href="/fingerprint/checks" className={textLink}>
          점검 {checks.length}개
        </Link>
        의 결과는 이상 {counts.flag}, 참고 {counts.notice}, 정상 {counts.pass}, 확인 불가{" "}
        {counts.unknown}입니다.
      </p>
    </div>
  );
}

function Identifiers({ result }: { result: EnhancedFingerprintResult | null }) {
  const hash = result?.combinedHash;
  return (
    <dl className="space-y-4">
      <div>
        <dt className="text-sm font-bold">통합 지문 해시 (SHA-256)</dt>
        <dd className="mt-1 flex items-start gap-2">
          <span className="min-h-12 font-mono text-sm leading-6 break-all">
            {!result && <span className="pending" />}
            {hash}
            {result && !hash && "HTTPS로 접속해야 계산할 수 있습니다"}
          </span>
          {hash && <CopyButton text={hash} label="통합 해시 복사" iconOnly />}
        </dd>
      </div>
      <div>
        <dt className="text-sm font-bold">FingerprintJS ID</dt>
        <dd className="mt-1 font-mono text-sm leading-6 break-all">
          {result ? (result.fingerprintjs?.visitorId ?? "계산하지 못함") : <span className="pending" />}
        </dd>
      </div>
    </dl>
  );
}

function PrintCard({ result }: { result: EnhancedFingerprintResult | null }) {
  const hash = result?.combinedHash;
  return (
    <figure className="border border-foreground bg-card">
      <div className="grid h-80 place-items-center border-b border-foreground">
        {hash && (
          <RidgePrint source={hash} size="large" className="h-[17.5rem] w-[13.5rem] animate-ink" />
        )}
      </div>
      <figcaption className="min-h-[4.5rem] p-3 text-sm text-muted-foreground">
        {result && !hash
          ? "해시를 계산하지 못해 무늬를 그릴 수 없습니다."
          : "통합 해시로 그린 무늬입니다. 설정이 그대로면 다시 와도 같습니다."}
        {result && ` 수집에 ${result.meta.collectionTimeMs.toLocaleString()} ms 걸렸습니다.`}
      </figcaption>
    </figure>
  );
}

function IPSection() {
  const ip = useIPLookup();
  const data = ip.status === "done" ? ip.response.data : undefined;

  return (
    <Section
      title="IP와 위치"
      aside={
        <Link href="/ip" className={textLink}>
          자세히 보기
        </Link>
      }
    >
      {ip.status === "error" ? (
        <div role="alert" className="space-y-3 border-b py-3">
          <p className="font-bold">{ip.error}</p>
          {ip.hint && <p className="text-sm text-muted-foreground">{ip.hint}</p>}
          {ip.canRetry && (
            <Button variant="outline" onClick={ip.retry}>
              다시 시도
            </Button>
          )}
        </div>
      ) : (
        <FactList
          facts={[
            { label: "IP 주소", value: data?.ip, mono: true },
            { label: "위치", value: data && placeText(data) },
            { label: "시간대", value: data && known(data.timezone) },
            { label: "통신사", value: data && (known(data.isp) ?? known(data.organization)) },
            { label: "ASN", value: data && known(data.asn), mono: true },
            { label: "망 종류", value: data && known(data.networkType) },
            { label: "익명화 도구", value: data && anonymizerText(data) },
            { label: "위험 점수", value: data && riskText(data) },
          ]}
        />
      )}
      {ip.status === "done" && ip.response.ipSource === "local" && (
        <p className="mt-3 text-sm text-notice">
          로컬 개발 서버에 접속해, 이 서버를 실행한 컴퓨터의 공인 IP를 보여줍니다.
        </p>
      )}
    </Section>
  );
}
