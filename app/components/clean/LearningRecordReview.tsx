"use client";

import Share from "@/app/authority-service/review/Share";

import { useEffect, useState } from "react";
import { generateCleanReportPdfBytes, type CleanReportPdfModel, type CleanReportPdfGenerationMetrics } from "@/lib/clean/outputs/pdf";
import type { ReflectionVoice } from "@/lib/clean/reports/reflections";
import type { CleanReportSection } from "@/lib/clean/reports/types";
import EvidenceThumbnail from "./evidence/EvidenceThumbnail";
import ReportReflections from "./ReportReflections";
import styles from "./LearningRecordReview.module.css";

type Props = {
  model: CleanReportPdfModel;
  onSaved: (voice: ReflectionVoice, row: CleanReportSection | null) => void;
  onDownload: (bytes: Uint8Array) => Promise<void>;
  onTiming: (metrics: CleanReportPdfGenerationMetrics) => void;
  downloading: boolean;
};

function PdfProof({ model, rotations, coverId, downloading, onDownload, onTiming }: Omit<Props,"onSaved"> & {
  rotations: Record<string,number>; coverId: string | null;
}) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [url, setUrl] = useState("");
  const [missing, setMissing] = useState<string[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!bytes) return;
    const address = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
    setUrl(address);
    return () => URL.revokeObjectURL(address);
  }, [bytes]);

  async function prepare() {
    setBusy(true); setError(""); setBytes(null); setUrl(""); setAcknowledged(false); setMissing([]);
    try {
      const result = await generateCleanReportPdfBytes(model, { rotations, coverId, onTiming, onMissingImages: setMissing });
      setBytes(result);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not prepare the PDF. Please retry."); }
    finally { setBusy(false); }
  }

  return <div className={styles.review}>
    <h3>Review before sharing</h3>
    {!bytes && <button type="button" disabled={busy} className={styles.primary} onClick={() => void prepare()}>
      {busy ? "Preparing PDF…" : "Preview final PDF"}</button>}
    {error && <p role="alert">{error}</p>}
    {bytes && url && <>
      {missing.length > 0 && <div role="alert">
        <strong>Images unavailable in this PDF</strong><ul>{model.evidenceItems.filter(item => missing.includes(item.id)).map(item =>
          <li key={item.id}>{item.title} · {item.observedOn}</li>)}</ul>
        <button type="button" onClick={() => void prepare()}>Retry images</button>{" "}
        <label><input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)}/> Continue without these images</label>
      </div>}
      <a href={url} target="_blank" rel="noopener noreferrer">Open full-size PDF</a>
      <iframe title="Final learning record PDF" src={url} className={styles.proof}/>
      <button type="button" className={styles.primary} disabled={downloading || (missing.length > 0 && !acknowledged)}
        onClick={() => void onDownload(bytes)}>{downloading ? "Downloading…" : "Download reviewed PDF"}</button>
      {!downloading && (!missing.length || acknowledged) && model.report.learnerId &&
        <Share key={url} family={model.report.familyId} learner={model.report.learnerId}
          report={{bytes, url, period: model.reportingPeriod ?
            [model.reportingPeriod.startsOn, model.reportingPeriod.endsOn].join(" to ") : undefined}}/>}
    </>}
  </div>;
}

export default function LearningRecordReview({ model, onSaved, onDownload, onTiming, downloading }: Props) {
  const [excluded, setExcluded] = useState<string[]>([]);
  const [rotations, setRotations] = useState<Record<string,number>>({});
  const [cover, setCover] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const selected = model.evidenceItems.filter(item => !excluded.includes(item.id));
  const imageItems = selected.filter(item => item.previewImageUrl || item.previewImageStoragePath);
  const coverId = cover === "" ? null : imageItems.find(item => item.id === cover)?.id ?? imageItems[0]?.id ?? null;
  const selectedModel = { ...model, evidenceItems: selected };
  // A proof belongs to one snapshot. Editing, switching reports, or refreshed
  // evidence invalidates it, including any generation still in flight.
  const snapshot = JSON.stringify([selectedModel, rotations, coverId]);
  return <div className={styles.review}>
    <h3>Selected work for {model.learnerLabel}</h3>
    {model.evidenceItems.length > 0 && <details open><summary>Choose entries and cover image ({selected.length} selected)</summary>
      <ul className={styles.list}>{model.evidenceItems.map(item => {
        const included = !excluded.includes(item.id);
        const hasImage = Boolean(item.previewImageUrl || item.previewImageStoragePath);
        return <li key={item.id}>
          <label><input type="checkbox" checked={included} onChange={() =>
            setExcluded(current => included ? [...current, item.id] : current.filter(id => id !== item.id))}/> {item.title} · {item.observedOn}</label>
          {hasImage && included && <div className={styles.actions}>
            <div style={{ transform: `rotate(${(rotations[item.id] ?? 0)*90}deg)` }}>
              <EvidenceThumbnail image={{url:item.previewImageUrl ?? null, storagePath:item.previewImageStoragePath ?? null,
                fileName:null, altText:item.previewImageAlt || item.title}} width={58} height={58}/></div>
            <button type="button" aria-label={`Rotate ${item.title} clockwise`} onClick={() =>
              setRotations(current => ({ ...current, [item.id]: ((current[item.id] ?? 0)+1)%4 }))}>Rotate</button>
          </div>}
        </li>;
      })}</ul>
      {imageItems.length > 0 && <div><label htmlFor="report-cover-image">Cover image</label><select id="report-cover-image" value={coverId ?? ""} onChange={event => setCover(event.target.value)}>
        <option value="">Text-only cover</option>{imageItems.map(item => <option key={item.id} value={item.id}>{item.title} · {item.observedOn}</option>)}</select></div>}
    </details>}
    <ReportReflections report={model.report} learnerName={model.learnerLabel} sections={model.sections} onSaved={onSaved} onEditing={setEditing}/>
    {!editing && <PdfProof key={snapshot} model={selectedModel} coverId={coverId} rotations={rotations}
      onDownload={onDownload} onTiming={onTiming} downloading={downloading}/>}
  </div>;
}
