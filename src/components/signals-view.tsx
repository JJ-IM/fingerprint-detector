"use client";

import { Download, Search } from "lucide-react";
import { memo, useDeferredValue, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { PageTitle, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { CATEGORY_DESCRIPTIONS, CATEGORY_TITLES } from "@/lib/constants";
import { FIELD_DESCRIPTIONS } from "@/lib/field-descriptions";
import { useFingerprint, type FingerprintState } from "@/lib/results-store";
import { checkMissing, checkSuspicious, formatValue, searchableText } from "@/lib/utils";

const CATEGORIES = Object.keys(CATEGORY_TITLES);
/** 그림으로 따로 보여주는 항목 */
const IMAGE_KEYS = new Set(["image", "images"]);

const descriptionOf = (key: string) => FIELD_DESCRIPTIONS[key];

function visibleEntries(data: Record<string, unknown>, query: string) {
  const entries = Object.entries(data).filter(([key]) => !IMAGE_KEYS.has(key));
  if (!query) return entries;
  return entries.filter(([key, value]) =>
    `${key} ${descriptionOf(key) ?? ""} ${searchableText(value)}`.toLowerCase().includes(query)
  );
}

export function SignalsView() {
  const { partial, result } = useFingerprint();
  const [input, setInput] = useState("");
  const query = useDeferredValue(input.trim().toLowerCase());

  const matches = CATEGORIES.map((name) => ({
    name,
    count: partial[name] ? visibleEntries(partial[name], query).length : null,
  }));
  const shown = matches.filter(({ count }) => !query || count);
  const total = matches.reduce((sum, { count }) => sum + (count ?? 0), 0);

  return (
    <>
      <PageTitle title="원시 데이터">
        사이트가 자바스크립트로 읽을 수 있는 값을 가공하지 않고 모두 보여줍니다.
      </PageTitle>

      <div className="mb-10 flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 grow basis-64">
          <span className="sr-only">항목 이름, 값, 설명에서 찾기</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
          />
          <input
            type="search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="항목 이름, 값, 설명에서 찾기"
            className="h-10 w-full rounded-md border border-input bg-card pr-3 pl-9 text-base placeholder:text-muted-foreground"
          />
        </label>
        <p role="status" className="text-sm text-muted-foreground">
          {query ? `${total}개 찾음` : `${total}개 항목`}
        </p>
        <Button variant="outline" disabled={!result} onClick={() => result && download(result)}>
          <Download aria-hidden />
          JSON 내려받기
        </Button>
      </div>

      <div className="gap-12 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)]">
        <nav aria-label="데이터 분류" className="mb-10 lg:mb-0">
          <ul className="flex flex-wrap gap-x-4 lg:sticky lg:top-20 lg:block">
            {shown.map(({ name, count }) => (
              <li key={name}>
                <a
                  href={`#${name}`}
                  className="flex min-h-9 items-center justify-between gap-2 text-sm hover:underline hover:underline-offset-4"
                >
                  {CATEGORY_TITLES[name]}
                  <span className="text-muted-foreground tabular-nums">{count}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-12">
          {shown.map(({ name }) => (
            <CategorySection key={name} name={name} data={partial[name]} query={query} />
          ))}
          {query && shown.length === 0 && (
            <p>
              <strong>{input}</strong>에 맞는 항목이 없습니다. 다른 낱말로 찾아보세요.
            </p>
          )}
        </div>
      </div>
    </>
  );
}

function download(result: NonNullable<FingerprintState["result"]>) {
  // 형식화 배열은 그대로 두면 {"0": …} 꼴이 된다
  const json = JSON.stringify(
    result,
    (_, value) =>
      ArrayBuffer.isView(value) ? Array.from(value as unknown as ArrayLike<number>) : value,
    2
  );
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `fingerprint-${result.meta.collectedAt.slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

const CategorySection = memo(function CategorySection({
  name,
  data,
  query,
}: {
  name: string;
  data: Record<string, unknown> | undefined;
  query: string;
}) {
  return (
    <Section id={name} title={CATEGORY_TITLES[name]} description={CATEGORY_DESCRIPTIONS[name]}>
      {!data && <p className="py-3 text-muted-foreground">읽는 중입니다</p>}
      {data && name === "canvas" && !query && <CanvasImages images={data.images} />}
      {data && (
        <dl>
          {visibleEntries(data, query).map(([key, value]) => (
            <SignalRow key={key} name={key} value={value} />
          ))}
        </dl>
      )}
    </Section>
  );
});

const LONG_VALUE = 180;

function SignalRow({ name, value }: { name: string; value: unknown }) {
  const [expanded, setExpanded] = useState(false);
  const text = formatValue(value);
  const isEmpty = value === null || value === undefined || value === "";
  const isLong = text.length > LONG_VALUE;

  return (
    <div className="grid gap-x-4 border-b py-2 last:border-b-0 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
      <dt>
        <span className="font-mono text-sm break-all">{name}</span>
        {descriptionOf(name) && (
          <span className="block text-[0.8125rem] leading-5 text-muted-foreground">
            {descriptionOf(name)}
          </span>
        )}
      </dt>
      <dd className="flex items-start justify-between gap-2">
        <div className="min-w-0 py-0.5 font-mono text-sm leading-6 break-all">
          {isEmpty ? (
            <span className="font-sans text-muted-foreground">
              {checkMissing(name, value) ? "읽지 못함" : "비어 있음"}
            </span>
          ) : isLong && !expanded ? (
            `${text.slice(0, LONG_VALUE)}…`
          ) : (
            text
          )}
          {checkSuspicious(name, value) && (
            <span className="mt-1 block font-sans text-flag">자동화 도구를 나타내는 값입니다</span>
          )}
          {isLong && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              className="mt-1 block min-h-8 font-sans underline underline-offset-4 hover:text-primary"
            >
              {expanded ? "줄여 보기" : `전체 보기 (${text.length.toLocaleString()}자)`}
            </button>
          )}
        </div>
        {!isEmpty && <CopyButton text={text} label={`${name} 값 복사`} iconOnly />}
      </dd>
    </div>
  );
}

interface CanvasImage {
  name: string;
  description: string;
  image: string;
  hash: string | null;
}

function CanvasImages({ images }: { images: unknown }) {
  if (!Array.isArray(images)) return null;
  return (
    <ul className="mb-4 grid gap-px border bg-border md:grid-cols-3">
      {(images as CanvasImage[]).map(({ name, description, image, hash }) => (
        <li key={name} className="bg-card p-3">
          {/* data URL이라 next/image가 최적화할 것이 없다 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={`${name} 테스트로 그린 그림`} width={280} height={60} className="w-full bg-white" />
          <h3 className="mt-3 text-sm font-bold">{name}</h3>
          <p className="text-[0.8125rem] text-muted-foreground">{description}</p>
          <p className="mt-1 font-mono text-xs leading-5 break-all">{hash ?? "해시 없음"}</p>
        </li>
      ))}
    </ul>
  );
}
