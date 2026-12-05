"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, Check, CreditCard } from "lucide-react";
import { AccountState } from "@/components/auth/AccountState";
import { AuthLoadingState } from "@/components/auth/AuthLoadingState";
import { AuthField } from "@/components/auth/AuthField";
import { EmailVerification } from "@/components/auth/EmailVerification";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { getRoleConfig } from "@/config/roles";
import { formatPlanPrice, plans, publicPlans, trialDays } from "@/config/plans";
import { useAuth } from "@/providers/AuthProvider";
import { cafeOnboardingName, DEFAULT_BRANCH_NAME, onboardCafe, type CafeDraft } from "@/services/cafeService";
import { coreErrorMessage, optionalEmail, optionalPhone } from "@/utils/coreValidation";

const steps = ["Account", "Cafe details", "Business setup", "Choose a plan", "Review"];
const provinces = ["Koshi", "Madhesh", "Bagmati", "Gandaki", "Lumbini", "Karnali", "Sudurpashchim"];
const selectClass = "block h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm focus:border-red-600 focus:outline-none";
const initialDraft: CafeDraft = {
  name: "", phone: "", email: "", address: "", province: "", district: "",
  municipality: "", businessType: "", primaryBranchName: DEFAULT_BRANCH_NAME, planId: "starter",
};

