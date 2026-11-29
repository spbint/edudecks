"use client";

import React, { useRef } from "react";
import {
  CLEAN_CAPTURE_FILE_ACCEPT,
  CLEAN_CAPTURE_IMAGE_ACCEPT,
} from "@/lib/clean/evidence/attachmentPolicy";
import type { CleanEvidenceAttachmentState } from "@/lib/clean/evidence/useCleanEvidenceAttachments";
import type { CaptureSourceSurface } from "@/lib/clean/evidence/captureAnalytics";
import { trackCoreJourneyEvent } from "@/lib/clean/analytics/productAnalytics";

const visuallyHiddenFileInputStyle: React.CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

const tertiaryButtonStyle: React.CSSProperties = {
  minHeight: 36,
  border: 0,
  background: "transparent",
  color: "#4f46b8",
  padding: "6px 2px",
  fontSize: 14,
  fontWeight: 800,
  textDecoration: "underline",
  textUnderlineOffset: 3,
  cursor: "pointer",
};

const pickerButtonStyle: React.CSSProperties = {
  border: "1px solid #cbd5e1",
  borderRadius: 12,
  background: "#fff",
  color: "#17204b",
  font: "inherit",
  fontWeight: 700,
  cursor: "pointer",
};

type Props = {
  attachments: CleanEvidenceAttachmentState;
  disabled?: boolean;
  uploadsDisabled?: boolean;
  cameraFirst?: boolean;
  compact?: boolean;
  combinedPicker?: boolean;
  title?: string;
  storageNotice?: string | null;
  storageNoticeLevel?: "usage" | "near-limit" | "full";
  analyticsUserId?: string | null;
  analyticsSourceSurface?: CaptureSourceSurface;
};

