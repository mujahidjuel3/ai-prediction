"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { apiData, formatApiError } from "@/lib/api";
import {
  formatValidatedProbability,
  friendlyPredictionTarget,
  isValidatedStudentPrediction,
  type InstitutionalPredictionRow,
} from "@/lib/student-prediction-status";
import { useEffect, useState } from "react";

interface PredictionStatus {
  disclaimer: string;
  predictions: InstitutionalPredictionRow[];
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold leading-5 text-slate-900">{value}</p>
    </div>
  );
}

export function StudentPredictionStatus({ studentId }: { studentId: string }) {
  const [status, setStatus] = useState<PredictionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const requestedId = studentId;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      void apiData<PredictionStatus>(`/academic-predictions/students/${encodeURIComponent(requestedId)}`)
        .then((data) => {
          const rows = data.predictions ?? [];
          if (rows.some((row) => row.studentId !== requestedId)) {
            setError("This prediction does not belong to your profile, so it is hidden.");
            setStatus(null);
            return;
          }
          setStatus({ disclaimer: data.disclaimer, predictions: rows });
        })
        .catch((cause: unknown) => setError(formatApiError(cause)))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [studentId, attempt]);

  const visible = (status?.predictions ?? []).filter(isValidatedStudentPrediction);
  const pending = (status?.predictions ?? []).filter((row) => !isValidatedStudentPrediction(row));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>AI/ML Prediction</CardTitle>
            <CardDescription>
              Scores appear here only after a model is approved for students. Nothing is estimated on this page.
            </CardDescription>
          </div>
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${visible.length ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-100 text-slate-700 ring-slate-200"}`}>
            {visible.length ? "Validated" : "Pending validation"}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? <LoadingState label="Loading prediction" /> : null}
        {error ? (
          <ErrorState
            title="Prediction unavailable"
            description={error}
            onRetry={() => setAttempt((value) => value + 1)}
          />
        ) : null}
        {status && !loading && !error ? (
          <div className="space-y-4">
            <p className="text-sm leading-5 text-slate-600">
              {status.disclaimer || "A student prediction is not available until the model is approved."}
            </p>
            {visible.map((row) => (
              <div key={row.predictionTarget} className="space-y-3">
                <p className="text-sm font-medium text-slate-900">{friendlyPredictionTarget(row.predictionTarget)}</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Metric label="Probability" value={formatValidatedProbability(row.probability as number)} />
                  <Metric label="Outcome" value={row.predictedOutcome ?? "Not available"} />
                  <Metric label="Model version" value={row.modelVersion ?? "Not assigned"} />
                </div>
              </div>
            ))}
            {pending.length ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-sm leading-5 text-slate-600">
                {visible.length
                  ? "Other prediction questions are still pending validation, so those scores stay hidden."
                  : "Your prediction is pending validation. No score is shown until the model is approved."}
              </div>
            ) : null}
            {!visible.length && !pending.length ? (
              <p className="text-sm leading-5 text-slate-600">No prediction is available for your profile yet.</p>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
