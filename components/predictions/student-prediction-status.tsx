"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { apiData, formatApiError, getErrorStatus, type StudentProfile } from "@/lib/api";
import {
  featurePercent,
  formatFeaturePercent,
  formatPredictedOutcome,
  formatProbabilityPercent,
  friendlyPredictionTarget,
  hasRenderablePrediction,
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

  const rows = status?.predictions ?? [];
  const scored = rows.filter(hasRenderablePrediction);
  const pending = rows.filter((row) => !hasRenderablePrediction(row));
  const approved = scored.length > 0 && scored.every(isValidatedStudentPrediction);
  const statusLabel = scored.length === 0 ? "Pending validation" : approved ? "Validated" : "AI/ML Model";

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>AI/ML Prediction</CardTitle>
            <CardDescription>
              {approved
                ? "An approved estimate of past course failure from your recorded attendance and assessment results."
                : "An estimate of past course failure from your recorded attendance and assessment results. It is not an approved institutional prediction."}
            </CardDescription>
          </div>
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${approved ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : scored.length ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-slate-100 text-slate-700 ring-slate-200"}`}>
            {statusLabel}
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
              {status.disclaimer || "Your prediction is pending validation. No score is shown until the service returns one."}
            </p>
            {scored.map((row) => (
              <PredictionResult key={`${row.predictionTarget}-${row.studentId}`} row={row} />
            ))}
            {pending.length ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-sm leading-5 text-slate-600">
                {scored.length
                  ? "Other prediction questions do not have a result yet."
                  : "Your prediction is pending validation. No score is shown until the service returns one."}
              </div>
            ) : null}
            {!scored.length && !pending.length ? (
              <p className="text-sm leading-5 text-slate-600">No prediction is available for your profile yet.</p>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function PredictionResult({ row }: { row: InstitutionalPredictionRow }) {
  const attendance = featurePercent(row, "attendance_pct");
  const assessment = featurePercent(row, "assessment_pct");
  const riskLevel = typeof row.riskLevel === "string" && row.riskLevel.trim() ? row.riskLevel : undefined;
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-slate-900">{friendlyPredictionTarget(row.predictionTarget)}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Metric label="Estimated course-failure chance" value={formatProbabilityPercent(row.probability)} />
        <Metric label="Outcome" value={formatPredictedOutcome(row.predictedOutcome)} />
        {riskLevel ? <Metric label="Risk level" value={riskLevel} /> : null}
        {attendance !== undefined ? <Metric label="Attendance" value={formatFeaturePercent(attendance)} /> : null}
        {assessment !== undefined ? <Metric label="Assessment" value={formatFeaturePercent(assessment)} /> : null}
        <Metric label="Model version" value={row.modelVersion ?? "Not assigned"} />
      </div>
      {row.explanation?.length ? (
        <ul className="space-y-1.5 text-sm leading-5 text-slate-700">
          {row.explanation.map((line) => (
            <li key={line} className="rounded-md bg-slate-50 px-3 py-2">{line}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function StudentOwnPrediction() {
  const [studentId, setStudentId] = useState("");
  const [missingProfile, setMissingProfile] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      void apiData<StudentProfile>("/students/me")
        .then((profile) => setStudentId(profile.id))
        .catch((cause: unknown) => {
          if (getErrorStatus(cause) === 404) setMissingProfile(true);
          else setError(formatApiError(cause));
        })
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (loading) return <LoadingState label="Loading your prediction" />;
  if (error) return <ErrorState title="Prediction unavailable" description={error} />;
  if (missingProfile || !studentId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>AI/ML Prediction</CardTitle>
          <CardDescription>Pending validation</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-5 text-slate-600">Link this login to your student profile before a prediction can be requested. No score is shown.</p>
        </CardContent>
      </Card>
    );
  }
  return <StudentPredictionStatus studentId={studentId} />;
}
