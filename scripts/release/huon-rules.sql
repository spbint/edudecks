begin read only;
set local search_path=authority_enrolment_private,pg_catalog;
with hv as materialized (select id from organisations where name='Huon Valley Learning Authority (fictional 4.4 rehearsal)' and verified_at is not null and suspended_at is null), a as materialized (select j->>'jurisdiction' region,j->'audit' audit,j->'release' release from hv cross join lateral jsonb_array_elements(regulatory_register(id)) j) , docs as (
 select a.region,d.key rule_id,d.value->>'label' label,d.value->>'mode' mode,(d.value->>'policy')::boolean policy,
 (d.value->>'ready')::boolean ready,
 audit#>>array['checkpoint','evidence','routes',d.key] route,
 audit#>>array['checkpoint','evidence','locators',d.key] locator,
 audit#>array['checkpoint','evidence','provisions',d.key] provision,
 audit#>>'{checkpoint,rule}'=d.key focus,
 audit->'refs' refs, audit#>'{checkpoint,currency,manual}' manual
 from a cross join lateral jsonb_each(audit->'dossier') d
), linked as (
 select docs.*,ref->>'health' health,ref->>'url' url,(ref->>'changed')::boolean changed,
 (select string_agg(distinct m->>'url',' ') from jsonb_array_elements(manual) m where m->'ids' ? rule_id) pending
 from docs left join lateral jsonb_array_elements(refs) ref on ref->>'id'=route
) , tas(rule_id,section,review_note) as (values
 ('entry','67(1), (4)–(5)','Check individual child and application form. Multiple educators can apply jointly for one child. Verify separate attendance requirements.'),
 ('program','67(5)(b), (6)–(7)','Include the proposed program and identify who provides each area.'),
 ('renewal','67(2)–(3)','Test 105 and 84 days before expiry, then late discretion.'),
 ('summary_renew','67(5)(c)(i)','Check current approved program.'),
 ('summary_return','67(5)(c)(ii)','Check provision during preceding 12 months.'),
 ('part','67(8)–(9)','Check written principal approval for the proposed arrangement.'),
 ('interim','67A(1)–(7)','Keep provisional conditions, revocation and cessation separate from the final determination.'),
 ('assessment','68(1)–(3)','Check visit summary, assessment and recommendations.'),
 ('decision','69(9), 70','Check written outcome, refusal reasons or educator names as applicable.'),
 ('monitor','75(1)–(3), 86(c)','Distinguish continuing assessment from application review.'),
 ('visit','68(2)(a), 86(a), 87(1)–(3)','Check applicable Ministerial instructions for visit format and child presence.'),
 ('entry_consent','87(3)(a)–(b), (5)','Check consent for entry and viewing separately. If identification is requested, check production before further exercise of powers.'),
 ('transition','85(1)–(4)','Test 24 December. Continuing notice goes to Registrar. Proposed learning program goes to Secretary if leaving.'),
 ('response','67(10), 87(3)(d)–(4), 88(1)–(2)','Separate Registrar application request, officer assessment request and Minister notice. Do not transfer timing or service obligations between them.')
)
select region,l.rule_id,label,mode,policy,ready,focus,route,health,changed,locator,url,provision->>'kind' evidence_kind,provision->>'cite' citation,provision->>'url' evidence_url,pending,tas.section as proposed_tas_section,tas.review_note from linked l left join tas on l.region='AU-TAS' and tas.rule_id=l.rule_id order by region,l.rule_id;
rollback;
