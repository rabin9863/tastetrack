import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Input } from "@/components/ui/Input";
import type { Branch } from "@/types";

const fieldStyle = "block min-w-0 space-y-1.5 text-sm font-medium text-slate-800";
const controlStyle = "w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100";

export function TextField({ label, wide, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; wide?: boolean }) {
  return (
    <label className={`${fieldStyle} ${wide ? "sm:col-span-2" : ""}`}>
      <span>{label}</span>
      <Input pattern={props.required && (!props.type || props.type === "text") ? ".*\\S.*" : undefined} {...props} />
    </label>
  );
}

export function TextAreaField({ label, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className={`${fieldStyle} sm:col-span-2`}>
      <span>{label}</span>
      <textarea {...props} rows={props.rows ?? 3} className={`${controlStyle} py-2`} />
    </label>
  );
}

export function SelectField({
  label, options, ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: readonly { value: string; label: string }[] }) {
  const id = useId();
  return (
    <div className={fieldStyle}>
      <label htmlFor={props.id ?? id} className="block">{label}</label>
      <select {...props} id={props.id ?? id} className={`${controlStyle} ${props.multiple ? "py-2" : "h-11"}`}>
        {options.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
      </select>
    </div>
  );
}

export function BranchField({ label = "Branch", branches, emptyLabel, retainedId, ...props }:
  SelectHTMLAttributes<HTMLSelectElement> & { label?: string; branches: readonly Branch[]; emptyLabel?: string; retainedId?: string }) {
  return <SelectField {...props} label={label} options={[
    ...(emptyLabel ? [{ value: "", label: emptyLabel }] : []),
    ...(retainedId && !branches.some(({ id }) => id === retainedId) ? [{ value: retainedId, label: "Assigned branch" }] : []),
    ...branches.map(({ id, name, status }) => ({ value: id, label: status === "inactive" ? `${name} (inactive)` : name })),
  ]} />;
}

export const statusLabels = {
  active: "Active", inactive: "Inactive", out_of_stock: "Out of stock",
} as const;

export const statusOptions = [
  { value: "active", label: statusLabels.active },
  { value: "inactive", label: statusLabels.inactive },
] as const;

export function fieldText(form: FormData, key: string) {
  return String(form.get(key) ?? "");
}

export function fieldNumber(form: FormData, key: string) {
  const value = fieldText(form, key).trim();
  return value ? Number(value) : null;
}
