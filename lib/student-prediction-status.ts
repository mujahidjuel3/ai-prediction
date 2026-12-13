export interface PredictionFeatures {
  attendance_pct?: number | null;
  assessment_pct?: number | null;
}

export interface InstitutionalPredictionRow {
  modelStatus: string;
  modelVersion: string | null;
  predictionTarget: string;
  studentId: string;
  predictedOutcome: string | null;
  probability: number | null;
  confidence: number | null;
  explanation: string[];
  studentFacing?: boolean;
  validated?: boolean;
  approvalStatus?: string | null;
  provenance?: string | null;
  riskLevel?: string | null;
  features?: PredictionFeatures | null;
  attendance_pct?: number | null;
  assessment_pct?: number | null;
  missingFeatures?: string[];
}

export function isValidatedStudentPrediction(row: InstitutionalPredictionRow): boolean {
  return row.validated === true
    && row.studentFacing === true
    && row.modelStatus === "validated"
    && typeof row.probability === "number"
    && Number.isFinite(row.probability)
    && typeof row.modelVersion === "string"
    && row.modelVersion.length > 0;
}

export function hasRenderablePrediction(row: InstitutionalPredictionRow): boolean {
  return typeof row.probability === "number" && Number.isFinite(row.probability);
}

export function predictionStatusLabel(row: InstitutionalPredictionRow): string {
  if (isValidatedStudentPrediction(row)) return "Validated";
  if (!hasRenderablePrediction(row) || row.modelStatus === "candidate_unavailable" || row.modelStatus === "insufficient_data") {
    return "Pending validation";
  }
  return "AI/ML Model";
}

export function formatProbabilityPercent(probability: number | null | undefined): string {
  if (typeof probability !== "number" || !Number.isFinite(probability)) return "No records available";
  const percent = probability * 100;
  const magnitude = Math.abs(percent);
  const digits = magnitude === 0 ? 0 : magnitude < 0.01 ? 4 : magnitude < 1 ? 3 : 2;
  return `${percent.toFixed(digits)}%`;
}

export function formatValidatedProbability(probability: number): string {
  return formatProbabilityPercent(probability);
}

export function formatFeaturePercent(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "No records available";
  return `${value.toFixed(2)}%`;
}

export function formatPredictedOutcome(outcome: string | null | undefined): string {
  if (outcome === "0") return "Not flagged for course failure";
  if (outcome === "1") return "Flagged for course failure";
  if (outcome == null || outcome === "") return "Not available";
  return outcome;
}

export function featurePercent(row: InstitutionalPredictionRow, key: keyof PredictionFeatures): number | null | undefined {
  const nested = row.features?.[key];
  if (typeof nested === "number" || nested === null) return nested;
  const direct = row[key];
  if (typeof direct === "number" || direct === null) return direct;
  return undefined;
}

const TARGET_LABELS: Record<string, string> = {
  retrospective_course_failure: "Past course failure",
  next_semester_course_failure: "Next-semester course failure",
  academic_performance_decline: "Academic performance",
  student_dropout_risk: "Continued enrollment",
  future_gpa: "Future GPA",
};

export function friendlyPredictionTarget(target: string): string {
  return TARGET_LABELS[target] ?? target.replaceAll("_", " ");
}
