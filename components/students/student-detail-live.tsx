"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Avatar } from "@/components/ui/avatar";
import { PageHeader } from "@/components/ui/page-header";
import { apiData, formatApiError, type AcademicSummary, type AssessmentScore, type AttendanceRecord, type RiskAlert, type StoredPrediction, type StudentProfile, type StudentRecords } from "@/lib/api";
import { StudentPredictionStatus } from "@/components/predictions/student-prediction-status";
import { useSessionUser } from "@/components/layout/dashboard-shell";
import { useEffect, useState } from "react";

interface DetailData { profile: StudentProfile; scores: AssessmentScore[]; attendance: AttendanceRecord[]; summaries: AcademicSummary[]; predictions: StoredPrediction[]; alerts: RiskAlert[]; }

function isSyntheticPrediction(prediction: StoredPrediction): boolean {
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

function recorded(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "No records available";
  return String(value);
}

export function StudentDetailLive({ studentId }: { studentId: string }) {
  const user = useSessionUser();
  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    const load = async () => {
      if (user.role === "STUDENT") {
        const [profile, records] = await Promise.all([
          apiData<StudentProfile>("/students/me"),
          apiData<StudentRecords>("/students/me/records"),
        ]);
        if (profile.id !== studentId) throw new Error("Student access is restricted to your own linked profile.");
        return { profile, scores: records.scores, attendance: records.attendance, summaries: [], predictions: [], alerts: [] };
      }
      const [profile, scores] = await Promise.all([
        apiData<StudentProfile>(`/students/${encodeURIComponent(studentId)}`),
        apiData<AssessmentScore[]>(`/students/${encodeURIComponent(studentId)}/records`),
      ]);
      const offerings = [...new Map(profile.enrollments.map(({ offering }) => [offering.id, offering])).values()];
      const attendanceRows = await Promise.all(offerings.map(async (offering) => {
        const rows = await apiData<Array<Omit<AttendanceRecord, "offering">>>(`/attendance?offeringId=${encodeURIComponent(offering.id)}&studentId=${encodeURIComponent(studentId)}`);
        return rows.map((row) => ({ ...row, offering }));
      }));
      return {
        profile,
        scores,
        attendance: attendanceRows.flat(),
        summaries: profile.summaries ?? [],
        predictions: profile.predictions ?? [],
        alerts: profile.alerts ?? [],
      };
    };
    load().then((value) => { if (alive) setData(value); }).catch((reason: unknown) => { if (alive) setError(formatApiError(reason)); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [user, studentId, retry]);

  if (loading) return <LoadingState label="Loading permitted student records" />;
  if (error) return <ErrorState title="Student records could not be loaded" description={error} onRetry={() => { setLoading(true); setError(null); setRetry((value) => value + 1); }} />;
  if (!data) return <EmptyState title="Student profile unavailable" description="No profile data was returned for this request." />;
  const { profile, scores, attendance, summaries, predictions, alerts } = data;
  const institutionalPredictions = predictions.filter((prediction) => !isSyntheticPrediction(prediction));
  const institutionalSummaries = summaries.filter((summary) => !summary.calculationVersion.toUpperCase().includes("DEMO"));

  return <div className="space-y-6">
    <PageHeader title={profile.name} description="Academic records returned by the authenticated API for this student and role." />
    <Card><CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center"><Avatar name={profile.name} size="lg" /><div><p className="text-xl font-semibold text-slate-900">{profile.name}</p><p className="text-sm text-slate-500">{profile.studentNumber} · {profile.department.name}</p><p className="text-sm text-slate-500">Enrollment year {profile.enrollmentYear} · {profile.status}</p>{user?.role === "STUDENT" && profile.email ? <p className="text-sm text-slate-500">{profile.email}</p> : null}</div></CardContent></Card>

    <Card><CardHeader><CardTitle>Enrolled offerings</CardTitle><CardDescription>Offerings included in the profile response. Teacher results are constrained by backend assignment scope.</CardDescription></CardHeader><CardContent>
      {profile.enrollments.length ? <ul className="divide-y divide-slate-100">{profile.enrollments.map(({ id, status, offering }) => <li key={id} className="py-3"><p className="font-medium text-slate-900">{offering.course.code} · {offering.course.name}</p><p className="text-sm text-slate-500">{offering.term.label} · Section {offering.section} · {status}</p></li>)}</ul> : <EmptyState title="No offering records" description="No enrollment records were returned." />}
    </CardContent></Card>

    {institutionalSummaries.length > 0 ? <Card><CardHeader><CardTitle>Stored academic summaries</CardTitle><CardDescription>Institutional summary records returned by the API. Missing values stay empty.</CardDescription></CardHeader><CardContent className="space-y-2">{institutionalSummaries.map((summary) => <div key={summary.id} className="grid grid-cols-2 gap-2 rounded border border-slate-100 p-3 text-sm sm:grid-cols-4"><span>{summary.term?.label ?? summary.termId}</span><span>GPA: {recorded(summary.gpa)}</span><span>Attendance: {summary.attendancePercent == null ? "No records available" : `${summary.attendancePercent}%`}</span><span>Assessment average: {recorded(summary.assessmentAverage)}</span><p className="col-span-full font-mono text-xs leading-4 text-slate-600">Calculation version: {summary.calculationVersion}</p></div>)}</CardContent></Card> : <Card><CardHeader><CardTitle>Academic summaries</CardTitle></CardHeader><CardContent><EmptyState title="No records available" description="No institutional summary is available. This view does not calculate GPA or attendance rates." /></CardContent></Card>}

    <section className="grid gap-6 xl:grid-cols-2">
      <Card><CardHeader><CardTitle>Attendance records</CardTitle></CardHeader><CardContent>{attendance.length ? <ul className="divide-y divide-slate-100">{attendance.map((record) => <li key={record.id} className="flex justify-between gap-3 py-2 text-sm"><span>{record.offering.course.code} · {new Date(record.sessionDate).toLocaleDateString()}</span><span>{record.status}</span></li>)}</ul> : <EmptyState title="No attendance records" description="No attendance entries were returned from permitted offerings." />}</CardContent></Card>
      <Card><CardHeader><CardTitle>Assessment scores</CardTitle></CardHeader><CardContent>{scores.length ? <ul className="divide-y divide-slate-100">{scores.map((score) => <li key={score.id} className="flex justify-between gap-3 py-2 text-sm"><span>{score.assessment.offering.course.code} · {score.assessment.name}</span><span>{score.score ?? "Not graded"} / {score.assessment.maxScore}</span></li>)}</ul> : <EmptyState title="No recorded scores" description="Assessment scores will appear here when returned by the API." />}</CardContent></Card>
    </section>

    {user?.role === "STUDENT" ? <StudentPredictionStatus studentId={profile.id} /> : <Card><CardHeader><CardTitle>Prediction history</CardTitle><CardDescription>Only stored institutional outputs exposed by this role are shown. Unvalidated candidate scores are not available in this application.</CardDescription></CardHeader><CardContent>{institutionalPredictions.length ? <ul className="divide-y divide-slate-100">{institutionalPredictions.map((prediction) => <li key={prediction.id} className="py-3 text-sm"><p className="font-medium">{prediction.riskLevel} · {prediction.term?.label ?? prediction.termId}</p><p className="text-slate-700">Stored probability: {recorded(prediction.probability)} · Model {prediction.modelVersion?.version ?? "No records available"}</p><p className="text-xs leading-4 text-slate-600">{prediction.modelVersion?.targetDefinition ?? "No records available"} · {new Date(prediction.generatedAt).toLocaleString()}</p></li>)}</ul> : <EmptyState title="No records available" description="No validated prediction history is stored for this student." />}</CardContent></Card>}

    <Card><CardHeader><CardTitle>Alerts</CardTitle></CardHeader><CardContent>{user?.role === "STUDENT" ? <p className="text-sm text-slate-600">Student alert access is not exposed by the current API.</p> : alerts.length ? <ul className="divide-y divide-slate-100">{alerts.map((alert) => <li key={alert.id} className="py-3 text-sm"><p className="font-medium">{alert.severity} · {alert.category} · {alert.status}</p><p>{alert.reason}</p><p className="text-xs text-slate-500">{alert.term?.label ?? alert.termId} · {new Date(alert.createdAt).toLocaleString()}</p></li>)}</ul> : <p className="text-sm text-slate-600">No authorized alert records were returned.</p>}</CardContent></Card>
  </div>;
}
