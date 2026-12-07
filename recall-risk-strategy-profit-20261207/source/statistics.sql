/* SQLite 3 complete aggregate SELECT over ORIGINAL FROZEN INPUTS, not a live warehouse query.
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
SELECT 'overall' AS scope,'' AS group_family,'' AS group_batch,'' AS group_risk_level,'' AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_risk' AS scope,'' AS group_family,'' AS group_batch,c.risk_level AS group_risk_level,'' AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_strategy' AS scope,'' AS group_family,'' AS group_batch,'' AS group_risk_level,c.strat AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'risk_strategy' AS scope,'' AS group_family,'' AS group_batch,c.risk_level AS group_risk_level,c.strat AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_family' AS scope,c.family AS group_family,'' AS group_batch,'' AS group_risk_level,'' AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_family_risk' AS scope,c.family AS group_family,'' AS group_batch,c.risk_level AS group_risk_level,'' AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_family_strategy' AS scope,c.family AS group_family,'' AS group_batch,'' AS group_risk_level,c.strat AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_family_risk_strategy' AS scope,c.family AS group_family,'' AS group_batch,c.risk_level AS group_risk_level,c.strat AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_batch' AS scope,c.family AS group_family,c.batch AS group_batch,'' AS group_risk_level,'' AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_batch_risk' AS scope,c.family AS group_family,c.batch AS group_batch,c.risk_level AS group_risk_level,'' AS group_strat,c.* FROM frozen_cohort c
UNION ALL
SELECT 'by_batch_risk_strategy' AS scope,c.family AS group_family,c.batch AS group_batch,c.risk_level AS group_risk_level,c.strat AS group_strat,c.* FROM frozen_cohort c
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
