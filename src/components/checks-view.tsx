"use client";

import { CheckList } from "@/components/check-list";
import { PageTitle, Section } from "@/components/section";
import { Verdict } from "@/components/verdict";
import {
  CHECK_GROUPS,
  countByStatus,
  type CheckGroup,
  type CheckStatus,
} from "@/lib/checks";
import { useFingerprint } from "@/lib/results-store";
import { useChecks } from "@/lib/use-checks";

const GROUPS = Object.keys(CHECK_GROUPS) as CheckGroup[];

const LEGEND: Array<[CheckStatus, string]> = [
  ["flag", "일반 브라우저에서는 나오지 않는 값"],
  ["notice", "정상 환경에서도 나올 수 있지만 알아둘 값"],
  ["pass", "기준에 맞는 값"],
  ["unknown", "이 브라우저에서는 잴 수 없는 값"],
];

export function ChecksView() {
  const checks = useChecks();
  const { failed } = useFingerprint();
  const counts = checks && countByStatus(checks);

  return (
    <>
      <PageTitle title="위변조와 자동화 점검">
        브라우저가 답한 값이 서로 맞는지, 누군가 바꾼 흔적이 있는지 확인합니다. 점수로
        합치지 않고 측정한 값과 기준을 그대로 보여줍니다.
      </PageTitle>

      <dl className="mb-12 grid grid-cols-2 gap-px border border-foreground bg-border md:grid-cols-4">
        {LEGEND.map(([status, meaning]) => (
          <div key={status} className="bg-card p-4">
            <dt>
              <Verdict status={status} />
            </dt>
            <dd>
              <span className="text-3xl font-bold tabular-nums">
                {counts ? counts[status] : <span className="pending w-[1ch]" />}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">{meaning}</span>
            </dd>
          </div>
        ))}
      </dl>

      {failed && (
        <p role="alert" className="font-bold">
          브라우저를 검사하지 못했습니다. 페이지를 새로 고쳐주세요.
        </p>
      )}
      <div className="space-y-12">
        {GROUPS.map((group) => (
          <Section
            key={group}
            title={CHECK_GROUPS[group].title}
            description={CHECK_GROUPS[group].description}
          >
            {checks ? (
              <CheckList checks={checks.filter((c) => c.group === group)} />
            ) : (
              !failed && <p className="py-3 text-muted-foreground">확인하는 중입니다</p>
            )}
          </Section>
        ))}
      </div>
    </>
  );
}
