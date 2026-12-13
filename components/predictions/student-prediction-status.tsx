"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { apiData, formatApiError } from "@/lib/api";
import {
  formatValidatedProbability,
  isValidatedStudentPrediction,
  type InstitutionalPredictionRow,
} from "@/lib/student-prediction-status";
import { useEffect, useState } from "react";

interface PredictionStatus {
  disclaimer: string;
  predictions: InstitutionalPredictionRow[];
}

const PENDING_COPY =
  "Student-facing predictions are pending validation. Unvalidated candidate scores are not shown. This is not a next-semester early-warning model and not a guarantee.";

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
          const ownRows = (data.predictions ?? []).filter((row) => row.studentId === requestedId);
          if ((data.predictions ?? []).some((row) => row.studentId !== requestedId)) {
            setError("The API returned another student's prediction. Nothing is displayed.");
            setStatus(null);
            return;
          }
          setStatus({ disclaimer: data.disclaimer, predictions: ownRows });
        })
        .catch((cause: unknown) => setError(formatApiError(cause)))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [studentId, attempt]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Prediction status</CardTitle>
        <CardDescription>{PENDING_COPY}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="inline-flex rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-800">
          Pending validation
        </p>
        {loading ? <LoadingState label="Loading your prediction status" /> : null}
        {error ? (
          <ErrorState
            title="Prediction status is unavailable"
            description={error}
            onRetry={() => setAttempt((value) => value + 1)}
          />
        ) : null}
        {status && !loading && !error ? (
          <div className="space-y-3 text-sm leading-5 text-slate-700">
            <p>{status.disclaimer || "A validated model is not approved for student-facing predictions."}</p>
            {status.predictions.length === 0 ? (
              <p>No prediction status was returned for your profile.</p>
            ) : status.predictions.map((row) => {
              const visible = isValidatedStudentPrediction(row);
              return (
                <div key={row.predictionTarget} className="border-t border-slate-100 pt-3">
                  <p className="font-medium text-slate-900">{row.predictionTarget}</p>
                  <p>Status: {row.modelStatus === "validated" && visible ? "validated" : "pending validation"}</p>
                  {visible ? (
                    <>
                      <p>Probability: {formatValidatedProbability(row.probability as number)}</p>
                      <p>Model version: {row.modelVersion}</p>
                      <p>Outcome: {row.predictedOutcome ?? "No records available"}</p>
                    </>
                  ) : (
                    <p>No student-facing score is available until the model is validated and approved.</p>
                  )}
                </div>
              );
            })}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
