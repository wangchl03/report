"""Build a hash-only manifest and complete local SQL; never query a database."""
from pathlib import Path
from datetime import datetime
import hashlib,json,os,re

HERE=Path(__file__).resolve().parent
OLD=Path(os.environ['RECALL_PRIVATE_WORK_ROOT'])
R=OLD/'recall_first3_iteration_20261204'
F=OLD/'nov_three_group_current_20261204'
S=OLD/'nov_recall_strategy_zero_20261201'
def load(p):return json.loads(p.read_text(encoding='utf-8'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
review=load(S/'strategy_cache_source_review.json')
ameta=load(R/'query_metadata.json');fmeta=load(F/'query_metadata.json')
assert review['passed'] and ameta['complete'] and fmeta['complete']
rosters=[];sources=[]
for r in review['source_reviews']:
    p=Path(r['cache_path']);assert sha(p)==r['cache_sha256']
    suffix=r['batch'][-4:]
    recall_date='2026-'+suffix[:2]+'-'+suffix[2:]
    rosters.append({'path':str(p),'sha256':sha(p),'batch':r['batch'],'family':r['family'],
                    'recall_date':recall_date,'expected_rows':r['valid_unique_users']})
    sources.append({'role':'raw_roster_'+r['batch'],'path':str(p),'sha256':sha(p)})
paths={'applications':R/'private_current_all_applications.json.gz',
       'financial_orders':F/'private_current_orders.json.gz',
       'recycle_types':F/'private_current_recycle_types.json.gz',
       'old_member_input':R/'private_cohort_features.json',
       'old_qualified_identity':R/'private_financial_orders.json'}
for name,p in paths.items():sources.append({'role':name,'path':str(p),'sha256':sha(p)})
assert sha(paths['applications'])==ameta['application_sha256']
assert sha(paths['financial_orders'])==fmeta['current_order_sha256']
assert sha(paths['recycle_types'])==fmeta['type_sha256']
for name,p in [('roster_provenance',S/'strategy_cache_source_review.json'),('application_metadata',R/'query_metadata.json'),('financial_metadata',F/'query_metadata.json')]:
    sources.append({'role':name,'path':str(p),'sha256':sha(p)})
manifest={'version':1,'mode':'offline_frozen_recompute','generated_at_beijing':datetime.now().isoformat(),
          'snapshot':{'financial_beijing':fmeta['snapshot_beijing'],'financial_business':fmeta['snapshot_belize'],
                      'application_identity_beijing':ameta['application_lookup_beijing'],
                      'roster_beijing':review['source_reviews'][0]['snapshot']['snapshot_beijing'],
                      'timezone':'America/Belize','finance_refreshed':False,'database_queried':False},
          'scope':{'families':['new','active'],'recall_batches':['1030','1106','1116','1123'],
                   'actual_batch_count':8,'application_month':'2026-11','remittance_month':'2026-11',
                   'due_date_inclusive':'2026-12-02','all_base_included':True,'complete_financial_orders':335},
          'rosters':rosters,'paths':{k:str(v) for k,v in paths.items()},'sources':sources,
          'privacy':'Manifest contains paths and hashes only. Private roster/order inputs must never be embedded in the webpage.'}
(HERE/'source_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')

groups={
 'overall':(), 'by_risk':('risk_level',),'by_strategy':('strat',),
 'risk_strategy':('risk_level','strat'),'by_family':('family',),
 'by_family_risk':('family','risk_level'),'by_family_strategy':('family','strat'),
 'by_family_risk_strategy':('family','risk_level','strat'),
 'by_batch':('family','batch'),'by_batch_risk':('family','batch','risk_level'),
 'by_batch_risk_strategy':('family','batch','risk_level','strat')}
segments=[]
for scope,fields in groups.items():
    dims=[('c.'+field if field in fields else "''")+' AS group_'+field for field in ('family','batch','risk_level','strat')]
    segments.append("SELECT '"+scope+"' AS scope,"+','.join(dims)+',c.* FROM frozen_cohort c')
sql='''/* SQLite 3 complete aggregate SELECT over ORIGINAL FROZEN INPUTS, not a live warehouse query.
analysis.py creates three PRIVATE in-memory tables and loads the SHA-verified frozen records:
frozen_cohort(user_id,family,batch,recall_date,risk_level,strat)
frozen_applications(user_id,serial_id,apply_time), all application statuses
frozen_financial(user_id,serial_id,apply_time,remit_time,is_remit,due_date,
                 remit_cents,repaid_cents,loan_status_code)
Money is stored as INTEGER cents for exact SUMs. No personal rows are exported.
The Python Decimal implementation is primary; this SQL independently verifies every group.
Choose first BEFORE November/funding/due filters. No later application replaces the first.
Original raw roster NULL/blank/literal null/none/base is normalized to base before loading.
All base and six observed risk labels (including missing) remain.
Financial snapshot Beijing2026-12-04 13:29:22.922713; do not refresh against current data.
*/
WITH ranked AS (
 SELECT c.family,c.batch,c.user_id,a.serial_id,a.apply_time,
 ROW_NUMBER() OVER(PARTITION BY c.family,c.batch,c.user_id
                   ORDER BY datetime(a.apply_time),a.serial_id) AS first_rank
 FROM frozen_cohort c JOIN frozen_applications a ON a.user_id=c.user_id
 AND datetime(a.apply_time)>=datetime(c.recall_date)
 AND datetime(a.apply_time)<datetime(c.recall_date,'+3 days')
), first_orders AS (
 SELECT * FROM ranked WHERE first_rank=1
), eligible_financial AS (
 SELECT f.*,a.family,a.batch
 FROM first_orders a JOIN frozen_financial f
 ON f.serial_id=a.serial_id AND f.user_id=a.user_id
 WHERE date(a.apply_time)>='2026-11-01' AND date(a.apply_time)<'2026-12-01'
 AND date(f.apply_time)>='2026-11-01' AND date(f.apply_time)<'2026-12-01'
 AND f.is_remit=1 AND f.remit_cents>0
 AND date(f.remit_time)>='2026-11-01' AND date(f.remit_time)<'2026-12-01'
 AND f.due_date>'2000-01-01' AND f.due_date<='2026-12-02'
), segment_members AS (
__SEGMENTS__
), counts AS (
 SELECT s.scope,s.group_family AS family,s.group_batch AS batch,
 s.group_risk_level AS risk_level,s.group_strat AS strat,
 COUNT(DISTINCT s.user_id) AS recall_users,COUNT(*) AS recall_user_batches,
 COUNT(DISTINCT CASE WHEN a.serial_id IS NOT NULL THEN s.user_id END) AS full3_first_users,
 COUNT(a.serial_id) AS full3_first_user_batches,
 COUNT(DISTINCT CASE WHEN date(a.apply_time)>='2026-11-01' AND date(a.apply_time)<'2026-12-01' THEN s.user_id END) AS nov_first_users,
 SUM(CASE WHEN date(a.apply_time)>='2026-11-01' AND date(a.apply_time)<'2026-12-01' THEN 1 ELSE 0 END) AS nov_first_user_batches,
 COUNT(DISTINCT f.serial_id) AS due_orders,COUNT(DISTINCT f.user_id) AS due_users,
 COUNT(DISTINCT CASE WHEN f.loan_status_code=8 THEN f.serial_id END) AS overdue_orders,
 COUNT(DISTINCT CASE WHEN f.repaid_cents=0 THEN f.serial_id END) AS zero_cash_orders,
 COALESCE(SUM(f.remit_cents),0) AS principal_cents,
 COALESCE(SUM(f.repaid_cents),0) AS repaid_cents,
 COALESCE(SUM(f.repaid_cents-f.remit_cents),0) AS profit_cents,
 COALESCE(SUM(CASE WHEN f.loan_status_code=8 THEN f.remit_cents ELSE 0 END),0) AS overdue_principal_cents,
 COALESCE(SUM(CASE WHEN f.loan_status_code=8 THEN f.repaid_cents ELSE 0 END),0) AS overdue_repaid_cents,
 COALESCE(SUM(CASE WHEN f.repaid_cents=0 THEN f.remit_cents ELSE 0 END),0) AS zero_principal_cents
 FROM segment_members s
 LEFT JOIN first_orders a ON a.family=s.family AND a.batch=s.batch AND a.user_id=s.user_id
 LEFT JOIN eligible_financial f ON f.family=s.family AND f.batch=s.batch AND f.user_id=s.user_id
 GROUP BY s.scope,s.group_family,s.group_batch,s.group_risk_level,s.group_strat
)
SELECT *,nov_first_users*1.0/NULLIF(recall_users,0) AS nov_first_rate,
 full3_first_users*1.0/NULLIF(recall_users,0) AS full3_first_rate,
 profit_cents*1.0/NULLIF(principal_cents,0) AS profit_rate,
 overdue_orders*1.0/NULLIF(due_orders,0) AS overdue_rate,
 overdue_repaid_cents*1.0/NULLIF(overdue_principal_cents,0) AS overdue_recovery,
 zero_cash_orders*1.0/NULLIF(due_orders,0) AS zero_order_rate,
 zero_principal_cents*1.0/NULLIF(principal_cents,0) AS zero_principal_share
FROM counts ORDER BY scope,family,batch,risk_level,strat;
'''.replace('__SEGMENTS__','\nUNION ALL\n'.join(segments))
(HERE/'statistics.sql').write_text(sql,encoding='utf-8')
reference='''/* Archived original source-extraction SELECTs, for provenance ONLY.
Not executed in this task. Querying current warehouse data cannot reproduce old mutable repaid_amt.
The actual frozen recomputation is analysis.py + statistics.sql above local files.
The original membership source is eight raw table caches listed with hashes in source_manifest.json.
*/\n'''
reference+=(R/'all_application_lookup.sql').read_text()+'\n'+(F/'current_order_and_type_lookup.sql').read_text()
# Parameterize legacy private exclusion constants in this PUBLIC reference.
# The actual original files stay unchanged and SHA-verified in their old folders.
reference=re.sub(r'o\.user_id<>\d+',r'o.user_id<>ALL(%s::bigint[])',reference)
reference=reference.replace('Not executed in this task.',
    'Not executed in this task. Private excluded user IDs are bound as an array parameter.')
(HERE/'source_extraction_reference.sql').write_text(reference,encoding='utf-8')
print(json.dumps({'sources':len(sources),'rosters':len(rosters),'statistics_sql_lines':len(sql.splitlines())}))
