import { ArrowRight, ShieldCheck, Users } from "lucide-react";
import { Link } from "react-router";
import { PageContainer, PageHeader } from "@/components/layout/page-parts";
import { card, action } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function AdminDashboardPage() {
  return (
    <PageContainer className="py-2 sm:py-4">
      <PageHeader
        eyebrow="Administration Panel"
        title="Welcome to Administration"
        description="Manage Rastro user accounts and keep the community safe."
      />

      <div className="mt-7 grid gap-4 xl:grid-cols-2">
        <section className={cn(card, "flex flex-col p-5 sm:p-7")} aria-labelledby="user-management-title">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Users className="size-5" aria-hidden="true" />
          </span>
          <h2 id="user-management-title" className="mt-4 text-xl font-bold">User Management</h2>
          <p className="mt-2 flex-1 leading-relaxed text-muted-foreground">
            Find accounts, review their details, update personal information, and manage account status.
          </p>
          <Link to="/admin/users" className={cn(action({ size: "sm" }), "mt-5 self-start")}>
            Manage users <ArrowRight aria-hidden="true" />
          </Link>
        </section>

        <section className={cn(card, "p-5 sm:p-7")} aria-labelledby="report-moderation-title">
          <span className="flex size-11 items-center justify-center rounded-full bg-secondary/30 text-secondary-foreground">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <h2 id="report-moderation-title" className="text-xl font-bold">Report Moderation</h2>
            <span className="rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-foreground">Coming soon</span>
          </div>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            Tools for reviewing community reports will be available in a future update.
          </p>
        </section>
      </div>
    </PageContainer>
  );
}
