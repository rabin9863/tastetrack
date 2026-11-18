"use client";

import { Avatar } from "@/components/ui/Avatar";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuth } from "@/providers/AuthProvider";

export default function CustomerProfilePage() {
  const { profile, user } = useAuth();
  return (
    <>
      <PageHeader title="Your profile" />
      <section className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <Avatar name={profile?.displayName} className="size-12" />
        <div><h2 className="font-semibold">{profile?.displayName}</h2><p className="text-sm text-slate-600">{user?.email}</p>
          {profile?.phoneNumber && <p className="text-sm text-slate-600">{profile.phoneNumber}</p>}</div>
      </section>
    </>
  );
}
