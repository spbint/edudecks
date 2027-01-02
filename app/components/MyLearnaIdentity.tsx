import Image from "next/image";

/** The approved Open turn symbol and wordmark from the identity prototype. */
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
        <Image
          src="/branding/mylearna-wordmark.png"
          alt="MyLearna"
          width={707}
          height={150}
          style={{ display: "block", width: "6.1em", height: "auto" }}
        />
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
