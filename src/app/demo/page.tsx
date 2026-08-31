import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { ROLE_LABELS } from "@/constants/roles";
import { demoRoleCards } from "@/data/mock/demo";

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          description="Choose a role to explore the TasteTrack interface using sample data."
          eyebrow="Demo"
          title="Explore TasteTrack"
        />
        <DemoBanner />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-5">
          {demoRoleCards.map((demo) => (
            <Card key={demo.role}>
              <CardHeader>
                <Badge variant="info">{ROLE_LABELS[demo.role]}</Badge>
                <CardTitle>{demo.title}</CardTitle>
                <CardDescription>{demo.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  className={buttonStyles({ variant: "outline", className: "w-full" })}
                  href={demo.href}
                >
                  Open
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
