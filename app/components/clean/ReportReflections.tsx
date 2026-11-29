"use client";

import { useState } from "react";
import type { CleanReport, CleanReportSection } from "@/lib/clean/reports/types";
import { dictatedAttribution, dictatedHeading, reflectionKeys, type ReflectionVoice } from "@/lib/clean/reports/reflections";
import { saveReportReflection } from "@/lib/clean/reports/client";
import styles from "./LearningRecordReview.module.css";

type Props = {
  report: CleanReport;
  learnerName: string;
  sections: CleanReportSection[];
  onSaved: (voice: ReflectionVoice, row: CleanReportSection | null) => void;
  onEditing: (active: boolean) => void;
};

export default function ReportReflections({ report, learnerName, sections, onSaved, onEditing }: Props) {
  const [editor, setEditor] = useState<{ voice: ReflectionVoice; previous?: CleanReportSection } | null>(null);
  const [text, setText] = useState("");
  const [dictated, setDictated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function close() {
    setEditor(null);
    setError("");
    onEditing(false);
  }

  async function save() {
    if (!editor || saving) return;
    setSaving(true);
    setError("");
    try {
      const row = await saveReportReflection(report, editor.voice, text, dictated, editor.previous);
      onSaved(editor.voice, row);
      setNotice(row ? "Reflection saved to this report." : "Reflection removed from this report.");
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save. Your words are still here.");
    } finally {
      setSaving(false);
    }
  }

  return <section aria-label="Report reflections" className={styles.reflections}>
    <h3>Reflections</h3>
    <div className={styles.voices}>{(["learner", "parent"] as const).map(voice => {
      const row = sections.find(section => section.sectionKey === reflectionKeys[voice]);
      const label = voice === "learner" ? "learner reflection" : "parent reflection";
      return <div key={voice}>
        {row?.content && <><strong>{voice === "learner" ? `In ${learnerName}’s words` : "Parent reflection"}</strong>
          <p className={styles.verbatim}>{row.content}</p>
          {voice === "learner" && row.heading === dictatedHeading && <small>{dictatedAttribution}</small>}</>}
        {report.status !== "archived" && <button type="button" className={styles.link} disabled={Boolean(editor)}
          onClick={() => {
            setEditor({ voice, previous: row }); setText(row?.content ?? "");
            setDictated(row?.heading === dictatedHeading); setNotice(""); setError(""); onEditing(true);
          }}>{row?.content ? "Edit" : "+ Add a"} {label}</button>}
      </div>;
    })}</div>
    {editor && <form onSubmit={event => { event.preventDefault(); void save(); }}>
      <label htmlFor="report-reflection-words"><strong>{editor.voice === "learner" ? "Learner reflection" : "Parent reflection"} (optional)</strong><br/>
        {editor.voice === "learner" ? "Which piece of learning would you like to tell someone about? What would you like them to know?"
          : "Looking back at these learning moments, what stood out to you? What did you notice changing?"}</label>
      <textarea id="report-reflection-words" autoFocus rows={4} value={text} disabled={saving} onChange={event => setText(event.target.value)} />
      {editor.voice === "learner" && <label><input type="checkbox" checked={dictated} disabled={saving} onChange={event => setDictated(event.target.checked)}/> {dictatedAttribution}</label>}
      <div className={styles.actions}><button className={styles.primary} disabled={saving} type="submit">
        {saving ? "Saving…" : !text.trim() && editor.previous ? "Remove reflection" : "Save reflection"}</button>
        <button type="button" disabled={saving} onClick={close}>Cancel</button></div>
      {error && <p role="alert">{error}</p>}
    </form>}
    <span role="status">{notice}</span>
  </section>;
}
