"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

export interface ManagementAction {
  title: string;
  description: string;
  confirmLabel: string;
  execute: () => Promise<void>;
}

export function ManagementDialog({
  action, onClose, onSuccess, children,
}: {
  action: ManagementAction;
  onClose: () => void;
  onSuccess: () => void;
  children?: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const confirming = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function confirm() {
    if (confirming.current) return;
    confirming.current = true;
    setBusy(true);
    setError(false);
    try {
      await action.execute();
      onSuccess();
      onClose();
    } catch (error) {
      if (process.env.NODE_ENV === "development") console.warn("TasteTrack management action", error);
      setError(true);
      setBusy(false);
      confirming.current = false;
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="management-title" onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl backdrop:bg-slate-950/40">
      <h2 id="management-title" className="text-xl font-semibold">{action.title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">{action.description}</p>
      {children}
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Unable to save this change. Verify your access and try again.</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button onClick={() => void confirm()} disabled={busy}>{busy ? "Saving…" : action.confirmLabel}</Button>
      </div>
    </dialog>
  );
}
