export function isCalendarSample(body: string) {
  return /^Calendar · (planned only|marked complete)(?: ·|\n|$)/.test(body);
}
