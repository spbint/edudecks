"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { validateLearningYearDates } from "@/lib/clean/calendar/setupConstraints";
import { createCleanMasterTemplate, listCleanMasterTemplates } from "@/lib/clean/templates/client";
import type { CleanMasterTemplate } from "@/lib/clean/templates/types";
import { confirmLearningYearTimeZone, createCleanAcademicYear, listCleanAcademicYears } from "@/lib/clean/terms/client";
import type { CleanAcademicYear } from "@/lib/clean/terms/types";
import { browserTimeZoneSuggestion, isValidIanaTimeZone, learningYearsOverlap, LEARNING_YEAR_TIME_ZONE_OPTIONS } from "@/lib/clean/terms/learningYearAuthority";

type Props = {
  familyId: string;
  template: CleanMasterTemplate | null;
  year: CleanAcademicYear | null;
  learners: { value: string; label: string }[];
  today: string;
  inputStyle: CSSProperties;
  buttonStyle: CSSProperties;
  onReady: (template: CleanMasterTemplate, year: CleanAcademicYear) => void;
};

export default function TimetableSetupForm({ familyId, template, year, learners, today, inputStyle, buttonStyle, onReady }: Props) {
  const [name, setName] = useState(template?.title ?? "");
  const [learner, setLearner] = useState(template?.learnerId ?? "");
  const [notes, setNotes] = useState("");
  const [start, setStart] = useState(year?.startsOn ?? "");
  const [end, setEnd] = useState(year?.endsOn ?? "");
  const [zone, setZone] = useState(year?.timeZone || browserTimeZoneSuggestion() || "");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (!confirmed) { setError("Confirm the dates and time zone to continue."); return; }
    const title = name.trim();
    const issue = validateLearningYearDates(start, end);
    if (!title || issue || end < today || !isValidIanaTimeZone(zone)) {
      setError(!title ? "Enter a timetable name." : issue || (end < today ? "Choose an end date today or later." : "Choose a valid time zone."));
      return;
    }
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      // Re-read before writing so a retry can resume after either insert succeeded.
      const [years, templates] = await Promise.all([listCleanAcademicYears(familyId), listCleanMasterTemplates(familyId, { isActive: true })]);
      if (!mounted.current) return;
      let period = years.find(y => y.startsOn === start && y.endsOn === end);
      if (period?.isTimeZoneConfirmed && period.timeZone && period.timeZone !== zone.trim()) {
        setError(`This learning year uses ${period.timeZone}. Select that time zone to reuse its dates.`);
        return;
      }
      if (!period) {
        const overlap = years.find(y => learningYearsOverlap({ startsOn: start, endsOn: end }, y));
        if (overlap) {
          setError(`These dates overlap ${overlap.title} (${overlap.startsOn} to ${overlap.endsOn}). Use those dates or choose a separate range.`);
          return;
        }
        period = await createCleanAcademicYear(familyId, { title: start.slice(0, 4) === end.slice(0, 4) ? start.slice(0, 4) + " learning year" : start + " to " + end, startsOn: start, endsOn: end, timeZone: zone.trim(), confirmTimeZone: confirmed });
      } else if (!period.isTimeZoneConfirmed) {
        period = await confirmLearningYearTimeZone(familyId, period.id, zone);
      }
      if (!mounted.current) return;
      const scopeType = learner ? "learner" : "family";
      const matches = templates.filter(t => t.scopeType === scopeType && (t.learnerId || "") === learner && t.title.trim().toLowerCase() === title.toLowerCase());
      const existing = matches.find(t => t.id === template?.id) ?? matches[0];
      const timetable = existing ?? await createCleanMasterTemplate(familyId, { title, scopeType, learnerId: learner || null, description: notes.trim() || null, isActive: true });
      if (mounted.current) onReady(timetable, period);
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : "Couldn’t finish setup. Your entries are still here. Try again.");
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return <form onSubmit={submit} aria-label="Set up your timetable" style={{ display: "grid", gap: 12 }}>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 12 }}>
      <label>Timetable name<input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Family week 2027" style={inputStyle} /></label>
      <label>Who is it for?<select value={learner} onChange={e => setLearner(e.target.value)} style={inputStyle}>
        <option value="">Whole family</option>
        {learners.map(person => <option key={person.value} value={person.value}>{person.label}</option>)}
      </select></label>
      <label>Start date<input required type="date" value={start} onChange={e => { setStart(e.target.value); setConfirmed(false); }} style={inputStyle} /></label>
      <label>End date<input required type="date" value={end} min={start > today ? start : today} onChange={e => { setEnd(e.target.value); setConfirmed(false); }} style={inputStyle} /></label>
      <label>Time zone<input required list="timetable-zones" value={zone} onChange={e => { setZone(e.target.value); setConfirmed(false); }} style={inputStyle} /></label>
      <datalist id="timetable-zones">{LEARNING_YEAR_TIME_ZONE_OPTIONS.map(z => <option key={z} value={z} />)}</datalist>
    </div>
    {!template && <details><summary>Optional notes</summary><label>Timetable notes<textarea style={inputStyle} value={notes} onChange={e => setNotes(e.target.value)} /></label></details>}
    <p style={{ margin: 0 }}>Repeating blocks use these dates. You can add terms and holidays later in Calendar settings.</p>
    {year && !year.timeZone && start === year.startsOn && end === year.endsOn && <p>This uses your existing learning year. Saving confirms the time zone for this year.</p>}
    <label><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> I have checked the dates and time zone.</label>
    {error && <p role="alert">{error}</p>}
    <button type="submit" style={{ ...buttonStyle, justifySelf: "start" }} disabled={saving || !confirmed}>{saving ? "Saving timetable…" : "Save and add first block"}</button>
  </form>;
}
