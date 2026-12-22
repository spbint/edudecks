-- Staging repair for the existing media usage function. Preserve the existing grants.
-- Fail before replacement if the prerequisite function is missing.
begin;
select 'public.mylearna_get_evidence_media_usage(uuid,date)'::regprocedure;
CREATE OR REPLACE FUNCTION public.mylearna_get_evidence_media_usage(p_family_id uuid, p_observed_on date DEFAULT CURRENT_DATE)
 RETURNS TABLE(family_id uuid, academic_year_id uuid, entitlement_source text, entitlement_status text, quota_bytes bigint, used_bytes bigint, reserved_bytes bigint, remaining_bytes bigint, historical_archive_bytes bigint, unresolved_legacy_archive_bytes bigint, is_compatibility_fallback boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  resolution record;
  usage_row public.family_evidence_storage_usage;
  archive_bytes bigint := 0;
  unresolved_archive_bytes bigint := 0;
begin
  select *
  into resolution
  from public.mylearna_resolve_evidence_media_entitlement(p_family_id, p_observed_on)
  limit 1;

  if resolution.academic_year_id is not null then
    select *
    into usage_row
    from public.family_evidence_storage_usage as usage
    where usage.family_id = p_family_id
      and usage.academic_year_id = resolution.academic_year_id;

  end if;

  select coalesce(sum(asset.byte_size), 0)
  into archive_bytes
  from public.family_media_assets as asset
  where asset.family_id = p_family_id
    and asset.academic_year_id is not null
    and (
      resolution.academic_year_id is null
      or asset.academic_year_id <> resolution.academic_year_id
    )
    and asset.lifecycle_status in ('active', 'grace', 'purge_pending');

  select
    coalesce((
      select sum(asset.byte_size)
      from public.family_media_assets as asset
      where asset.family_id = p_family_id
        and asset.academic_year_id is null
        and asset.lifecycle_status in ('active', 'grace', 'purge_pending')
    ), 0)
    + coalesce((
      select sum(unresolved_asset.byte_size)
      from public.family_unresolved_legacy_media_assets as unresolved_asset
      where unresolved_asset.family_id = p_family_id
        and unresolved_asset.preservation_status = 'preserved_unresolved'
    ), 0)
  into unresolved_archive_bytes;

  return query
  select
    p_family_id,
    resolution.academic_year_id,
    resolution.entitlement_source,
    resolution.entitlement_status,
    resolution.quota_bytes,
    coalesce(usage_row.used_bytes, 0::bigint),
    coalesce(usage_row.reserved_bytes, 0::bigint),
    greatest(
      0::bigint,
      resolution.quota_bytes
        - coalesce(usage_row.used_bytes, 0::bigint)
        - coalesce(usage_row.reserved_bytes, 0::bigint)
    ),
    archive_bytes,
    unresolved_archive_bytes,
    resolution.is_compatibility_fallback;
end;
$function$
;
commit;
