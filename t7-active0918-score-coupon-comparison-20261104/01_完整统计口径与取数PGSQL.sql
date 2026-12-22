/* T7+活跃召回原十批刷新：实际查询的公开去标识版本。
   本次同一只读REPEATABLE READ快照，查询开始时钟和源表完整观测日见预检输出。
   黑名单由本地已配置清单传参。公开版本中黑名单数组为空占位，以免泄露用户ID；实际复现须填入同一授权清单。
   原批次固定coupon_level_2组序；score全体有效[0,3000]排序，score DESC, user_id ASC，按coupon组人数等长切组。
   同一去重用户可同时入选两套方案；各方案独立。窗口含召回日，3/7/15/30自然日，apply_time与apply_date双左闭右开。
   最新观察日仍可能有增量，按原口径保守排除该日，未成熟窗口不输出。
*/
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL TIME ZONE 'America/Belize';
SET LOCAL statement_timeout='90s';
SET LOCAL query_dop=1;
SET LOCAL work_mem='64MB';
SET LOCAL enable_vector_engine=off;

-- 名单质量预检、快照与订单最近业务日覆盖
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), raw AS MATERIALIZED (
    SELECT 't7recalllist_active0918'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active0918
    UNION ALL
    SELECT 't7recalllist_active1010'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1010
    UNION ALL
    SELECT 't7recalllist_active1016'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1016
    UNION ALL
    SELECT 't7recalllist_active1023'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1023
    UNION ALL
    SELECT 't7recalllist_active1030'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1030
    UNION ALL
    SELECT 't7recalllist_active1106'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1106
    UNION ALL
    SELECT 't7recalllist_active1116'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1116
    UNION ALL
    SELECT 't7recalllist_active1123'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1123
    UNION ALL
    SELECT 't7recalllist_active1130'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1130
    UNION ALL
    SELECT 't7recalllist_active1205'::text AS batch, churn_user_id::numeric AS raw_uid, NULLIF(TRIM(coupon_level_2::text),'') AS label, score FROM wangchuanliang.t7recalllist_active1205
), clean AS MATERIALIZED (
    SELECT DISTINCT batch, raw_uid::bigint AS uid, label, score
    FROM raw r
    WHERE raw_uid>0 AND raw_uid::text NOT IN ('NaN','Infinity','-Infinity')
      AND raw_uid=TRUNC(raw_uid)
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=r.raw_uid)
)
SELECT 'clock'::text AS kind, row_to_json(x)::text AS data FROM (
    SELECT CURRENT_TIMESTAMP AT TIME ZONE 'America/Belize' AS business_time,
           CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Shanghai' AS beijing_time,
           current_setting('transaction_read_only') AS readonly,
           current_setting('transaction_isolation') AS isolation)x
UNION ALL SELECT 'labels',row_to_json(x)::text FROM (
    SELECT batch,label,COUNT(*) AS users,MIN(score) AS min_score,MAX(score) AS max_score,
           SUM(CASE WHEN score BETWEEN 0 AND 3000 THEN 1 ELSE 0 END) AS valid_score_users
    FROM clean GROUP BY batch,label)x
UNION ALL SELECT 'quality',row_to_json(x)::text FROM (
    SELECT batch,COUNT(*) AS source_rows,COUNT(DISTINCT raw_uid) AS source_users,
           COUNT(DISTINCT CASE WHEN EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=r.raw_uid) THEN raw_uid END) AS blacklisted_users,
           SUM(CASE WHEN raw_uid IS NULL OR raw_uid<=0 OR raw_uid::text IN ('NaN','Infinity','-Infinity') OR raw_uid<>TRUNC(raw_uid) THEN 1 ELSE 0 END) AS invalid_uid_rows,
           (SELECT COUNT(*) FROM (SELECT c.uid FROM clean c WHERE c.batch=r.batch GROUP BY c.uid HAVING COUNT(*)>1)z) AS conflicting_user_ids
    FROM raw r GROUP BY batch)x
UNION ALL SELECT 'order_days',row_to_json(x)::text FROM (
    SELECT apply_time::date AS apply_day,COUNT(*) AS orders,MAX(apply_time) AS latest_time
    FROM wangchuanliang.order_loan_f_v2_copy
    WHERE apply_time >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Belize')::date-INTERVAL '12 days'
      AND apply_date >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Belize')::date-INTERVAL '12 days'
      AND apply_time < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Belize')::date+INTERVAL '1 day'
    GROUP BY apply_time::date)x;

