import { useEffect, useSyncExternalStore } from "react";
import { collectFingerprint, type EnhancedFingerprintResult } from "./fingerprint-enhanced";
import type { IPAnalyzeResponse, IPAnalyzeSuccess } from "./ip-analyze-response";
import type { FingerprintData } from "./types";

/**
 * 수집 결과를 모듈 수준에 두어, 페이지를 옮겨 다녀도 다시 수집하거나 조회하지 않는다.
 * 컴포넌트가 훅을 처음 쓸 때 시작한다.
 */
function createStore<T>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    initial,
    get: () => state,
    set(next: T) {
      state = next;
      listeners.forEach((notify) => notify());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

type Store<T> = ReturnType<typeof createStore<T>>;

const useStore = <T,>(store: Store<T>) =>
  useSyncExternalStore(store.subscribe, store.get, () => store.initial);

export interface FingerprintState {
  /** 지금까지 끝난 카테고리만 들어 있다 */
  partial: Partial<FingerprintData>;
  /** 모두 끝난 뒤의 결과 */
  result: EnhancedFingerprintResult | null;
  failed: boolean;
}

const fingerprintStore = createStore<FingerprintState>({
  partial: {},
  result: null,
  failed: false,
});
let fingerprintStarted = false;

function startFingerprint() {
  if (fingerprintStarted) return;
  fingerprintStarted = true;
  const update = (patch: Partial<FingerprintState>) =>
    fingerprintStore.set({ ...fingerprintStore.get(), ...patch });

  collectFingerprint((name, data) =>
    update({ partial: { ...fingerprintStore.get().partial, [name]: data } })
  ).then(
    (result) => update({ result, partial: result.raw }),
    (error) => {
      console.error("[Fingerprint] collection failed:", error);
      update({ failed: true });
    }
  );
}

export function useFingerprint(): FingerprintState {
  useEffect(startFingerprint, []);
  return useStore(fingerprintStore);
}

export type IPState =
  | { status: "loading" }
  | { status: "done"; response: IPAnalyzeSuccess }
  | { status: "error"; error: string; hint?: string; canRetry: boolean };

const ipStores = new Map<string, Store<IPState>>();

function getIPStore(address: string): Store<IPState> {
  let store = ipStores.get(address);
  if (!store) {
    store = createStore<IPState>({ status: "loading" });
    ipStores.set(address, store);
  }
  return store;
}

const requested = new Set<string>();

async function lookup(address: string) {
  const store = getIPStore(address);
  store.set({ status: "loading" });
  try {
    const query = address ? `?ip=${encodeURIComponent(address)}` : "";
    const response = await fetch(`/api/ip/analyze${query}`);
    const body: IPAnalyzeResponse = await response.json();
    store.set(
      body.success
        ? { status: "done", response: body }
        : {
            status: "error",
            error: body.error,
            hint: body.hint,
            canRetry: response.status !== 400,
          }
    );
  } catch {
    store.set({
      status: "error",
      error: "서버에 연결하지 못했습니다",
      hint: "인터넷 연결을 확인한 뒤 다시 시도해주세요",
      canRetry: true,
    });
  }
}

/** address가 빈 문자열이면 접속자 자신의 IP를 조회한다 */
export function useIPLookup(address = ""): IPState & { retry: () => void } {
  const state = useStore(getIPStore(address));
  useEffect(() => {
    if (requested.has(address)) return;
    requested.add(address);
    void lookup(address);
  }, [address]);
  return { ...state, retry: () => void lookup(address) };
}
