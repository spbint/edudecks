const backend = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const reviewBackend = backend === "https://owvxggviughmpursepof.supabase.co" ||
  /^https:\/\/127\.0\.0\.1:\d+$/.test(backend);
