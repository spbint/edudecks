import type { Metadata } from "next";

export const PUBLIC_SITE_URL = "https://www.mylearna.com";
export const PUBLIC_OG_IMAGE_URL = `${PUBLIC_SITE_URL}/images/learning/place-value-share.jpg`;

type PublicMetadataInput = {
  description: string;
  path: string;
  title: string;
};

export function buildPublicMetadata({
  title,
  description,
  path,
}: PublicMetadataInput): Metadata {
  const url = new URL(path, PUBLIC_SITE_URL).toString();

  const family = !["/", "/governance", "/about", "/contact"].includes(path);
  const image = family
    ? {
        url: PUBLIC_OG_IMAGE_URL,
        width: 1200,
        height: 800,
        alt: "MyLearna Homeschool · A child builds 34 with wooden tens and ones.",
      }
    : {
        url: PUBLIC_SITE_URL + "/branding/mylearna-app-icon-512.png",
        width: 512,
        height: 512,
        alt: "MyLearna",
      };

  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: "MyLearna",
      images: [image],
    },
    twitter: {
      card: family ? "summary_large_image" : "summary",
      title,
      description,
      images: [image.url],
    },
  };
}
