const backend = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const liveBackend = backend === "https://jgllsqixpfypunnstinl.supabase.co";
export const reviewBackend = liveBackend || backend === "https://owvxggviughmpursepof.supabase.co" ||
  /^https:\/\/127\.0\.0\.1:\d+$/.test(backend);
