import { useEffect, useMemo, useState } from "react";
import { Loader2, RotateCw, Search, Users } from "lucide-react";
import { Link } from "react-router";
import { Field } from "@/components/auth/field";
import { PageContainer, PageHeader, EmptyState } from "@/components/layout/page-parts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  AdminApiError,
  listAdminUsers,
  type AdminAccountStatus,
  type AdminUserRole,
  type AdminUserPage,
} from "@/services/adminUsers";
import { action, card } from "@/lib/ui";
import { cn } from "@/lib/utils";

type RoleFilter = "ALL" | AdminUserRole;
type StatusFilter = "ALL" | AdminAccountStatus;

const PAGE_SIZE = 20;

function formatRegistrationDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function accountStatusClass(status: AdminAccountStatus) {
  return status === "ACTIVE"
    ? "bg-success/10 text-success"
    : "bg-destructive/10 text-destructive";
}

export function UserManagementPage() {
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [role, setRole] = useState<RoleFilter>("ALL");
  const [accountStatus, setAccountStatus] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(0);
  const [resultState, setResultState] = useState<{ key: string; page: AdminUserPage } | null>(null);
  const [errorState, setErrorState] = useState<{ key: string; error: AdminApiError } | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(searchText.trim()), 300);
    return () => clearTimeout(timeout);
  }, [searchText]);

  const query = useMemo(() => ({
    search: debouncedSearch || undefined,
    role: role === "ALL" ? undefined : role,
    accountStatus: accountStatus === "ALL" ? undefined : accountStatus,
    page,
    size: PAGE_SIZE,
  }), [accountStatus, debouncedSearch, page, role]);
  const requestKey = JSON.stringify([query, retry]);
  const result = resultState?.key === requestKey ? resultState.page : null;
  const error = errorState?.key === requestKey ? errorState.error : null;
  const isLoading = result === null && error === null;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    void listAdminUsers(query, controller.signal)
      .then((nextResult) => {
        if (!active || controller.signal.aborted) return;
        setResultState({ key: requestKey, page: nextResult });
      })
      .catch((requestError: unknown) => {
        if (!active || controller.signal.aborted) return;
        setErrorState({
          key: requestKey,
          error: requestError instanceof AdminApiError
            ? requestError
            : new AdminApiError("Unable to load users. Please try again."),
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [query, requestKey]);

  function updateSearch(value: string) {
    setSearchText(value);
    setPage(0);
  }

  return (
    <PageContainer className="py-2 sm:py-4">
      <PageHeader
        eyebrow="Administration Panel"
        title="User Management"
        description="Search and manage Rastro user accounts."
      />

      <section className={cn(card, "mt-6 p-4 sm:p-5")} aria-label="User filters">
        <div className="grid gap-4 md:grid-cols-[minmax(14rem,1fr)_12rem_12rem]">
          <Field
            label="Search users"
            name="search"
            type="search"
            placeholder="Name, last name or email"
            value={searchText}
            onChange={(event) => updateSearch(event.currentTarget.value)}
            hint={<Search className="size-4 text-muted-foreground" aria-hidden="true" />}
          />
          <div className="flex flex-col gap-2">
            <Label htmlFor="admin-role-filter" className="text-sm font-bold">Filter by role</Label>
            <select
              id="admin-role-filter"
              value={role}
              onChange={(event) => {
                setRole(event.currentTarget.value as RoleFilter);
                setPage(0);
              }}
              className="h-13 w-full rounded-2xl border-2 border-border bg-card px-4 text-base outline-none transition-colors focus:border-primary focus:ring-4 focus:ring-ring/15"
            >
              <option value="ALL">All roles</option>
              <option value="USER">USER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="admin-status-filter" className="text-sm font-bold">Filter by account status</Label>
            <select
              id="admin-status-filter"
              value={accountStatus}
              onChange={(event) => {
                setAccountStatus(event.currentTarget.value as StatusFilter);
                setPage(0);
              }}
              className="h-13 w-full rounded-2xl border-2 border-border bg-card px-4 text-base outline-none transition-colors focus:border-primary focus:ring-4 focus:ring-ring/15"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="BLOCKED">BLOCKED</option>
            </select>
          </div>
        </div>
      </section>

      {error ? (
        <section className={cn(card, "mt-5 p-5")}>
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error.message}
          </p>
          {error.status === 403 ? (
            <p className="mt-2 text-sm text-muted-foreground">Your account is not permitted to access user management.</p>
          ) : null}
          <Button type="button" variant="outline" className="mt-4" onClick={() => setRetry((value) => value + 1)}>
            <RotateCw aria-hidden="true" /> Try again
          </Button>
        </section>
      ) : null}

      {isLoading ? (
        <p role="status" className={cn(card, "mt-5 flex items-center gap-3 p-5 text-muted-foreground")}>
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          Loading users…
        </p>
      ) : null}

      {!isLoading && !error && result?.content.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            Icon={Users}
            title="No users found"
            description="Try another search or clear the selected filters."
          />
        </div>
      ) : null}

      {!isLoading && !error && result && result.content.length > 0 ? (
        <section className={cn(card, "mt-5 overflow-hidden")} aria-label="User results" aria-busy={isLoading}>
          <p className="px-4 py-3 text-sm text-muted-foreground sm:px-5">
            {result.totalElements} {result.totalElements === 1 ? "account" : "accounts"}
          </p>
          <div className="overflow-x-auto" role="region" aria-label="Scrollable user table" tabIndex={0}>
            <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
              <thead className="border-y border-border bg-muted/40 text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 sm:px-5">Name</th>
                  <th scope="col" className="px-4 py-3">Last name</th>
                  <th scope="col" className="px-4 py-3">Email</th>
                  <th scope="col" className="px-4 py-3">Role</th>
                  <th scope="col" className="px-4 py-3">Account status</th>
                  <th scope="col" className="px-4 py-3">Registration date</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.content.map((user) => (
                  <tr key={user.id} className="align-middle">
                    <td className="px-4 py-4 font-bold sm:px-5">{user.name}</td>
                    <td className="px-4 py-4">{user.lastName}</td>
                    <td className="px-4 py-4">{user.email}</td>
                    <td className="px-4 py-4">{user.role}</td>
                    <td className="px-4 py-4">
                      <span className={cn("inline-flex rounded-full px-3 py-1 text-xs font-extrabold", accountStatusClass(user.accountStatus))}>
                        {user.accountStatus}
                      </span>
                    </td>
                    <td className="px-4 py-4">{formatRegistrationDate(user.registrationDate)}</td>
                    <td className="px-4 py-4">
                      <Link className={cn(action({ variant: "outline", size: "sm" }))} to={`/admin/users/${user.id}`}>
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-5">
            <p className="text-sm font-semibold text-muted-foreground">
              Page {result.totalPages === 0 ? 0 : result.page + 1} of {result.totalPages}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={result.first} onClick={() => setPage((value) => Math.max(0, value - 1))}>
                Previous page
              </Button>
              <Button type="button" variant="outline" disabled={result.last} onClick={() => setPage((value) => value + 1)}>
                Next page
              </Button>
            </div>
          </div>
        </section>
      ) : null}
    </PageContainer>
  );
}