export default function OnboardingPage() {
  const router = useRouter();
  const { user, profile, role, accessStatus, isLoading, refreshProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(initialDraft);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof CafeDraft, string>>>({});
  const creating = useRef(false);

  useEffect(() => {
    if (isLoading || submitting) return;
    if (!user) router.replace("/login?next=%2Fonboarding");
    else if (role) router.replace(getRoleConfig(role).homePath);
  }, [isLoading, role, router, submitting, user]);

  function updateField<K extends keyof CafeDraft>(field: K, value: CafeDraft[K]) {
    setDraft((previous) => ({ ...previous, [field]: value }));
  }

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating.current) return;
    setError(null);
    const errors: typeof fieldErrors = {};
    function validate(field: keyof CafeDraft, check: (value: string) => unknown) {
      try { check(draft[field]); } catch (error) { errors[field] = coreErrorMessage(error); }
    }
    if (step === 1) {
      validate("name", (value) => cafeOnboardingName(value, "the cafe name"));
      validate("phone", optionalPhone);
      validate("email", optionalEmail);
    }
    if (step === 2) validate("primaryBranchName", (value) => cafeOnboardingName(value, "the primary branch name"));
    setFieldErrors(errors);
    const firstError = Object.keys(errors)[0];
    if (firstError) {
      (event.currentTarget.elements.namedItem(firstError) as HTMLInputElement | null)?.focus();
      return;
    }
    if (step < steps.length - 1) {
      setStep(step + 1);
      return;
    }
    if (!user || accessStatus !== "no_role") return;

    creating.current = true;
    setSubmitting(true);
    try {
      await onboardCafe(user.uid, draft);
      await refreshProfile();
    } catch (error) {
      setError(coreErrorMessage(error));
    } finally {
      creating.current = false;
      setSubmitting(false);
    }
  }

  if ((isLoading || !user || role) && !submitting) return <AuthLoadingState message="Preparing your cafe setup" />;
  if (accessStatus !== "no_role" && !submitting) return <AccountState />;

  const plan = plans[draft.planId];
  const labelClass = "block space-y-1.5 text-sm font-semibold text-slate-800";
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-16">
        <h1 className="text-4xl font-semibold tracking-tight text-slate-950">Set up your cafe</h1>
        <p className="mt-3 text-sm text-slate-600">Create your workspace, primary branch, and trial subscription.</p>
        <div className="mt-4"><EmailVerification /></div>
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[14rem_minmax(0,1fr)]">
          <ol className="flex gap-2 self-start overflow-auto rounded-2xl border border-slate-200 bg-white p-3 md:block md:space-y-1" aria-label="Setup steps">
            {steps.map((label, index) => (
              <li key={label} aria-current={index === step ? "step" : undefined} className={`flex shrink-0 items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-medium ${index === step ? "bg-red-50 text-red-800" : "text-slate-600"}`}>
                <span className="grid size-7 place-items-center rounded-full bg-slate-100 text-xs">{index < step ? <Check className="size-4" /> : index + 1}</span>
                {label}
              </li>
            ))}
          </ol>
          <form onSubmit={advance} noValidate aria-busy={submitting} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <h2 className="mb-6 text-2xl font-semibold tracking-tight">{steps[step]}</h2>
            {step === 0 && (
              <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-4">
                <div className="grid size-10 place-items-center rounded-lg bg-red-100 font-semibold text-red-800">{profile?.displayName.slice(0, 1).toUpperCase() || "T"}</div>
                <div className="min-w-0"><p className="truncate font-semibold">{profile?.displayName}</p><p className="truncate text-sm text-slate-600">{user?.email}</p></div>
              </div>
            )}
            {step === 1 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><AuthField label="Cafe name (required)" name="name"
                  value={draft.name} onChange={(e) => updateField("name", e.target.value)} required maxLength={100} autoComplete="organization" error={fieldErrors.name} /></div>
                <AuthField label="Cafe phone" name="phone" value={draft.phone} onChange={(e) => updateField("phone", e.target.value)}
                  type="tel" maxLength={30} error={fieldErrors.phone} />
                <AuthField label="Cafe email" name="email" value={draft.email} onChange={(e) => updateField("email", e.target.value)}
                  type="email" maxLength={254} error={fieldErrors.email} />
                <label className={labelClass}>Province
                  <select className={selectClass} value={draft.province} onChange={(e) => updateField("province", e.target.value)}>
                    <option value="">Select province</option>{provinces.map((province) => <option key={province}>{province}</option>)}
                  </select>
                </label>
                <label className={labelClass}>District or city
                  <Input value={draft.district} onChange={(e) => updateField("district", e.target.value)} maxLength={100} />
                </label>
                <label className={labelClass}>Municipality
                  <Input value={draft.municipality} onChange={(e) => updateField("municipality", e.target.value)} maxLength={100} />
                </label>
                <label className={labelClass}>Street address
                  <Input value={draft.address} onChange={(e) => updateField("address", e.target.value)} maxLength={250} />
                </label>
              </div>
            )}
            {step === 2 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Business type (optional)
                  <select className={selectClass} value={draft.businessType} onChange={(e) => updateField("businessType", e.target.value)}>
                    <option value="">Select business type</option>
                    {["Cafe", "Bakery cafe", "Coffee shop", "Restaurant cafe", "Other"].map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <AuthField label="Primary branch name" name="primaryBranchName" value={draft.primaryBranchName}
                  onChange={(e) => updateField("primaryBranchName", e.target.value)} required maxLength={100} error={fieldErrors.primaryBranchName} />
              </div>
            )}
            {step === 3 && (
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <legend className="mb-4 text-sm text-slate-600">{trialDays}-day trial. No payment details are needed.</legend>
                {publicPlans.map((option) => (
                  <label key={option.id} className="cursor-pointer rounded-xl border border-slate-200 p-4 has-checked:border-red-500 has-checked:bg-red-50">
                    <span className="flex items-center gap-2 font-semibold">
                      <input type="radio" name="plan" checked={draft.planId === option.id} className="accent-red-700" onChange={() => updateField("planId", option.id)} />
                      {option.name}
                    </span>
                    <span className="mt-2 block text-sm font-medium">{formatPlanPrice(option.monthlyPriceNpr)}{option.monthlyPriceNpr !== null ? " / month" : ""}</span>
                    <span className="mt-1 block text-xs leading-5 text-slate-600">{option.description}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {step === 4 && (
              <div className="space-y-4">
                <dl className="grid gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  {[
                    ["Cafe", draft.name], ["Trial plan", plan.name],
                    ["Primary branch", draft.primaryBranchName.trim() || DEFAULT_BRANCH_NAME], ["Owner", profile?.displayName],
                  ].map(([label, value]) => (
                    <div key={label}><dt className="text-slate-600">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd></div>
                  ))}
                </dl>
                <p className="text-sm text-slate-600"> <Building2 className="mr-1 inline size-4" /> Your cafe starts in pending review. You can open the owner workspace after setup.</p>
                <p className="text-sm text-slate-600"> <CreditCard className="mr-1 inline size-4" /> The selected plan starts as a trial with no payment.</p>
              </div>
            )}
            {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="mt-7 flex justify-between border-t border-slate-100 pt-5">
              {step > 0 ? <Button variant="outline" disabled={submitting} onClick={() => { setStep(step - 1); setError(null); }}><ArrowLeft className="size-4" /> Back</Button> : <span />}
              <Button type="submit" disabled={submitting}>
                {submitting ? "Creating workspace…" : step === steps.length - 1 ? "Create cafe" : "Continue"}
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
