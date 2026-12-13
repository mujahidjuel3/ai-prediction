"use client";

import { buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { apiRequest, formatApiError, type RiskAlert } from "@/lib/api";
import Link from "next/link";
import { useEffect, useState } from "react";

function AlertActions({
  alert,
  pending,
  onUpdate,
}: {
  alert: RiskAlert;
  pending: string | null;
  onUpdate: (alert: RiskAlert, status: "ACKNOWLEDGED" | "RESOLVED") => void;
}) {
  if (alert.status === "RESOLVED") return null;
  return (
    <div className="flex flex-wrap gap-2">
      {alert.status === "OPEN" ? (
        <button
          type="button"
          className={buttonClassName("outline", "sm")}
          disabled={pending === alert.id}
          onClick={() => onUpdate(alert, "ACKNOWLEDGED")}
        >
          Acknowledge
        </button>
      ) : null}
      <button
        type="button"
        className={buttonClassName("primary", "sm")}
        disabled={pending === alert.id}
        onClick={() => onUpdate(alert, "RESOLVED")}
      >
        Resolve
      </button>
    </div>
  );
}

export function AlertsView() {
  const [alerts, setAlerts] = useState<RiskAlert[]>([]);
  const [status, setStatus] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams({ page: String(page), pageSize: "25" });
    if (status !== "all") params.set("status", status);
    apiRequest<RiskAlert[]>(`/alerts?${params}`).then((response) => {
      if (!alive) return;
      setAlerts(response.data);
      setPageCount(response.meta?.totalPages ?? 1);
    }).catch((reason: unknown) => {
      if (alive) setError(formatApiError(reason));
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => { alive = false; };
  }, [page, status, retry]);

  async function updateStatus(alert: RiskAlert, nextStatus: "ACKNOWLEDGED" | "RESOLVED") {
    setPending(alert.id);
    setActionError(null);
    try {
      await apiRequest(`/alerts/${encodeURIComponent(alert.id)}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      setRetry((value) => value + 1);
    } catch (reason) {
      setActionError(formatApiError(reason));
    } finally {
      setPending(null);
    }
  }

  const visible = severity === "all" ? alerts : alerts.filter((alert) => alert.severity === severity);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            id="alert-status"
            label="Status"
            value={status}
            onChange={(event) => { setLoading(true); setStatus(event.target.value); setPage(1); }}
            options={[
              { label: "All statuses", value: "all" },
              { label: "Open", value: "OPEN" },
              { label: "Acknowledged", value: "ACKNOWLEDGED" },
              { label: "Resolved", value: "RESOLVED" },
            ]}
          />
          <Select
            id="alert-severity"
            label="Severity"
            value={severity}
            onChange={(event) => setSeverity(event.target.value)}
            options={[
              { label: "All severities", value: "all" },
              { label: "High", value: "HIGH" },
              { label: "Medium", value: "MEDIUM" },
              { label: "Low", value: "LOW" },
            ]}
          />
        </div>
      </Card>
      {actionError ? <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">Update failed: {actionError}</p> : null}
      {error ? <ErrorState title="Alerts could not be loaded" description={error} onRetry={() => setRetry((value) => value + 1)} /> : null}
      {loading ? <LoadingState label="Loading alerts in your permitted scope" /> : error ? null : (
        <Card>
          {visible.length === 0 ? (
            <EmptyState
              title="No stored alerts"
              description={severity === "all" ? "No alerts were returned for this status." : "No alerts match this severity on the current page."}
            />
          ) : (
            <>
              <ul className="divide-y divide-slate-100 md:hidden">
                {visible.map((alert) => (
                  <li key={alert.id} className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        {alert.student ? (
                          <Link className="font-medium text-primary" href={`/students/${alert.student.id}`}>
                            {alert.student.name}
                            <span className="mt-0.5 block text-xs font-normal text-slate-500">{alert.student.studentNumber}</span>
                          </Link>
                        ) : <p className="text-sm text-slate-500">Student unavailable</p>}
                      </div>
                      <p className="text-xs font-medium text-slate-600">{alert.severity}</p>
                    </div>
                    <p className="text-sm leading-5 break-words text-slate-700">{alert.reason}</p>
                    <dl className="grid grid-cols-1 gap-2 text-sm xs:grid-cols-3">
                      <div>
                        <dt className="text-xs text-slate-500">Category</dt>
                        <dd className="break-words text-slate-800">{alert.category}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Term</dt>
                        <dd className="break-words text-slate-800">{alert.term?.label ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Status</dt>
                        <dd className="text-slate-800">{alert.status}</dd>
                      </div>
                    </dl>
                    <AlertActions alert={alert} pending={pending} onUpdate={(item, nextStatus) => void updateStatus(item, nextStatus)} />
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[1100px] table-fixed text-left text-sm leading-5">
                  <thead className="bg-slate-50 text-[13px] text-slate-600">
                    <tr>
                      <th className="w-[14%] px-4 py-3 pl-5 text-left font-medium">Student</th>
                      <th className="w-[11%] px-4 py-3 text-left font-medium">Category</th>
                      <th className="w-[9%] px-4 py-3 text-left font-medium">Severity</th>
                      <th className="w-[24%] px-4 py-3 text-left font-medium">Reason</th>
                      <th className="w-[12%] px-4 py-3 text-left font-medium">Term</th>
                      <th className="w-[12%] px-4 py-3 text-left font-medium">Status</th>
                      <th className="w-[18%] px-4 py-3 pr-5 text-left font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visible.map((alert) => (
                      <tr key={alert.id} className="align-top hover:bg-slate-50/80">
                        <td className="px-4 py-3 pl-5 break-words">
                          {alert.student ? (
                            <Link className="font-medium text-primary" href={`/students/${alert.student.id}`}>
                              {alert.student.name}
                              <span className="mt-0.5 block text-xs font-normal text-slate-500">{alert.student.studentNumber}</span>
                            </Link>
                          ) : "—"}
                        </td>
                        <td className="px-4 py-3 break-words text-slate-700">{alert.category}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">{alert.severity}</td>
                        <td className="px-4 py-3 break-words whitespace-normal text-slate-700">{alert.reason}</td>
                        <td className="px-4 py-3 break-words text-slate-700">{alert.term?.label ?? "—"}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">{alert.status}</td>
                        <td className="px-4 py-3 pr-5">
                          <AlertActions alert={alert} pending={pending} onUpdate={(item, nextStatus) => void updateStatus(item, nextStatus)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <Pagination page={page} pageCount={pageCount} onPageChange={(nextPage) => { setLoading(true); setPage(nextPage); }} />
        </Card>
      )}
    </div>
  );
}
