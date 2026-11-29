import { supabase } from "@/lib/supabaseClient";

export type JournalFollowup = {
  id: string;
  observed_on: string;
  voice: "parent" | "learner";
  note: string;
};

export async function listJournalFollowups(evidenceId: string, offset = 0) {
  const { data, error } = await supabase.from("evidence_entry_followups")
    .select("id,observed_on,voice,note").eq("evidence_entry_id", evidenceId)
    .order("observed_on", { ascending: false }).order("created_at", { ascending: false })
    .order("id").range(offset, offset + 49);
  if (error) throw error;
  return (data ?? []) as JournalFollowup[];
}

export async function addJournalFollowup(evidenceId: string, followup: JournalFollowup) {
  const { error } = await supabase.from("evidence_entry_followups")
    .insert({ ...followup, evidence_entry_id: evidenceId });
  if (!error) return;
  if (error.code === "23505") {
    const retry = await supabase.from("evidence_entry_followups").select("note,voice,observed_on")
      .eq("id", followup.id).eq("evidence_entry_id", evidenceId).maybeSingle();
    const saved = retry.data;
    if (saved && saved.note === followup.note && saved.voice === followup.voice && saved.observed_on === followup.observed_on) return;
  }
  throw error;
}
