import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  LineChart,
  UploadCloud,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { PublicHeader } from "@/components/layout/PublicHeader";
import {
  analyticsCoverage,
  howTasteTrackWorks,
  intelligenceAreas,
  migrationSources,
  migrationWorkflow,
  productPreviewModules,
} from "@/data/mock/landing";

const intelligenceIcons = [BarChart3, Users, Boxes, ClipboardList];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main>
        <section className="border-b border-[color:var(--border)] bg-[var(--surface)]">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8">
            <div className="max-w-3xl space-y-7">
              <Badge variant="info">Cafe business intelligence for Nepal</Badge>
              <div className="space-y-5">
                <h1 className="text-4xl font-semibold tracking-normal text-[var(--foreground)] sm:text-5xl lg:text-6xl">
                  Turn cafe data into better business decisions.
                </h1>
                <p className="max-w-2xl text-lg leading-8 text-[var(--muted-foreground)]">
                  TasteTrack brings sales, customer, inventory, review and performance
                  analytics together in one business intelligence platform designed for
                  modern cafes. Built with the needs of growing cafes in Nepal in mind.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link className={buttonStyles({ size: "lg" })} href="/register">
                  Start Free Trial
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link className={buttonStyles({ variant: "secondary", size: "lg" })} href="/demo">
                  Explore Demo
                </Link>
                <Link className={buttonStyles({ variant: "outline", size: "lg" })} href="/pricing">
                  View Pricing
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-[color:var(--border)] bg-[var(--surface-muted)] p-3 shadow-[var(--shadow-soft)]">
              <div className="rounded-xl border border-[color:var(--card-border)] bg-white p-4">
                <div className="flex items-center justify-between border-b border-[color:var(--border)] pb-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--foreground)]">
                      Cafe Intelligence Workspace
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Abstract product preview
                    </p>
                  </div>
                  <div className="flex gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-200" />
                    <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
                    <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                  </div>
                </div>
                <div className="grid gap-5 pt-5 lg:grid-cols-[0.72fr_1.28fr]">
                  <div className="space-y-2">
                    {productPreviewModules.map((module) => (
                      <div
                        className="flex items-center gap-2 rounded-md border border-[color:var(--border)] bg-white px-3 py-2 text-sm font-medium text-[var(--foreground)]"
                        key={module}
                      >
                        <span className="h-2 w-2 rounded-full bg-[var(--primary)]" />
                        {module}
                      </div>
                    ))}
                  </div>
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3" aria-hidden="true">
                      <div className="h-24 rounded-lg bg-[var(--surface-muted)] p-3">
                        <div className="h-3 w-16 rounded bg-neutral-200" />
                        <div className="mt-6 h-4 w-24 rounded bg-neutral-300" />
                        <div className="mt-3 h-2 w-full rounded bg-red-100" />
                      </div>
                      <div className="h-24 rounded-lg bg-[var(--surface-muted)] p-3">
                        <div className="h-3 w-20 rounded bg-neutral-200" />
                        <div className="mt-6 h-4 w-20 rounded bg-neutral-300" />
                        <div className="mt-3 h-2 w-4/5 rounded bg-red-100" />
                      </div>
                      <div className="h-24 rounded-lg bg-[var(--surface-muted)] p-3">
                        <div className="h-3 w-14 rounded bg-neutral-200" />
                        <div className="mt-6 h-4 w-24 rounded bg-neutral-300" />
                        <div className="mt-3 h-2 w-2/3 rounded bg-red-100" />
                      </div>
                    </div>
                    <div className="h-56 rounded-lg border border-[color:var(--border)] bg-white p-4">
                      <div className="mb-6 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-[var(--foreground)]">
                            Business Insights
                          </p>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            Non-quantified preview
                          </p>
                        </div>
                        <LineChart className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                      </div>
                      <div className="flex h-28 items-end gap-2" aria-hidden="true">
                        <span className="h-14 flex-1 rounded-t bg-red-100" />
                        <span className="h-20 flex-1 rounded-t bg-red-200" />
                        <span className="h-16 flex-1 rounded-t bg-red-100" />
                        <span className="h-24 flex-1 rounded-t bg-red-300" />
                        <span className="h-18 flex-1 rounded-t bg-red-100" />
                        <span className="h-28 flex-1 rounded-t bg-red-200" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
          <SectionHeader
            eyebrow="Product"
            title="Understand what is happening across your cafe."
            description="TasteTrack is designed around practical intelligence areas that cafe owners and managers already care about."
          />
          <div className="grid gap-4 md:grid-cols-2">
            {intelligenceAreas.map((area, index) => {
              const Icon = intelligenceIcons[index];
              return (
                <div
                  className="border-l border-[color:var(--border)] py-2 pl-5"
                  key={area.title}
                >
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--foreground)]">{area.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                    {area.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section
          className="border-y border-[color:var(--border)] bg-[var(--surface)]"
          id="analytics"
        >
          <div className="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6 lg:px-8">
            <SectionHeader
              eyebrow="Analytics Coverage"
              title="Deep analytics coverage, clearly staged."
              description="These areas describe the analytics surface TasteTrack is designed to support. Advanced functionality is labelled as planned where it is not yet implemented."
            />
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {analyticsCoverage.map((section) => (
                <Card key={section.title}>
                  <CardContent className="p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-[var(--foreground)]">{section.title}</h3>
                      {section.badge ? <Badge variant="warning">{section.badge}</Badge> : null}
                    </div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-normal text-[var(--muted-foreground)]">
                      Designed to eventually provide
                    </p>
                    <ul className="grid gap-2 text-sm leading-6 text-[var(--muted-foreground)]">
                      {section.items.map((item) => (
                        <li className="flex items-start gap-2" key={item}>
                          <CheckCircle2
                            className="mt-1 h-3.5 w-3.5 flex-none text-[var(--primary)]"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    {section.title === "Ambience Analytics" ? (
                      <p className="mt-4 rounded-md bg-[var(--surface-muted)] p-3 text-xs leading-5 text-[var(--muted-foreground)]">
                        Correlation does not necessarily mean causation.
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8" id="how-it-works">
          <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
            <SectionHeader
              eyebrow="How It Works"
              title="From cafe activity to decisions."
              description="The product is designed to keep cafe data organized enough for useful business intelligence."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              {howTasteTrackWorks.map((item, index) => (
                <div
                  className="rounded-lg border border-[color:var(--border)] bg-[var(--surface)] p-5"
                  key={item.step}
                >
                  <span className="text-sm font-semibold text-[var(--primary)]">
                    0{index + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-[var(--foreground)]">
                    {item.step}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-[color:var(--border)] bg-[var(--surface)]">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
            <div className="space-y-5">
              <SectionHeader
                eyebrow="Historical Data Migration"
                title="Bring your cafe history with you."
                description="Cafes adopting TasteTrack may already have useful records in older systems. TasteTrack is designed to support a structured migration process with administrator assistance."
              />
              <div className="flex flex-wrap gap-2">
                {migrationSources.map((source) => (
                  <Badge key={source} variant="neutral">
                    {source}
                  </Badge>
                ))}
              </div>
              <p className="text-sm leading-6 text-[var(--muted-foreground)]">
                Historical data import is planned and under development. This page does
                not claim that arbitrary files can currently be imported.
              </p>
            </div>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center gap-3 border-b border-[color:var(--border)] pb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                    <UploadCloud className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[var(--foreground)]">
                      Planned Migration Workflow
                    </h3>
                    <p className="text-sm text-[var(--muted-foreground)]">
                      Structured import flow for future milestones
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {migrationWorkflow.map((step, index) => (
                    <div className="flex items-center gap-2" key={step}>
                      <span className="rounded-md border border-[color:var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm font-medium text-[var(--foreground)]">
                        {step}
                      </span>
                      {index < migrationWorkflow.length - 1 ? (
                        <ArrowRight
                          className="h-4 w-4 text-[var(--muted-foreground)]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