-- 9月18日：t7recalllist_active0918
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '637-1000'),
        (2, '561-636'),
        (3, '518-560'),
        (4, '460-517'),
        (5, '459-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active0918
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-09-18 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-10-18 00:00:00'
      AND o.apply_date >= DATE '2026-09-18'
      AND o.apply_date < DATE '2026-10-18'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-09-21 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-09-25 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-03 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-18 00:00:00' THEN 1 ELSE 0 END) AS applied_users_30d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 10月10日：t7recalllist_active1010
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '637-1000'),
        (2, '561-636'),
        (3, '518-560'),
        (4, '460-517'),
        (5, '459-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1010
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-10-10 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-11-09 00:00:00'
      AND o.apply_date >= DATE '2026-10-10'
      AND o.apply_date < DATE '2026-11-09'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-13 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-17 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-25 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-09 00:00:00' THEN 1 ELSE 0 END) AS applied_users_30d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 10月16日：t7recalllist_active1016
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '637-1000'),
        (2, '561-636'),
        (3, '518-560'),
        (4, '460-517'),
        (5, '459-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1016
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-10-16 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-11-15 00:00:00'
      AND o.apply_date >= DATE '2026-10-16'
      AND o.apply_date < DATE '2026-11-15'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-19 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-23 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-31 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-15 00:00:00' THEN 1 ELSE 0 END) AS applied_users_30d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 10月23日：t7recalllist_active1023
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '637-1000'),
        (2, '561-636'),
        (3, '518-560'),
        (4, '460-517'),
        (5, '459-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1023
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-10-23 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-11-22 00:00:00'
      AND o.apply_date >= DATE '2026-10-23'
      AND o.apply_date < DATE '2026-11-22'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-26 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-30 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-07 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-22 00:00:00' THEN 1 ELSE 0 END) AS applied_users_30d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 10月30日：t7recalllist_active1030
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '600-1000'),
        (2, '528-600'),
        (3, '528-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1030
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-10-30 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-11-29 00:00:00'
      AND o.apply_date >= DATE '2026-10-30'
      AND o.apply_date < DATE '2026-11-29'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-02 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-06 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-14 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-29 00:00:00' THEN 1 ELSE 0 END) AS applied_users_30d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 11月6日：t7recalllist_active1106
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '600-1000'),
        (2, '528-600'),
        (3, '528-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1106
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-11-06 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-12-06 00:00:00'
      AND o.apply_date >= DATE '2026-11-06'
      AND o.apply_date < DATE '2026-12-06'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-09 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-13 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-21 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-06 00:00:00' THEN 1 ELSE 0 END) AS applied_users_30d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 11月16日：t7recalllist_active1116
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '600-1000'),
        (2, '528-600'),
        (3, '528-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1116
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-11-16 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-12-16 00:00:00'
      AND o.apply_date >= DATE '2026-11-16'
      AND o.apply_date < DATE '2026-12-16'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-19 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-23 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-01 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-16 00:00:00' THEN 1 ELSE 0 END) AS applied_users_30d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 11月23日：t7recalllist_active1123
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '600-1000'),
        (2, '528-600'),
        (3, '528-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1123
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-11-23 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-12-08 00:00:00'
      AND o.apply_date >= DATE '2026-11-23'
      AND o.apply_date < DATE '2026-12-08'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-26 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-30 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-08 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 11月30日：t7recalllist_active1130
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '600-1000'),
        (2, '528-600'),
        (3, '528-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1130
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-11-30 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-12-15 00:00:00'
      AND o.apply_date >= DATE '2026-11-30'
      AND o.apply_date < DATE '2026-12-15'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-03 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-07 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-15 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 12月5日：t7recalllist_active1205
WITH blacklist AS (
    SELECT UNNEST(ARRAY[]::bigint[]) AS user_id
), label_order(group_id, coupon_label) AS (
    VALUES (1, '600-1000'),
        (2, '528-600'),
        (3, '528-')
), source_users AS (
    SELECT DISTINCT churn_user_id::bigint AS user_id,
           TRIM(coupon_level_2::text) AS coupon_label, score
    FROM wangchuanliang.t7recalllist_active1205
    WHERE churn_user_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM blacklist b WHERE b.user_id=churn_user_id::bigint)
), coupon_users AS (
    SELECT u.user_id, u.score, u.coupon_label, g.group_id
    FROM source_users u
    JOIN label_order g ON g.coupon_label=u.coupon_label
), group_sizes AS (
    SELECT g.group_id, g.coupon_label, COUNT(c.user_id) AS users
    FROM label_order g
    LEFT JOIN coupon_users c ON c.group_id=g.group_id
    GROUP BY g.group_id, g.coupon_label
), rank_bounds AS (
    SELECT group_id, coupon_label, users,
           SUM(users) OVER (ORDER BY group_id)-users+1 AS min_rank,
           SUM(users) OVER (ORDER BY group_id) AS max_rank
    FROM group_sizes
), ranked_score AS (
    SELECT user_id, score, coupon_label,
           ROW_NUMBER() OVER (ORDER BY score DESC, user_id ASC) AS score_rank
    FROM source_users
    WHERE score BETWEEN 0 AND 3000
), sample_members AS (
    SELECT 'coupon'::text AS scheme, c.group_id, c.user_id, c.score,
           c.coupon_label, NULL::bigint AS score_rank
    FROM coupon_users c
    UNION ALL
    SELECT 'score'::text AS scheme, g.group_id, s.user_id, s.score,
           s.coupon_label, s.score_rank
    FROM ranked_score s
    JOIN rank_bounds g ON s.score_rank BETWEEN g.min_rank AND g.max_rank
), candidate_users AS (
    SELECT DISTINCT user_id FROM sample_members
), first_application AS (
    SELECT o.user_id, MIN(o.apply_time) AS first_apply_time
    FROM wangchuanliang.order_loan_f_v2_copy o
    JOIN candidate_users u ON u.user_id=o.user_id
    WHERE o.apply_time >= TIMESTAMP '2026-12-05 00:00:00'
      AND o.apply_time < TIMESTAMP '2026-12-20 00:00:00'
      AND o.apply_date >= DATE '2026-12-05'
      AND o.apply_date < DATE '2026-12-20'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-08 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-12 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-20 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

ROLLBACK;
