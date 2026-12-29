import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getExposedSignals, TIER_LABELS, type SignalTier } from "@/lib/exposure";
import type { FingerprintData } from "@/lib/types";

export default function ExposureCard({
  fingerprint,
  visitorId,
}: {
  fingerprint: FingerprintData;
  visitorId?: string;
}) {
  const signals = getExposedSignals(fingerprint);
  const exposed = signals.filter((s) => s.exposed).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">식별에 쓰이는 신호</CardTitle>
        <p className="text-sm text-muted-foreground">
          {signals.length}개 중 {exposed}개를 읽을 수 있습니다. 묶음은 일반적인
          판단이며 측정한 확률이 아닙니다.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {visitorId && (
          <div className="p-3 rounded-lg bg-secondary/50 border border-border/50">
            <span className="text-xs text-muted-foreground">
              FingerprintJS Visitor ID
            </span>
            <code className="block text-sm font-mono text-primary break-all">
              {visitorId}
            </code>
          </div>
        )}
        {(Object.keys(TIER_LABELS) as SignalTier[]).map((tier) => (
          <div key={tier}>
            <h4 className="text-sm font-medium">{TIER_LABELS[tier].title}</h4>
            <p className="text-xs text-muted-foreground mb-2">
              {TIER_LABELS[tier].description}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {signals
                .filter((s) => s.tier === tier)
                .map((s) => (
                  <Badge
                    key={s.id}
                    variant={s.exposed ? "secondary" : "outline"}
                    className={s.exposed ? "" : "text-muted-foreground"}
                  >
                    {s.label}
                    {!s.exposed && " (읽을 수 없음)"}
                  </Badge>
                ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
