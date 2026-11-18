"use client";

import { useCallback, useState } from "react";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import type { CoreCursor, CorePage } from "@/services/coreFirestore";

export function useCorePage<T, P extends CorePage<T>>(
  filterKey: string, read: (cursor: CoreCursor | null) => Promise<P>,
) {
  const [position, setPosition] = useState<{ key: string; cursors: CoreCursor[] }>({ key: filterKey, cursors: [] });
  const cursors = position.key === filterKey ? position.cursors : [];
  const cursor = cursors.at(-1) ?? null;
  const load = useCallback(() => read(cursor), [cursor, read]);
  const state = useWorkspaceRead(load);

  return {
    ...state, page: cursors.length + 1,
    previous: cursors.length ? () => setPosition({ key: filterKey, cursors: cursors.slice(0, -1) }) : undefined,
    next: state.data?.next ? () => {
      const nextCursor = state.data?.next;
      if (nextCursor) setPosition({ key: filterKey, cursors: [...cursors, nextCursor] });
    } : undefined,
    refresh(first = false) {
      if (first) setPosition({ key: filterKey, cursors: [] });
      state.retry();
    },
  };
}
