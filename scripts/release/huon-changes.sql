begin read only;
set local search_path=authority_enrolment_private,pg_catalog;
with current_sources as (select distinct on(jurisdiction,source_id) jurisdiction,source_id,version from legal_sources order by 1,2,3 desc),
pairs as (select w.*,lag(observed) over z as prior_time,lag(sample) over z as prior,first_value(sample) over z as original from watch_log w join current_sources using(jurisdiction,source_id,version) where sample is not null window z as (partition by jurisdiction,source_id,version order by observed,run_id)) , delta as (
 select source_id,version,observed,prior_time,run_id,length(sample) chars,
 case when prior is null then 'No previous sample'
 when sample like 'PDF %' then 'PDF digest only'
 when source_id='US-VA-KB' and prior like '% Virginia Law Library %' and split_part(prior,' Virginia Law Library ',1)=sample then 'Footer omitted'
 when source_id='US-VA-KB' and position('Medal of Valor' in sample)>0 and position('§ 22.1-254.1' in sample)>0 and substring(sample from position('§ 22.1-254.1' in sample))=substring(prior from position('§ 22.1-254.1' in prior)) then 'Mismatched title, identical text from section marker'
 when sample=original then 'Matches first saved sample'
 when source_id='AU-SA-PLAN-KB' and regexp_replace(sample,'Printed on: [0-9/]+','')=regexp_replace(prior,'Printed on: [0-9/]+','') then 'Print date only'
 when source_id='AU-TAS-P1-STANDARDS-KB' and replace(sample,'[Schedule II Amended by No. 1 of 2001, s. 16, Applied:12 Apr 2001] [Schedule II Amended by No. 9 of 2003, Sched. 1, Applied:16 Apr 2003] ','')=prior then 'Two historical annotations added'
 when source_id='US-CA-KB' and replace(sample,'Schooling at Home Frequently Asked Questions (this page) Education Code for Private Schools','Education Code for Private Schools Schooling at Home Frequently Asked Questions (this page)')=prior then 'Navigation order only'
 when source_id='US-NY-10' and replace(prior,'Enrollment Forms Family Welcome Centers Home Schooling Meeting Student Needs New Students Transfers ','')=sample then 'Navigation links removed'
 when source_id='US-VA-KB' and regexp_replace(sample,'Pupils [0-9/]+ § 22[.]1-254[.]1','')=regexp_replace(prior,'Pupils [0-9/]+ § 22[.]1-254[.]1','') then 'Page date only'
 when source_id='US-WV-KB' and regexp_replace(sample,'Loading Articles 0[.][0-9]+ Bill History','')=regexp_replace(prior,'Loading Articles 0[.][0-9]+ Bill History','') then 'Loading time only'
 else 'Compare separately' end finding
 from pairs where outcome='changed'
) select * from delta order by source_id,observed;
rollback;
