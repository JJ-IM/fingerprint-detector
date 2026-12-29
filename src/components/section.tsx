import type { ReactNode } from "react";

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="pt-10 pb-8 sm:pt-14">
      <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">
        {title}
      </h1>
      {children && <div className="mt-3 max-w-[65ch] text-muted-foreground">{children}</div>}
    </div>
  );
}

/** 굵은 윗선으로 시작하는 서식의 한 칸 */
export function Section({
  title,
  description,
  aside,
  id,
  children,
}: {
  title: string;
  description?: ReactNode;
  aside?: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-label={title} className="border-t-2 border-foreground pt-3">
      <div className="mb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 className="text-lg font-bold">{title}</h2>
          {aside && <div className="text-sm text-muted-foreground">{aside}</div>}
        </div>
        {description && (
          <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

export interface Fact {
  label: string;
  /** undefined: 아직 수집 중, null: 알 수 없음 */
  value: ReactNode | undefined;
  mono?: boolean;
}

export function FactList({ facts }: { facts: Fact[] }) {
  return (
    <dl>
      {facts.map(({ label, value, mono }) => (
        <div
          key={label}
          className="grid grid-cols-[7.5rem_1fr] gap-x-4 border-b py-2 last:border-b-0"
        >
          <dt className="text-sm leading-6 text-muted-foreground">{label}</dt>
          <dd className={mono ? "font-mono text-sm leading-6" : "leading-6"}>
            {value === undefined ? (
              <span className="pending" />
            ) : (
              (value ?? <span className="text-muted-foreground">알 수 없음</span>)
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
