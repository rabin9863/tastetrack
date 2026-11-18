"use client";

import { useCallback, useEffect, useState } from "react";

type ReadState<T> =
  | { status: "loading"; data: null; error?: undefined }
  | { status: "error"; data: null; error: unknown }
  | { status: "ready"; data: T; error?: undefined };

export function useWorkspaceRead<T>(read: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ read: typeof read; attempt: number; state: ReadState<T> } | null>(null);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let current = true;
    void Promise.resolve().then(read).then((data) => {
      if (current) setResult({ read, attempt, state: { status: "ready", data } });
    }).catch((error: unknown) => {
      if (process.env.NODE_ENV === "development") {
        const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
        console.warn("TasteTrack workspace read failed", typeof code === "string" ? code : "unknown");
      }
      if (current) setResult({ read, attempt, state: { status: "error", data: null, error } });
    });
    return () => { current = false; };
  }, [attempt, read]);

  const state: ReadState<T> =
    result?.read === read && result.attempt === attempt ? result.state : { status: "loading", data: null };
  return { ...state, retry };
}
