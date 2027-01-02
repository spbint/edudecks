import Image from "next/image";

/** Use the same Nunito face and tracking as the workspace headings. */
export function MyLearnaWordmark() {
  return (
    <span
      style={{
        display: "inline-block",
        fontFamily: "var(--ml-font, Nunito, system-ui, sans-serif)",
        fontSize: "var(--ml-wordmark-size, 1.43em)",
        fontWeight: "var(--ml-heading-weight, 700)",
        lineHeight: 0.92,
        letterSpacing: "var(--ml-title-tracking, -.038em)",
        color: "var(--ml-heading, #17204B)",
        whiteSpace: "nowrap",
        textTransform: "none",
      }}
    >
      MyLearna
    </span>
  );
}

export default function MyLearnaIdentity({
  compact = false,
  descriptor = true,
}: {
  compact?: boolean;
  descriptor?: boolean | "Homeschool" | "Governance";
}) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontFamily: "var(--ml-font, Nunito, system-ui, sans-serif)",
        gap: ".48em",
        fontSize: compact ? 13 : "var(--ml-identity-size, 16px)",
        color: "#17204B",
        verticalAlign: "middle",
      }}
    >
      <Image
        src="/branding/open-turn.png"
        alt=""
        width={549}
        height={318}
        style={{
          display: "block",
          width: "var(--ml-symbol-width, 2.85em)",
          height: "2.1em",
          objectFit: "contain",
        }}
      />
      <span style={{ display: "grid", gap: ".18em" }}>
        <MyLearnaWordmark />
        {descriptor ? (
          <span
            style={{
              fontSize: ".64em",
              lineHeight: 1.1,
              fontWeight: 650,
              letterSpacing: ".11em",
              color: "#475569",
            }}
          >
            {descriptor === true ? "Homeschool" : descriptor}
          </span>
        ) : null}
      </span>
    </span>
  );
}
