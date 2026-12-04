"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "firebase/auth";
import { CheckCircle2, Minus, Plus, Printer, ShoppingBag, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { SelectField, TextAreaField, TextField } from "@/components/operations/Fields";
import { OperationDialog, OperationEditor } from "@/components/operations/OperationEditor";
import { PosCatalog } from "@/components/operations/PosCatalog";
import { PosCustomer, type PosCustomerSelection } from "@/components/operations/PosCustomer";
import { Button, buttonStyles } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { SaleSubmissionError, submitCheckout, submitOrderCancellation } from "@/services/sales";
import { submitOpenOrder } from "@/services/tableOperations";
import type { SaveOpenOrderInput } from "@/types/tableOperations";
import type { MenuItem } from "@/types/coreDomain";
import { orderTypes, paymentMethods, type CartEntry, type CheckoutInput, type CheckoutResult, type DiscountType, type Order, type OrderType, type PaymentMethod, type SaleDiscount } from "@/types/sales";
import { CoreValidationError, coreErrorMessage } from "@/utils/coreValidation";
import { calculateLineTotal, calculateSale, formatSaleNpr, MAX_CART_LINES, MAX_LINE_QUANTITY, nprToPaisa } from "@/utils/saleMath";

type CartLine = CartEntry & { name: string };

const paymentOptions = Object.entries(paymentMethods) as [PaymentMethod, string][];

function CheckoutDialog({
  user, draft, cart, onClose, onSuccess,
}: {
  user: User; draft: Omit<CheckoutInput, "checkoutId" | "discount" | "paymentMethod">;
  cart: CartLine[]; onClose: () => void; onSuccess: (record: CheckoutResult) => void;
}) {
  const [discountType, setDiscountType] = useState<DiscountType | "">("");
  const [discountAmount, setDiscountAmount] = useState("");
  const [payment, setPayment] = useState<PaymentMethod | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retryInput, setRetryInput] = useState<CheckoutInput | null>(null);
  const waiting = useRef(false);
  const discount: SaleDiscount | null = discountType ? { type: discountType, value: Number(discountAmount) } : null;
  let totals: ReturnType<typeof calculateSale> | null = null;
  let discountError = "";
  try {
    totals = calculateSale(cart, discount);
  } catch (error) {
    discountError = coreErrorMessage(error);
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (waiting.current || !totals || !payment) return;
    waiting.current = true;
    setBusy(true);
    setError("");
    const input = retryInput ?? { ...draft, checkoutId: crypto.randomUUID(), discount, paymentMethod: payment };
    try {
      onSuccess(await submitCheckout(user, input));
    } catch (error) {
      if (error instanceof SaleSubmissionError) {
        const cannotVerify = error.status === 401 || error.status === 403;
        setRetryInput(error.uncertain || (retryInput && cannotVerify) ? input : null);
        setError(error.message);
      } else {
        setRetryInput(input);
        setError("Couldn’t confirm the transaction. Retry this checkout.");
      }
    } finally {
      setBusy(false);
      waiting.current = false;
    }
  }

  return (
    <OperationDialog title="Checkout" description="Review the total and record how the customer paid."
      onClose={() => { if (!retryInput) onClose(); }} waiting={waiting}>
      <form onSubmit={(event) => void confirm(event)} aria-busy={busy}>
        <fieldset disabled={busy || Boolean(retryInput)} className="space-y-5 px-5 py-5 sm:px-7">
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField label="Discount" value={discountType} onChange={(event) => setDiscountType(event.target.value as DiscountType | "")}
              options={[{ value: "", label: "No Discount" }, { value: "fixed", label: "Fixed NPR" }, { value: "percentage", label: "Percentage" }]} />
            {discountType && <TextField label={discountType === "fixed" ? "Amount (NPR)" : "Discount (%)"} type="number" min="0"
              max={discountType === "percentage" ? 100 : calculateSale(cart, null).subtotalNpr} step="0.01" required
              value={discountAmount} onChange={(event) => setDiscountAmount(event.target.value)} />}
          </div>
          {discountError && <p role="alert" className="text-sm text-red-800">{discountError}</p>}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-900">Payment method</legend>
            <div className="grid grid-cols-2 gap-2">
              {paymentOptions.map(([value, label]) => (
                <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium has-checked:border-red-500 has-checked:bg-red-50">
                  <input type="radio" name="payment" value={value} checked={payment === value}
                    onChange={() => setPayment(value)} className="accent-red-700" />{label}
                </label>
              ))}
            </div>
          </fieldset>
        </fieldset>
        {totals && <dl className="mx-5 space-y-2 rounded-lg bg-slate-50 p-4 text-sm sm:mx-7">
          <div className="flex justify-between gap-2"><dt>Subtotal</dt><dd>{formatSaleNpr(totals.subtotalNpr)}</dd></div>
          <div className="flex justify-between gap-2"><dt>Discount</dt><dd>{formatSaleNpr(totals.discountNpr)}</dd></div>
          <div className="flex justify-between gap-2 border-t border-slate-200 pt-2 text-lg font-bold"><dt>Total</dt><dd>{formatSaleNpr(totals.totalNpr)}</dd></div>
        </dl>}
        {error && <p role="alert" className="mx-5 mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 sm:mx-7">{error}</p>}
        <div className="flex justify-end gap-2 px-5 py-5 sm:px-7">
          <Button variant="outline" disabled={busy || Boolean(retryInput)} onClick={onClose}>Back to cart</Button>
          <Button type="submit" disabled={busy || !payment || !totals}>{busy ? "Recording…" : retryInput ? "Retry checkout" : "Record payment"}</Button>
        </div>
      </form>
    </OperationDialog>
  );
}

