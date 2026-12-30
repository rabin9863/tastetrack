"use client";

import { fieldText, TextField } from "./Fields";
import type { Branch, Cafe } from "@/types";

const fields = [
  { name: "name", label: "Name", maxLength: 100 },
  { name: "phone", label: "Business phone", maxLength: 24 },
  { name: "address", label: "Street address", maxLength: 250 },
  { name: "province", label: "Province", maxLength: 60 },
  { name: "district", label: "District", maxLength: 100 },
  { name: "municipality", label: "Municipality", maxLength: 100 },
] as const;

export function workspaceContactInput(form: FormData) {
  return Object.fromEntries(fields.map(({ name }) => [name, fieldText(form, name)]));
}

export function WorkspaceContactFields({ record, kind }: { record?: Branch | Cafe; kind: "Cafe" | "Branch" }) {
  return fields.map(({ name, label, maxLength }) => <TextField key={name} name={name}
    label={name === "name" ? `${kind} name` : label} maxLength={maxLength} required={name === "name"}
    type={name === "phone" ? "tel" : "text"} defaultValue={record?.[name] ?? ""} wide={name === "address"} />);
}
