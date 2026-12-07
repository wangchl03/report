/* Archived original source-extraction SELECTs, for provenance ONLY.
Not executed in this task. Private excluded user IDs are bound as an array parameter. Querying current warehouse data cannot reproduce old mutable repaid_amt.
The actual frozen recomputation is analysis.py + statistics.sql above local files.
The original membership source is eight raw table caches listed with hashes in source_manifest.json.
*/
-- Read-only all-status historical application identities; no funding/maturity/month filter before first selection.
SELECT o.user_id,o.serial_id,o.apply_time,o.loan_type
FROM wangchuanliang.order_loan_f_v2_copy o
WHERE o.user_id=ANY(%s::bigint[]) AND o.user_id>0 AND o.user_id<>ALL(%s::bigint[])
 AND ((o.apply_time>=TIMESTAMP '2026-10-30' AND o.apply_time<TIMESTAMP '2026-11-02')
  OR (o.apply_time>=TIMESTAMP '2026-11-06' AND o.apply_time<TIMESTAMP '2026-11-09')
  OR (o.apply_time>=TIMESTAMP '2026-11-16' AND o.apply_time<TIMESTAMP '2026-11-19')
  OR (o.apply_time>=TIMESTAMP '2026-11-23' AND o.apply_time<TIMESTAMP '2026-11-26'));

-- A single read-only REPEATABLE READ snapshot; maturity date and order keys are bound parameters.
SELECT o.user_id,o.serial_id,o.apply_time,o.loan_type,o.is_remit,o.remit_time,
 o.remit_amt::text AS remit_amt,o.repaid_amt::text AS repaid_amt,o.due_date,
 o.repaid_time,o.is_repaid,o.loan_status_code,o.total_term,o.product_no,o.interest_type
FROM wangchuanliang.order_loan_f_v2_copy o
WHERE o.user_id>0 AND o.user_id<>ALL(%s::bigint[])
 AND o.apply_time>=TIMESTAMP '2026-11-01' AND o.apply_time<TIMESTAMP '2026-12-01'
 AND o.is_remit=1 AND o.remit_amt>0
 AND o.remit_time>=TIMESTAMP '2026-11-01' AND o.remit_time<TIMESTAMP '2026-12-01'
 AND o.due_date>DATE '2000-01-01' AND o.due_date<%s::date
ORDER BY o.serial_id;

WITH keys AS (SELECT UNNEST(%s::bigint[]) AS serial_id)
SELECT k.serial_id,COUNT(s.serial_id) AS mapping_rows,
 COUNT(DISTINCT CASE WHEN s.serial_id IS NOT NULL THEN COALESCE(s.recycle_type,-999) END) AS type_versions,
 CASE WHEN COUNT(DISTINCT CASE WHEN s.serial_id IS NOT NULL THEN COALESCE(s.recycle_type,-999) END)=1
      THEN MAX(s.recycle_type) END AS recycle_type
FROM keys k LEFT JOIN wangchuanliang.side_recycle_type_copy s
 ON s.serial_id=k.serial_id
GROUP BY k.serial_id ORDER BY k.serial_id;
