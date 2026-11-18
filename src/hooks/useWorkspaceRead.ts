"use client";

import { useCallback, useEffect, useState } from "react";

type ReadState<T> =
  | { status: "loading" | "error"; data: null }
  | { status: "ready"; data: T };

export function useWorkspaceRead<T>(read: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ read: typeof read; attempt: number; state: ReadState<T> } | null>(null);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let current = true;
    void Promise.resolve().then(read).then((data) => {
      if (current) setResult({ read, attempt, state: { status: "ready", data } });
    }).catch((error: unknown) => {
      if (process.env.NODE_ENV === "development") console.warn("TasteTrack workspace read", error);
      if (current) setResult({ read, attempt, state: { status: "error", data: null } });
    });
    return () => { current = false; };
  }, [attempt, read]);

  const state: ReadState<T> =
    result?.read === read && result.attempt === attempt ? result.state : { status: "loading", data: null };
  return { ...state, retry };
}
