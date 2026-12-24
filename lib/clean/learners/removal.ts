export function learnerRemovalMessage(error: unknown) {
  const problem = error as { code?: string; message?: string } | null;
  if (problem?.code === "P2501") {
    return "This learner has a note shared with another learner. Removal was blocked to protect their work. Review shared notes in My Portfolio or email hello@mylearna.com for help.";
  }
  if (problem?.code === "23514" && /media asset/i.test(String(problem.message))) {
    return "Media is still linked to this learner. Removal was blocked. Keep your files and email hello@mylearna.com for help without attaching learner records.";
  }
  if (problem?.code === "23503") {
    return "Other records still depend on this learner. Removal was blocked. Email hello@mylearna.com for help.";
  }
  return "We could not confirm removal. Refresh My Profile and check the learner list before trying again.";
}
