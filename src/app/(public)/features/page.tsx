import { BarChart3, Boxes, CheckCircle2, ClipboardList, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { analyticsCoverage, intelligenceAreas } from "@/data/mock/landing";

const featureIcons = [BarChart3, Users, Boxes, ClipboardList];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          description="A closer look at the analytics-first product areas TasteTrack is designed to support for cafes in Nepal."
          eyebrow="Product"
          title="TasteTrack Product"
        />
        <section className="grid gap-5 md:grid-cols-2">
          {intelligenceAreas.map((feature, index) => {
            const Icon = featureIcons[index];
            return (
              <Card key={feature.title}>
                <CardContent className="p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--foreground)]">
                    {feature.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </section>
        <section className="space-y-6" id="analytics">
          <SectionHeader
            eyebrow="Analytics"
            title="Designed for deeper cafe intelligence."
            description="These capabilities describe the intended analytics surface. Production calculations will be implemented in later milestones."
          />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {analyticsCoverage.map((section) => (
              <Card key={section.title}>
                <CardContent className="p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-[var(--foreground)]">{section.title}</h3>
                    {section.badge ? <Badge variant="warning">{section.badge}</Badge> : null}
                  </div>
                  <ul className="space-y-2 text-sm leading-6 text-[var(--muted-foreground)]">
                    {section.items.map((item) => (
                      <li className="flex items-start gap-2" key={item}>
                        <CheckCircle2
                          className="mt-1 h-3.5 w-3.5 flex-none text-[var(--primary)]"
                          aria-hidden="true"
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