export function PosWorkspace({
  cafeId, cafeName, branchId, branchName, user, canCreateCustomer, canCancelOrder, orderType,
  table, order, onReload, onSave,
}: {
  cafeId: string; cafeName: string; branchId: string; branchName: string; user: User;
  canCreateCustomer: boolean; canCancelOrder: boolean; orderType: OrderType;
  table?: { id: string; name: string }; order: Order | null; onReload?: () => void; onSave: (id: string) => void;
}) {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>(() => order?.items ?? []);
  const [cartMessage, setCartMessage] = useState("");
  const [customer, setCustomer] = useState<PosCustomerSelection | null>(() => order?.customerId
    ? { id: order.customerId, name: order.customerName ?? "Customer" } : null);
  const [notes, setNotes] = useState(order?.notes ?? "");
  const [reviewing, setReviewing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [removal, setRemoval] = useState<{ line: CartLine; fromQuantity: boolean } | null>(null);
  const [result, setResult] = useState<CheckoutResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [pendingSave, setPendingSave] = useState<SaveOpenOrderInput | null>(null);
  const savingRef = useRef(false);
  const draftId = useRef<string | null>(null);
  const destination = table ? "/tables" : "/takeaway";
  const customerId = customer?.id ?? null;
  const draft = { cafeId, branchId, orderType, customerId, notes,
    items: cart.map(({ menuItemId, quantity, unitPriceNpr }) => ({ menuItemId, quantity, unitPriceNpr })),
  };
  const dirty = !order || customerId !== order.customerId || notes !== (order.notes ?? "")
    || cart.length !== order.items.length || cart.some((line, index) => {
      const saved = order.items[index];
      return line.menuItemId !== saved.menuItemId || line.quantity !== saved.quantity || line.unitPriceNpr !== saved.unitPriceNpr;
    });
  const openOrder = order?.revision ? { id: order.id, revision: order.revision } : undefined;
  const canCheckout = cart.length > 0 && !pendingSave && (order ? !dirty : !table);

  async function save() {
    if (savingRef.current || !cart.length || subtotal == null) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    draftId.current ??= crypto.randomUUID();
    const input = pendingSave ?? {
      ...draft, id: order?.id ?? draftId.current, mutationId: crypto.randomUUID(),
      revision: order?.revision ?? 0, tableId: table?.id ?? null,
    };
    try {
      const record = await submitOpenOrder(user, input);
      setPendingSave(null);
      onSave(record.id);
    } catch (error) {
      setPendingSave(error instanceof SaleSubmissionError && error.uncertain ? input : null);
      setSaveError(error instanceof Error ? error.message : "The order couldn’t be saved. Try again.");
    } finally {
      setSaving(false);
      savingRef.current = false;
    }
  }

  function finish() {
    if (table || order) router.replace(destination);
    else setResult(null);
  }

  const cartQuantity = cart.reduce((count, item) => count + item.quantity, 0);
  let subtotal: number | null = null;
  try {
    subtotal = calculateSale(cart, null).subtotalNpr;
  } catch {
    // The cart remains editable so items can be removed if the total exceeds the supported amount.
  }

  function removeItem(line: CartLine) {
    setCart((rows) => rows.filter(({ menuItemId }) => menuItemId !== line.menuItemId));
    setCartMessage("");
    setRemoval(null);
  }

  function requestRemoval(line: CartLine, fromQuantity: boolean) {
    if (order?.items.some((item) => item.menuItemId === line.menuItemId)) {
      setRemoval({ line, fromQuantity });
    } else {
      removeItem(line);
    }
  }

  function changeQuantity(line: CartLine, by: number) {
    if (line.quantity === 1 && by < 0) {
      requestRemoval(line, true);
      return;
    }
    setCartMessage("");
    setCart((lines) => lines.map((item) => item.menuItemId === line.menuItemId
      ? { ...item, quantity: Math.max(1, Math.min(MAX_LINE_QUANTITY, item.quantity + by)) }
      : item));
  }

  function addItem(item: MenuItem) {
    if (item.status !== "active") {
      setCartMessage(`${item.name} is unavailable.`);
      return;
    }
    let unitPriceNpr: number;
    try {
      unitPriceNpr = nprToPaisa(item.sellingPriceNpr) / 100;
    } catch {
      setCartMessage(`${item.name} has an invalid price. Update its price in Menu.`);
      return;
    }
    const existing = cart.find(({ menuItemId }) => menuItemId === item.id);
    if (existing) {
      if (existing.quantity >= MAX_LINE_QUANTITY) {
        setCartMessage(`The quantity limit for ${item.name} is ${MAX_LINE_QUANTITY}.`);
        return;
      }
      changeQuantity(existing, 1);
    } else if (cart.length >= MAX_CART_LINES) {
      setCartMessage(`An order can contain up to ${MAX_CART_LINES} different items.`);
    } else {
      setCartMessage("");
      setCart((lines) => [...lines, { menuItemId: item.id, name: item.name, quantity: 1, unitPriceNpr }]);
    }
  }

  return (
    <>
      <PageHeader title={table?.name ?? (order ? `Takeaway · ${order.orderNumber}` : "New Takeaway")}
        description={`${cafeName} · ${branchName}${table && !order ? " · This table is currently available." : ""}`} actions={
        <>
          <Link href={destination} className={buttonStyles({ variant: "outline" })}>{table ? "Table floor" : "Open takeaways"}</Link>
          {onReload && <Button variant="outline" onClick={onReload} disabled={saving || Boolean(pendingSave)}>Reload order</Button>}
          <a href="#cart-title" className={buttonStyles({ variant: "outline", className: "md:hidden" })}>View cart ({cartQuantity})</a>
        </>
      } />
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(17rem,0.47fr)] xl:grid-cols-[minmax(0,1fr)_minmax(21rem,0.48fr)]">
        <fieldset disabled={saving || Boolean(pendingSave)} className="min-w-0"><PosCatalog cafeId={cafeId} onAdd={addItem} cartIds={new Set(cart.map(({ menuItemId }) => menuItemId))} /></fieldset>
        <section aria-labelledby="cart-title" className="rounded-xl border border-slate-200 bg-white shadow-sm md:sticky md:top-20">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-4 sm:px-5">
            <ShoppingBag className="size-5 text-red-700" aria-hidden="true" />
            <h2 id="cart-title" className="scroll-mt-24 font-semibold text-slate-950">Current order</h2>
            <span className="ml-auto text-sm text-slate-600">{cartQuantity} {cartQuantity === 1 ? "item" : "items"}</span>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            <fieldset disabled={saving || Boolean(pendingSave)} className="min-w-0 space-y-4">
              <p className="text-sm text-slate-600">{orderTypes[orderType]}{order && ` · ${order.orderNumber} · Open`}</p>
              <PosCustomer cafeId={cafeId} customer={customer} onChange={setCustomer} canCreate={canCreateCustomer} />
              {cart.length === 0
                ? <p className="rounded-lg border border-dashed border-slate-200 px-3 py-8 text-center text-sm text-slate-600">Select a menu item to start the order.</p>
                : <ul className="max-h-[42vh] divide-y divide-slate-100 overflow-y-auto" aria-label="Cart items">
                  {cart.map((line) => (
                    <li key={line.menuItemId} className="py-3 first:pt-0">
                      <div className="flex justify-between gap-2 text-sm">
                        <p className="min-w-0 break-words font-semibold">{line.name}</p>
                        <p className="shrink-0 font-semibold tabular-nums">{formatSaleNpr(calculateLineTotal(line.unitPriceNpr, line.quantity) / 100)}</p>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="mr-auto text-xs text-slate-600">{formatSaleNpr(line.unitPriceNpr)} each</span>
                        <Button variant="outline" size="sm" className="size-9 px-0" onClick={() => changeQuantity(line, -1)}
                          aria-label={`Decrease ${line.name} quantity`}><Minus className="size-4" /></Button>
                        <span className="min-w-5 text-center text-sm font-semibold tabular-nums" aria-label={`${line.name} quantity`}>{line.quantity}</span>
                        <Button variant="outline" size="sm" className="size-9 px-0" onClick={() => changeQuantity(line, 1)}
                          disabled={line.quantity >= MAX_LINE_QUANTITY} aria-label={`Increase ${line.name} quantity`}><Plus className="size-4" /></Button>
                        <Button variant="ghost" size="sm" className="size-9 px-0 text-red-800" aria-label={`Remove ${line.name}`}
                          onClick={() => requestRemoval(line, false)}><Trash2 className="size-4" /></Button>
                      </div>
                    </li>
                  ))}
                </ul>}
              {cartMessage && <p role="status" className="text-sm text-red-800">{cartMessage}</p>}
              {cart.length > 0 && <TextAreaField label="Notes (optional)" placeholder="Less sugar" rows={2} maxLength={500}
                value={notes} onChange={(event) => setNotes(event.target.value)} />}
            </fieldset>
            <div className="space-y-2 border-t border-slate-200 pt-4">
              <div className="mb-3 flex justify-between gap-2 font-semibold text-slate-950">
                <span>Subtotal</span><span className="tabular-nums">{subtotal == null ? "—" : formatSaleNpr(subtotal)}</span>
              </div>
              {subtotal == null && <p role="alert" className="mb-3 text-sm text-red-800">Split this cart into smaller orders.</p>}
              {saveError && <p role="alert" className="text-sm text-red-800">{saveError}</p>}
              {dirty && (table || order) && cart.length > 0 && <p className="text-xs text-slate-600">Save changes before checkout.</p>}
              <div className="grid grid-cols-2 gap-2">
                <Button className="h-11" onClick={() => void save()} disabled={!cart.length || subtotal == null || saving || (!dirty && !pendingSave)}>
                  {saving ? "Saving…" : pendingSave ? "Retry Save" : "Save Order"}
                </Button>
                <Button className="h-11" variant={canCheckout ? "primary" : "outline"} disabled={!canCheckout || subtotal == null || saving}
                  onClick={() => setReviewing(true)}>Checkout</Button>
              </div>
              {order && canCancelOrder && <Button variant="ghost" className="w-full text-red-800" disabled={saving || Boolean(pendingSave)}
                onClick={() => setCancelling(true)}>Cancel Order</Button>}
            </div>
          </div>
        </section>
      </div>
      {reviewing && <CheckoutDialog user={user} cart={cart}
        draft={{ ...draft, ...(openOrder ? { openOrder } : {}) }}
        onClose={() => setReviewing(false)}
        onSuccess={(record) => {
          setResult(record);
          setReviewing(false);
          setCart([]);
          setCartMessage("");
          setCustomer(null);
          setNotes("");
        }} />}
      {removal && <OperationDialog title={`Remove ${removal.line.name} from this order?`}
        description={removal.fromQuantity ? "Reducing the quantity to zero removes this item when you save the order." : "Save the order to apply the removal."}
        onClose={() => setRemoval(null)}>
        <div className="flex flex-wrap justify-end gap-2 px-5 py-4 sm:px-7">
          <Button variant="outline" onClick={() => setRemoval(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => removeItem(removal.line)}>Remove item</Button>
        </div>
      </OperationDialog>}
      {cancelling && order && <OperationEditor title="Cancel this order?"
        description={`The order will be marked cancelled.${table ? " The table will become available." : ""} This action cannot be undone.`}
        destructive cancelLabel="Keep Order" submitLabel="Cancel Order"
        onClose={() => setCancelling(false)} onSuccess={() => router.replace(destination)}
        onSave={async () => {
          try {
            await submitOrderCancellation(user, order);
          } catch (error) {
            throw new CoreValidationError(error instanceof Error ? error.message : "The order couldn’t be cancelled.");
          }
        }} />}
      {result && <OperationDialog title="Payment recorded" onClose={finish}>
        <div className="space-y-4 p-5 sm:p-7">
          <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-4">
            <CheckCircle2 className="size-6 shrink-0 text-emerald-700" aria-hidden="true" />
            <div><p className="text-sm font-medium text-emerald-900">{result.billNumber}</p>
              <p className="text-xl font-bold text-slate-950">{formatSaleNpr(result.totalNpr)}</p></div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Link href={`/bills/${result.billId}?print=1`} className={buttonStyles({ variant: "outline" })}><Printer className="size-4" /> Print Bill</Link>
            <Link href={`/bills/${result.billId}`} className={buttonStyles({ variant: "outline" })}>View Bill</Link>
            <Button onClick={finish}>{table ? "Back to Tables" : order ? "Back to Takeaway" : "New Order"}</Button>
          </div>
        </div>
      </OperationDialog>}
    </>
  );
}