export default function CleanEvidenceAttachmentControls({
  attachments,
  disabled = false,
  uploadsDisabled = false,
  cameraFirst = false,
  compact = false,
  combinedPicker = false,
  title = "Add evidence",
  storageNotice = null,
  storageNoticeLevel = "usage",
  analyticsUserId,
  analyticsSourceSurface = "general",
}: Props) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replacingFile = useRef(false);
  const uploadControlsDisabled = disabled || uploadsDisabled;
  const trackSource = (attachmentSource: "camera" | "photo_library" | "file_picker") => {
    trackCoreJourneyEvent(
      "capture_attachment_source_selected",
      {
        area: analyticsSourceSurface === "quick_capture" ? "quick_capture" : "my_capture",
        sourceSurface: analyticsSourceSurface,
        attachmentSource,
      },
      analyticsUserId,
    );
  };

  return (
    <fieldset
      style={{
        display: "grid",
        gap: 10,
        border: 0,
        padding: 0,
        margin: 0,
      }}
      data-capture-attachment-controls="shared"
    >
      <legend style={{ color: "#17204b", fontWeight: 850, padding: 0 }}>
        {title} <span style={{ color: "#5b6478", fontWeight: 500, fontSize: 13 }}>(optional)</span>
      </legend>
      {storageNotice ? (
        <p
          role={storageNoticeLevel === "full" ? "alert" : "status"}
          style={{
            margin: 0,
            border: `1px solid ${storageNoticeLevel === "full" ? "#fecdd3" : storageNoticeLevel === "near-limit" ? "#fde68a" : "#cbd5e1"}`,
            borderRadius: 10,
            background: storageNoticeLevel === "full" ? "#fff1f2" : storageNoticeLevel === "near-limit" ? "#fffbeb" : "#f8fafc",
            color: storageNoticeLevel === "full" ? "#be123c" : storageNoticeLevel === "near-limit" ? "#92400e" : "#475569",
            padding: "9px 10px",
            fontSize: 13,
            lineHeight: 1.45,
            fontWeight: 750,
          }}
        >
          {storageNotice}
        </p>
      ) : null}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 10,
        }}
      >
        <button
          type="button"
          onClick={() => {
            trackSource("camera");
            cameraInputRef.current?.click();
          }}
          disabled={uploadControlsDisabled}
          style={{ minHeight: compact ? 56 : 64, border: `1px solid ${cameraFirst ? "#6c4df6" : "#c4b5fd"}`, borderRadius: 12, background: cameraFirst ? "#6c4df6" : "#faf9ff", color: cameraFirst ? "#ffffff" : "#17204b", fontWeight: 800, cursor: uploadControlsDisabled ? "default" : "pointer", ...(cameraFirst && !combinedPicker ? { gridColumn: "1 / -1" } : {}) }}
        >
          {combinedPicker ? "Take a photo" : "Take photo"}
        </button>
        {!combinedPicker ? (
          <button
            type="button"
            disabled={uploadControlsDisabled}
            onClick={() => {
              trackSource("photo_library");
              libraryInputRef.current?.click();
            }}
            style={{ ...pickerButtonStyle, minHeight: compact ? 56 : 64 }}
          >
            Choose photo
          </button>
        ) : null}
        <button
          type="button"
          disabled={uploadControlsDisabled}
          onClick={() => {
            replacingFile.current = false;
            fileInputRef.current?.click();
          }}
          style={{ ...pickerButtonStyle, minHeight: compact ? 56 : 64 }}
        >
          {combinedPicker ? "Choose a photo or file" : "Upload file"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={CLEAN_CAPTURE_FILE_ACCEPT}
          disabled={uploadControlsDisabled}
          tabIndex={-1}
          aria-hidden="true"
          aria-label={combinedPicker ? "Choose a photo or file" : "Upload a file"}
          style={visuallyHiddenFileInputStyle}
          data-capture-file-input="shared"
          onClick={() => trackSource("file_picker")}
          onChange={(event) => {
            if (combinedPicker && !replacingFile.current && event.target.files?.[0]?.type.startsWith("image/")) {
              attachments.handlePhotoChange(event);
            } else {
              attachments.handleEvidenceFileChange(event);
            }
          }}
        />
      </div>
      <input
        ref={cameraInputRef}
        type="file"
        accept={CLEAN_CAPTURE_IMAGE_ACCEPT}
        capture="environment"
        tabIndex={-1}
        aria-hidden="true"
        disabled={uploadControlsDisabled}
        onChange={attachments.handlePhotoChange}
        aria-label="Take a photo"
        style={visuallyHiddenFileInputStyle}
        data-capture-photo-input-camera="shared"
      />
      <input
        ref={libraryInputRef}
        tabIndex={-1}
        aria-hidden="true"
        type="file"
        accept={CLEAN_CAPTURE_IMAGE_ACCEPT}
        disabled={uploadControlsDisabled}
        onChange={attachments.handlePhotoChange}
        aria-label="Choose a photo"
        style={visuallyHiddenFileInputStyle}
        data-capture-photo-input-library="shared"
      />
      {attachments.attachmentError ? (
        <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: 13, lineHeight: 1.5 }}>
          {attachments.attachmentError}
        </p>
      ) : null}
      {attachments.photoFile ? (
        <div style={{ display: "grid", gap: 8, border: "1px solid #bbf7d0", borderRadius: 12, padding: 10, background: "#f0fdf4" }}>
          <strong style={{ color: "#15803d", fontSize: 13 }}>Photo attached: {attachments.photoName}</strong>
          {attachments.photoPreviewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={attachments.photoPreviewUrl} alt="Selected learning evidence" style={{ width: "100%", maxHeight: compact ? 220 : 260, objectFit: "contain", borderRadius: 10 }} />
          ) : null}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" onClick={() => libraryInputRef.current?.click()} disabled={uploadControlsDisabled} style={tertiaryButtonStyle}>Replace photo</button>
            <button type="button" onClick={attachments.removePhoto} disabled={disabled} style={tertiaryButtonStyle}>Remove photo</button>
          </div>
          <span style={{ color: "#64748b", fontSize: 12 }}>{attachments.photoSelectionMessage}</span>
        </div>
      ) : null}
      {attachments.evidenceFile ? (
        <div style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", border: "1px solid #dbeafe", borderRadius: 12, padding: 10, background: "#eff6ff" }}>
          <div style={{ display: "grid", gap: 3 }}>
            <strong style={{ color: "#1d4ed8", fontSize: 13 }}>File attached: {attachments.evidenceFileName}</strong>
            <button type="button" onClick={() => {
              replacingFile.current = true;
              fileInputRef.current?.click();
            }} disabled={uploadControlsDisabled} style={{ ...tertiaryButtonStyle, width: "fit-content" }}>Replace file</button>
            <span style={{ color: "#64748b", fontSize: 12 }}>{attachments.fileSelectionMessage}</span>
          </div>
          <button type="button" onClick={attachments.removeEvidenceFile} disabled={disabled} style={tertiaryButtonStyle}>Remove file</button>
        </div>
      ) : null}
    </fieldset>
  );
}
