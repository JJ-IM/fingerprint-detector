import { RidgePrint } from "@/components/ridge-print";
import { TIER_LABELS, type ExposedSignal, type SignalTier } from "@/lib/exposure";
import { formatValue } from "@/lib/utils";

const TIERS = Object.keys(TIER_LABELS) as SignalTier[];
const CELL = "flex min-w-0 flex-col bg-card p-3";

/** 십지 지문 카드처럼 신호 하나에 무늬 하나씩 찍은 표 */
export function SignalCard({ signals }: { signals: ExposedSignal[] | null }) {
  return (
    <div>
      <ul className="grid grid-cols-2 gap-px border border-foreground bg-border md:grid-cols-7">
        {signals
          ? signals.map((signal) => <SignalCell key={signal.id} signal={signal} />)
          : Array.from({ length: 14 }, (_, i) => <li key={i} className={`${CELL} h-52`} />)}
      </ul>
      <dl className="mt-4 grid gap-x-8 gap-y-2 text-sm md:grid-cols-3">
        {TIERS.map((tier) => (
          <div key={tier}>
            <dt className="font-bold">{TIER_LABELS[tier].title}</dt>
            <dd className="text-muted-foreground">{TIER_LABELS[tier].description}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted-foreground">
        세 묶음은 일반적인 판단입니다. 방문자 통계로 계산한 확률이 아닙니다.
      </p>
    </div>
  );
}

function SignalCell({ signal }: { signal: ExposedSignal }) {
  const value = signal.exposed ? formatValue(signal.value) : null;
  return (
    <li className={CELL}>
      <h3 className="text-sm leading-5 font-bold md:min-h-10">{signal.label}</h3>
      <div className="grid h-28 place-items-center">
        {value !== null && (
          <RidgePrint source={`${signal.id}:${value}`} className="h-[6.5rem] w-20" />
        )}
      </div>
      <p className="mt-1 line-clamp-2 h-10 font-mono text-xs leading-5 break-all">
        {value ?? (
          <span className="font-sans text-muted-foreground">읽을 수 없음</span>
        )}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{TIER_LABELS[signal.tier].title}</p>
    </li>
  );
}
