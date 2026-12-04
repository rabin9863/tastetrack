"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { coreErrorMessage } from "@/utils/coreValidation";

export function OperationDialog({
  title, description, onClose, children, waiting,
}: {
  title: string; description?: string; onClose: () => void; children: ReactNode;
  waiting?: React.RefObject<boolean>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); if (!waiting?.current) onClose(); }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl backdrop:bg-slate-950/45">
      <header className="border-b border-slate-100 px-5 py-5 sm:px-7">
        <h2 id={titleId} className="text-xl font-semibold tracking-tight text-slate-950">{title}</h2>
        {description && <p id={descriptionId} className="mt-1 text-sm leading-6 text-slate-600">{description}</p>}
      </header>
      {children}
    </dialog>
  );
}

export function OperationEditor({
  title, description, submitLabel = "Save changes", cancelLabel = "Cancel", destructive = false, onSave, onClose, onSuccess, children,
}: {
  title: string; description?: string; submitLabel?: string; cancelLabel?: string; destructive?: boolean; children?: ReactNode;
  onSave: (form: FormData) => Promise<unknown>; onClose: () => void; onSuccess: () => void;
}) {
  const waiting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (waiting.current) return;
    const data = new FormData(event.currentTarget);
    waiting.current = true;
    setBusy(true);
    setError("");
    try {
      await onSave(data);
      onSuccess();
      onClose();
    } catch (error) {
      setError(coreErrorMessage(error));
    } finally {
      waiting.current = false;
      setBusy(false);
    }
  }

  return (
    <OperationDialog title={title} description={description} onClose={onClose} waiting={waiting}>
      <form onSubmit={(event) => void submit(event)} aria-busy={busy}>
        {children && <fieldset disabled={busy} className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-7">{children}</fieldset>}
        {error && <p role="alert" className="mx-5 mb-3 mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 sm:mx-7">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4 sm:px-7">
          <Button variant="outline" onClick={onClose} disabled={busy}>{cancelLabel}</Button>
          <Button variant={destructive ? "danger" : "primary"} type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel}</Button>
        </div>
      </form>
    </OperationDialog>
  );
}
