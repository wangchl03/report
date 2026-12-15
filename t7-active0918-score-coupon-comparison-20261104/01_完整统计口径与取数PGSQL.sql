/* T7+活跃召回：原七批coupon原分组与score排名对比。
   单位：批内去重用户；各批独立。业务时区America/Belize。
   同批每对组人数一致；score在该批全部有效[0,3000]分数中排序，不按coupon标签过滤。
   原五批保留11月9日发布的冻结统计及原查询窗口；新增1106、1116使用本次只读快照。
   分子：窗口内至少提单一次的去重人数；分母：组内全部入选人数。
   日期窗口左闭右开，含召回当天；未成熟或未纳入原冻结观察的窗口不输出。
   旧查询今天重跑可能受源表变化影响，冻结结果以同目录JSON为准。
   黑名单在本地填入各查询blacklist数组；公开附件不包含个人ID。
   全部比率与汇总差值由同目录复核程序按JSON中的计数复核。
*/
SET TIME ZONE 'America/Belize';


-- 9月18日：t7recalllist_active0918；原五批冻结观察查询。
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

-- 10月10日：t7recalllist_active1010；原五批冻结观察查询。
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
      AND o.apply_time < TIMESTAMP '2026-10-25 00:00:00'
      AND o.apply_date >= DATE '2026-10-10'
      AND o.apply_date < DATE '2026-10-25'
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
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-25 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 10月16日：t7recalllist_active1016；原五批冻结观察查询。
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
      AND o.apply_time < TIMESTAMP '2026-10-31 00:00:00'
      AND o.apply_date >= DATE '2026-10-16'
      AND o.apply_date < DATE '2026-10-31'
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
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-10-31 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 10月23日：t7recalllist_active1023；原五批冻结观察查询。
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
      AND o.apply_time < TIMESTAMP '2026-11-07 00:00:00'
      AND o.apply_date >= DATE '2026-10-23'
      AND o.apply_date < DATE '2026-11-07'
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
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-07 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 10月30日：t7recalllist_active1030；原五批冻结观察查询。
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
      AND o.apply_time < TIMESTAMP '2026-11-06 00:00:00'
      AND o.apply_date >= DATE '2026-10-30'
      AND o.apply_date < DATE '2026-11-06'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-02 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-06 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 11月6日：t7recalllist_active1106；本次新增批次查询。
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
      AND o.apply_time < TIMESTAMP '2026-11-21 00:00:00'
      AND o.apply_date >= DATE '2026-11-06'
      AND o.apply_date < DATE '2026-11-21'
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
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-21 00:00:00' THEN 1 ELSE 0 END) AS applied_users_15d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;

-- 11月16日：t7recalllist_active1116；本次新增批次查询。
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
      AND o.apply_time < TIMESTAMP '2026-11-23 00:00:00'
      AND o.apply_date >= DATE '2026-11-16'
      AND o.apply_date < DATE '2026-11-23'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-19 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-11-23 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;


/* 2026-12-15增量扩展：1123、1130、1205；原七批查询与冻结结果保留。
 观察截至2026-12-14（含）；0<=score<=3000；score DESC,user_id ASC；不限制共同候选名单。
 公开blacklist数组仍为空占位，执行时填入与原报告一致的本地永久黑名单。 */

-- 11月23日新增批次：t7recalllist_active1123
SET TIME ZONE 'America/Belize';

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

-- 11月30日新增批次：t7recalllist_active1130
SET TIME ZONE 'America/Belize';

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

-- 12月5日新增批次：t7recalllist_active1205
SET TIME ZONE 'America/Belize';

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
      AND o.apply_time < TIMESTAMP '2026-12-12 00:00:00'
      AND o.apply_date >= DATE '2026-12-05'
      AND o.apply_date < DATE '2026-12-12'
    GROUP BY o.user_id
)
SELECT m.scheme, COALESCE(m.group_id,0) AS group_id,
       COUNT(*) AS selected_users,
       COUNT(DISTINCT m.user_id) AS distinct_users,
       MIN(m.score_rank) AS min_rank, MAX(m.score_rank) AS max_rank,
       MIN(m.score)::text AS min_score, MAX(m.score)::text AS max_score,
       SUM(CASE WHEN m.coupon_label='-90' THEN 1 ELSE 0 END) AS coupon_minus90_users,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-08 00:00:00' THEN 1 ELSE 0 END) AS applied_users_3d,
       SUM(CASE WHEN a.first_apply_time < TIMESTAMP '2026-12-12 00:00:00' THEN 1 ELSE 0 END) AS applied_users_7d
FROM sample_members m
LEFT JOIN first_application a ON a.user_id=m.user_id
GROUP BY GROUPING SETS ((m.scheme,m.group_id),(m.scheme))
ORDER BY m.scheme, group_id;
