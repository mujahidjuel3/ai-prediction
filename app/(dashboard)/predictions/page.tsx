"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { StudentOwnPrediction } from "@/components/predictions/student-prediction-status";
import { PageHeader } from "@/components/ui/page-header";
import { useSessionUser } from "@/components/layout/dashboard-shell";
import { useApiResource } from "@/hooks/use-api-resource";
import type { StoredPrediction } from "@/lib/api";

function isSynthetic(prediction: StoredPrediction): boolean {
  const metrics = prediction.modelVersion?.metrics as { isSynthetic?: boolean } | null | undefined;
  const label = `${prediction.modelVersion?.version ?? ""} ${prediction.modelVersion?.targetDefinition ?? ""}`;
  return Boolean(
    prediction.explanation?.isSynthetic
    || prediction.featureSnapshot?.isSynthetic
    || metrics?.isSynthetic
    || prediction.explanation?.label?.includes("SYNTHETIC")
    || prediction.featureSnapshot?.demoLabel?.includes("SYNTHETIC")
    || /SYNTHETIC|DEMO/i.test(label),
  );
}

function StaffPredictionHistory() {
  const { data, loading, error, reload } = useApiResource<StoredPrediction[]>("/predictions?page=1&pageSize=50");
  if (loading) return <LoadingState label="Loading stored prediction history" />;
  if (error) return <ErrorState title="Prediction history is unavailable" description={error} onRetry={reload} />;
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI/ML Prediction"
        description="Stored results appear here only after a model is approved. This page does not create a new prediction."
      />
      {!(data ?? []).filter((prediction) => !isSynthetic(prediction)).length ? (
        <Card>
          <EmptyState
            title="No predictions yet"
            description="Approved prediction records will appear here. Scores stay hidden until a model is validated."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {(data ?? []).filter((prediction) => !isSynthetic(prediction)).map((prediction) => {
            const indicators = prediction.explanation?.contributingIndicators;
            return (
              <Card key={prediction.id}>
                <CardHeader>
                  <CardTitle>
                    {prediction.student?.name ?? prediction.studentId} · {prediction.term?.label ?? prediction.termId}
                  </CardTitle>
                  <CardDescription>Generated {new Date(prediction.generatedAt).toLocaleString()}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
                  <p>
                    Stored model risk output: <strong>{prediction.riskLevel}</strong>
                  </p>
                  <p>Stored probability: {prediction.probability ?? "No records available"}</p>
                  <p>Model version: {prediction.modelVersion?.version ?? "Unavailable"}</p>
                  <p>Target definition: {prediction.modelVersion?.targetDefinition ?? "Unavailable"}</p>
                  {indicators ? (
                    <p className="sm:col-span-2 text-slate-600">
                      Indicators: attendance {(indicators as { attendance?: number }).attendance ?? "No records available"} · quiz{" "}
                      {(indicators as { quiz_avg?: number }).quiz_avg ?? "No records available"} · midterm{" "}
                      {(indicators as { midterm?: number }).midterm ?? "No records available"} · assignment{" "}
                      {(indicators as { assignment_avg?: number }).assignment_avg ?? "No records available"} · CGPA{" "}
                      {(indicators as { prior_gpa?: number }).prior_gpa ?? "No records available"}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function PredictionsPage() {
  const user = useSessionUser();
  if (!user) return <LoadingState label="Loading prediction" />;
  if (user.role === "STUDENT") {
    return (
      <div className="space-y-6">
        <PageHeader
          title="AI/ML Prediction"
          description="Your result is shown only after the model is approved for students. No score is estimated on this page."
        />
        <StudentOwnPrediction />
      </div>
    );
  }
  return <StaffPredictionHistory />;
}
