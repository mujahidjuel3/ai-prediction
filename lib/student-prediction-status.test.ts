import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatValidatedProbability, isValidatedStudentPrediction, type InstitutionalPredictionRow } from "./student-prediction-status.ts";

const row = (overrides: Partial<InstitutionalPredictionRow> = {}): InstitutionalPredictionRow => ({
  modelStatus: "insufficient_data",
  modelVersion: null,
  predictionTarget: "future_gpa",
  studentId: "student-1",
  predictedOutcome: null,
  probability: null,
  confidence: null,
  explanation: [],
  ...overrides,
});

describe("student prediction visibility", () => {
  it("hides unvalidated and candidate results from students", () => {
    assert.equal(isValidatedStudentPrediction(row()), false);
    assert.equal(isValidatedStudentPrediction(row({
      modelStatus: "candidate_unvalidated",
      probability: 0.42,
      modelVersion: "candidate",
      validated: false,
      studentFacing: false,
    })), false);
  });

  it("hides a validated status that is not explicitly marked student-facing", () => {
    assert.equal(isValidatedStudentPrediction(row({
      modelStatus: "validated",
      modelVersion: "approved-1",
      probability: 0.2,
    })), false);
  });

  it("shows only an explicitly validated student-facing probability", () => {
    const visible = row({
      modelStatus: "validated",
      modelVersion: "approved-1",
      probability: 0.2,
      validated: true,
      studentFacing: true,
    });
    assert.equal(isValidatedStudentPrediction(visible), true);
    assert.equal(formatValidatedProbability(0.2), "20.00%");
  });
});
