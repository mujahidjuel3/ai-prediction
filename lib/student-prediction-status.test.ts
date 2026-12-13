import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  featurePercent,
  formatPredictedOutcome,
  formatProbabilityPercent,
  hasRenderablePrediction,
  isValidatedStudentPrediction,
  predictionStatusLabel,
  type InstitutionalPredictionRow,
} from "./student-prediction-status.ts";

const row = (overrides: Partial<InstitutionalPredictionRow> = {}): InstitutionalPredictionRow => ({
  modelStatus: "insufficient_data",
  modelVersion: null,
  predictionTarget: "retrospective_course_failure",
  studentId: "student-1",
  predictedOutcome: null,
  probability: null,
  confidence: null,
  explanation: [],
  ...overrides,
});

describe("student prediction visibility", () => {
  it("keeps an empty result pending and does not invent a score", () => {
    const empty = row();
    assert.equal(hasRenderablePrediction(empty), false);
    assert.equal(isValidatedStudentPrediction(empty), false);
    assert.equal(predictionStatusLabel(empty), "Pending validation");
    assert.equal(formatProbabilityPercent(null), "No records available");
  });

  it("shows a returned probability without labeling the model validated", () => {
    const scored = row({
      modelStatus: "candidate_unvalidated",
      modelVersion: "course-failure-1",
      probability: 0.25,
      predictedOutcome: "0",
      validated: false,
      studentFacing: false,
      approvalStatus: "not_approved",
      provenance: "synthetic_demo_cohort",
      features: { attendance_pct: 80, assessment_pct: 67.05 },
    });
    assert.equal(hasRenderablePrediction(scored), true);
    assert.equal(isValidatedStudentPrediction(scored), false);
    assert.equal(predictionStatusLabel(scored), "AI/ML Model");
    assert.equal(formatProbabilityPercent(0.25), "25.00%");
    assert.equal(formatPredictedOutcome("0"), "Not flagged for course failure");
    assert.equal(formatPredictedOutcome("1"), "Flagged for course failure");
    assert.equal(featurePercent(scored, "attendance_pct"), 80);
    assert.equal(featurePercent(scored, "assessment_pct"), 67.05);
  });

  it("hides a validated status that is not explicitly marked student-facing", () => {
    const partial = row({
      modelStatus: "validated",
      modelVersion: "approved-1",
      probability: 0.2,
    });
    assert.equal(hasRenderablePrediction(partial), true);
    assert.equal(isValidatedStudentPrediction(partial), false);
    assert.equal(predictionStatusLabel(partial), "AI/ML Model");
  });

  it("reserves the validated label for an explicit student-facing approval", () => {
    const visible = row({
      modelStatus: "validated",
      modelVersion: "approved-1",
      probability: 0.2,
      validated: true,
      studentFacing: true,
    });
    assert.equal(isValidatedStudentPrediction(visible), true);
    assert.equal(predictionStatusLabel(visible), "Validated");
    assert.equal(formatProbabilityPercent(0.2), "20.00%");
  });
});
