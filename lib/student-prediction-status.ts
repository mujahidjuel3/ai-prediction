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
}

export function isValidatedStudentPrediction(row: InstitutionalPredictionRow): boolean {
  return row.validated !== false
    && row.studentFacing !== false
    && row.modelStatus === "validated"
    && typeof row.probability === "number"
    && Number.isFinite(row.probability)
    && typeof row.modelVersion === "string"
    && row.modelVersion.length > 0;
}

export function formatValidatedProbability(probability: number): string {
  return `${(probability * 100).toFixed(2)}%`;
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
