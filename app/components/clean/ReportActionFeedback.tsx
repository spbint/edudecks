import type { CSSProperties } from "react";

type FeedbackProps = {
  message: string | null;
  actionError: string | null;
  cardStyle: CSSProperties;
};

// Keep both live regions mounted between actions without empty cards in the grid.
const emptyStyle: CSSProperties = { position: "absolute", margin: 0 };

export function ReportActionFeedback({ message, actionError, cardStyle }: FeedbackProps) {
  const success = actionError ? null : message;
  return (
    <>
      <p role="status" aria-atomic="true" style={success ? { ...cardStyle, margin: 0, color: "#0f766e" } : emptyStyle}>
        {success}
      </p>
      <p role="alert" aria-atomic="true" style={actionError ? { ...cardStyle, margin: 0, color: "#b91c1c" } : emptyStyle}>
        {actionError}
      </p>
    </>
  );
}
