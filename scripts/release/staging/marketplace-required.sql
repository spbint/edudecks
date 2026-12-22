alter table public.marketplace_resources
 alter column source set not null,
 alter column is_active set not null,
 alter column metadata set not null,
 alter column created_at set not null,
 alter column updated_at set not null;
