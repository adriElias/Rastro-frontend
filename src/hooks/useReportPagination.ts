import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";

export type PaginatedResult<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
};

type RequestState<T> = { key: string; status: "loaded"; result: PaginatedResult<T> }
  | { key: string; status: "error" } | null;

export function useReportPagination<T>(
  loader: (page: number, size: number, signal?: AbortSignal) => Promise<PaginatedResult<T>>,
  size = 12,
  scope = "",
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = useMemo(() => {
    const parsed = Number(searchParams.get("page") ?? "0");
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
  }, [searchParams]);
  const [retry, setRetry] = useState(0);
  const [requestState, setRequestState] = useState<RequestState<T>>(null);
  const requestKey = `${scope}:${page}:${retry}`;

  useEffect(() => {
    const controller = new AbortController();
    loader(page, size, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setRequestState({ key: requestKey, status: "loaded", result });
      })
      .catch(() => {
        if (!controller.signal.aborted) setRequestState({ key: requestKey, status: "error" });
      });
    return () => controller.abort();
  }, [loader, page, requestKey, size]);

  const current = requestState?.key === requestKey;
  const result = current && requestState.status === "loaded" ? requestState.result : null;
  const error = current && requestState.status === "error";
  const navigateToPage = useCallback((nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage === 0) next.delete("page");
    else next.set("page", String(nextPage));
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  return { page, result, loading: !current, error, retry: () => setRetry((value) => value + 1), navigateToPage };
}
