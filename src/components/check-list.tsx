import { Verdict } from "@/components/verdict";
import type { CheckResult } from "@/lib/checks";

const COLUMNS =
  "md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1fr)_5rem] md:gap-x-6";

export function CheckList({ checks }: { checks: CheckResult[] }) {
  return (
    <div>
      <div aria-hidden className={`hidden border-b pb-1.5 text-sm text-muted-foreground ${COLUMNS}`}>
        <span>항목</span>
        <span>측정값</span>
        <span>기준</span>
        <span>판정</span>
      </div>
      <ul>
        {checks.map((check) => (
          <li
            key={check.id}
            className={`relative border-b py-3 last:border-b-0 ${COLUMNS}`}
          >
            <div className="pr-20 md:pr-0">
              <h3 className="font-bold">{check.title}</h3>
              <p className="text-sm text-muted-foreground">{check.why}</p>
            </div>
            <p className="mt-2 font-mono text-sm whitespace-pre-line md:mt-0.5">
              <span className="sr-only">측정값: </span>
              {check.measured}
            </p>
            <p className="mt-1 text-sm text-muted-foreground md:mt-0.5">
              <span className="md:sr-only">기준: </span>
              {check.expected}
            </p>
            <div className="absolute top-3 right-0 md:static">
              <span className="sr-only">판정: </span>
              <Verdict status={check.status} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
