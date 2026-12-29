import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { countByStatus, type CheckResult } from "@/lib/checks";

export default function ChecksCard({ checks }: { checks: CheckResult[] }) {
  const counts = countByStatus(checks);
  const findings = checks.filter(
    (c) => c.status === "flag" || c.status === "notice"
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">위변조·자동화 점검</CardTitle>
        <p className="text-sm text-muted-foreground">
          {checks.length}개 점검: 이상 {counts.flag} · 참고 {counts.notice} · 정상{" "}
          {counts.pass} · 확인 불가 {counts.unknown}
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {findings.length === 0 && (
          <p className="text-sm text-safe">이상한 값을 찾지 못했습니다.</p>
        )}
        {findings.map((c) => (
          <div
            key={c.id}
            className="p-3 rounded-lg bg-secondary/30 border border-border/50 text-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{c.title}</span>
              <Badge variant={c.status === "flag" ? "destructive" : "outline"}>
                {c.status === "flag" ? "이상" : "참고"}
              </Badge>
            </div>
            <p className="font-mono text-xs mt-1 break-all whitespace-pre-line">
              {c.measured}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{c.why}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
