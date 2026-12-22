-- Restore the two missing bucket-scoped policies only after the ownership helper repair.
create policy "mylearna evidence storage select own" on storage.objects for select to authenticated
using (bucket_id='evidence' and public.mylearna_evidence_storage_object_owned_by_auth(name));
create policy "mylearna evidence storage delete own" on storage.objects for delete to authenticated
using (bucket_id='evidence' and public.mylearna_evidence_storage_object_owned_by_auth(name));
