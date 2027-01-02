"use client";

import React from "react";
import Link from "next/link";
import MyLearnaIdentity from "@/app/components/MyLearnaIdentity";

type BrandHomeLinkProps = {
  href?: string;
  compact?: boolean;
  descriptor?: boolean;
  height?: number;
  width?: number;
  style?: React.CSSProperties;
};

export default function BrandHomeLink({
  href = "/my-day",
  compact = false,
  descriptor = true,
  height,
  width,
  style,
}: BrandHomeLinkProps) {
  void height;
  void width;

  return (
    <Link
      href={href}
      aria-label="MyLearna Home"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: compact ? 10 : 12,
        textDecoration: "none",
        ...style,
      }}
    >
      <MyLearnaIdentity compact={compact} descriptor={descriptor} />
    </Link>
  );
}
