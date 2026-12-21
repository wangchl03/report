-- 0910—1219 召回策略经营分析：PostgreSQL 复算入口
-- PostgreSQL 14+ / psql。先在授权本地项目目录运行：
--   python code/analysis.py --root . --prepare-pgsql
--   psql -X -v ON_ERROR_STOP=1 -d <本地分析库> -f postgresql_reproduction.sql
-- 以下 SQL 使用会话临时表；与原始数仓隔离，不修改源库。
-- pgsql_input/ 不包含原始 UID 或订单编号，但属于私有逐行分析事实，禁止公开分发。
-- SQL 结果是内部未抑制统计；公开指标需经原 analysis.py 的 public_frame() 抑制。
-- 业务时间为 America/Belize，快照实际日期从 parameters.csv 读取。

\set ON_ERROR_STOP on
BEGIN;
SET LOCAL TIME ZONE 'America/Belize';
CREATE TEMP TABLE pg_parameters(business_snapshot timestamp, maturity_last_day date);
CREATE TEMP TABLE pg_event (
    eid bigint PRIMARY KEY, family text NOT NULL, strat text NOT NULL, batch text NOT NULL,
    period text NOT NULL, recall_date date NOT NULL, first_apply_time timestamp, applied integer NOT NULL,
    recall_n numeric, submit_n numeric, apply_orders numeric, funded_orders numeric,
    due_orders numeric, due_principal numeric, due_repaid numeric, overdue_n numeric,
    overdue_principal numeric, overdue_repaid numeric, zero_n numeric, zero_principal numeric,
    landmark_eligible integer, post_hours numeric, features jsonb, behavior jsonb
);
CREATE TEMP TABLE pg_order (
    eid bigint NOT NULL REFERENCES pg_event(eid), family text NOT NULL, strat text NOT NULL,
    batch text NOT NULL, period text NOT NULL, due_date date,
    apply_orders numeric, funded_orders numeric, due_orders numeric, due_principal numeric,
    due_repaid numeric, overdue_n numeric, overdue_principal numeric, overdue_repaid numeric,
    zero_n numeric, zero_principal numeric, features jsonb
);
CREATE TEMP TABLE pg_combo(panel text, scope text, dim1 text, dim2 text, dim3 text);
CREATE TEMP TABLE pg_experiment_members(
    eid bigint REFERENCES pg_event(eid), family text,batch text,test_id text,arm text,test_label text, period text
);
CREATE TEMP TABLE pg_selected_rules(
    rule_id text,family text,strat text,direction text,selection_score numeric,
    dim1 text,level1 text,dim2 text,level2 text
);
\copy pg_parameters FROM 'pgsql_input/parameters.csv' WITH (FORMAT CSV, HEADER true)
\copy pg_event FROM 'pgsql_input/event_fact.csv' WITH (FORMAT CSV, HEADER true)
\copy pg_order FROM 'pgsql_input/order_fact.csv' WITH (FORMAT CSV, HEADER true)
\copy pg_combo FROM 'pgsql_input/combos.csv' WITH (FORMAT CSV, HEADER true)
\copy pg_experiment_members FROM 'pgsql_input/experiment_members.csv' WITH (FORMAT CSV, HEADER true)
\copy pg_selected_rules FROM 'pgsql_input/selected_rules.csv' WITH (FORMAT CSV, HEADER true)

CREATE INDEX ON pg_order(eid);
CREATE INDEX ON pg_event(family,strat,batch);
ANALYZE pg_event;
ANALYZE pg_order;

-- 0. 校验连接、观察截止、全局去重订单归属后的一致性。
DO $$
BEGIN
    IF (SELECT count(*) FROM pg_parameters) <> 1 THEN
        RAISE EXCEPTION 'Exactly one frozen business timestamp is required';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_event WHERE applied NOT IN (0,1)
        OR (first_apply_time IS NOT NULL) <> (applied = 1)) THEN
        RAISE EXCEPTION 'First application status mismatch';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_order WHERE due_orders > funded_orders OR funded_orders > apply_orders) THEN
        RAISE EXCEPTION 'Maturity/funding/application count mismatch';
    END IF;
    IF EXISTS (
      SELECT 1 FROM pg_order o JOIN pg_event e USING(eid)
      WHERE (o.family,o.strat,o.batch,o.period) IS DISTINCT FROM (e.family,e.strat,e.batch,e.period)
    ) THEN RAISE EXCEPTION 'Order-to-event assignment mismatch'; END IF;
    IF EXISTS (
        SELECT 1 FROM pg_event e
        LEFT JOIN (SELECT eid,sum(apply_orders) apply_orders,sum(due_orders) due_orders,
                          sum(due_principal) due_principal,sum(due_repaid) due_repaid
                   FROM pg_order GROUP BY eid) o USING(eid)
        WHERE e.apply_orders<>coalesce(o.apply_orders,0) OR e.due_orders<>coalesce(o.due_orders,0)
           OR abs(e.due_principal-coalesce(o.due_principal,0))>0.001
           OR abs(e.due_repaid-coalesce(o.due_repaid,0))>0.001
    ) THEN RAISE EXCEPTION 'Loan facts do not reconcile to recall events'; END IF;
END $$;

-- 报告敏感性：最近到期业务日的风险底数排除，召回/提单/放款底数保持原值。
CREATE TEMP VIEW pg_event_strict AS
WITH excluded AS (
    SELECT eid,sum(due_orders) due_orders,sum(due_principal) due_principal,sum(due_repaid) due_repaid,
           sum(overdue_n) overdue_n,sum(overdue_principal) overdue_principal,
           sum(overdue_repaid) overdue_repaid,sum(zero_n) zero_n,sum(zero_principal) zero_principal
    FROM pg_order CROSS JOIN pg_parameters
    WHERE due_orders=1 AND due_date=maturity_last_day
    GROUP BY eid
)
SELECT e.eid,e.family,e.strat,e.batch,e.period,e.recall_date,e.first_apply_time,e.applied,
       e.recall_n,e.submit_n,e.apply_orders,e.funded_orders,
       e.due_orders-coalesce(x.due_orders,0) AS due_orders,
       e.due_principal-coalesce(x.due_principal,0) AS due_principal,
       e.due_repaid-coalesce(x.due_repaid,0) AS due_repaid,
       e.overdue_n-coalesce(x.overdue_n,0) AS overdue_n,
       e.overdue_principal-coalesce(x.overdue_principal,0) AS overdue_principal,
       e.overdue_repaid-coalesce(x.overdue_repaid,0) AS overdue_repaid,
       e.zero_n-coalesce(x.zero_n,0) AS zero_n,
       e.zero_principal-coalesce(x.zero_principal,0) AS zero_principal,
       e.features
FROM pg_event e LEFT JOIN excluded x USING(eid);

-- 1. 统一事实来源：事件级转化分母和订单级经营分母分开。
-- 订单归属已由 source_code.zip 中 base_orders_compressed.sql 全局唯一确定。
-- SQL 固定 D0 样本只纳入D0完整且D1前未提单、D3已经结束的事件。
CREATE TEMP VIEW pg_fact AS
SELECT 'event'::text fact_set,eid,family,strat,batch,period,recall_date,recall_n,submit_n,
       apply_orders,funded_orders,due_orders,due_principal,due_repaid,overdue_n,
       overdue_principal,overdue_repaid,zero_n,zero_principal,features FROM pg_event
UNION ALL
SELECT 'order',eid,family,strat,batch,period,NULL::date,NULL::numeric,NULL::numeric,
       apply_orders,funded_orders,due_orders,due_principal,due_repaid,overdue_n,
       overdue_principal,overdue_repaid,zero_n,zero_principal,features FROM pg_order
UNION ALL
SELECT 'strict',eid,family,strat,batch,period,recall_date,recall_n,submit_n,
       apply_orders,funded_orders,due_orders,due_principal,due_repaid,overdue_n,
       overdue_principal,overdue_repaid,zero_n,zero_principal,features FROM pg_event_strict
UNION ALL
SELECT 'landmark',eid,family,strat,batch,period,recall_date,1,
       CASE WHEN first_apply_time>=recall_date+1 AND first_apply_time<recall_date+3 THEN 1 ELSE 0 END,
       apply_orders,funded_orders,due_orders,due_principal,due_repaid,overdue_n,
       overdue_principal,overdue_repaid,zero_n,zero_principal,features
FROM pg_event CROSS JOIN pg_parameters
WHERE landmark_eligible=1 AND recall_date+3<=business_snapshot;

CREATE TEMP TABLE pg_cells (
    section text,scope text,family text,strat text,batch text,period text,
    dim1 text,level1 text,dim2 text,level2 text,dim3 text,level3 text,
    recall_n numeric,submit_n numeric,apply_orders numeric,funded_orders numeric,
    due_orders numeric,due_principal numeric,due_repaid numeric,overdue_n numeric,
    overdue_principal numeric,overdue_repaid numeric,zero_n numeric,zero_principal numeric
);

-- 2. 一次调用复算一个交叉组合；实际新增/活跃、策略合计与全部客群均由底数相加。
-- 订单段 count(distinct eid) 为该格去重提单事件数。订单分段跨格不能直接相加。
CREATE FUNCTION pg_temp.add_cells(p_section text,p_scope text,p_fact_set text,
    d1 text DEFAULT '',d2 text DEFAULT '',d3 text DEFAULT '',
    split_batch boolean DEFAULT false,split_period boolean DEFAULT false,
    label_period text DEFAULT '全部',train_only boolean DEFAULT false)
RETURNS void LANGUAGE sql AS $$
INSERT INTO pg_cells
WITH src AS (
    SELECT f.*,CASE WHEN split_batch THEN f.batch ELSE '全部' END AS b,
           CASE WHEN split_period THEN f.period ELSE label_period END AS p,
           CASE WHEN coalesce(d1,'')='' THEN '' ELSE f.features->>d1 END AS l1,
           CASE WHEN coalesce(d2,'')='' THEN '' ELSE f.features->>d2 END AS l2,
           CASE WHEN coalesce(d3,'')='' THEN '' ELSE f.features->>d3 END AS l3
    FROM pg_fact f WHERE f.fact_set=p_fact_set AND (NOT train_only OR f.period='发现期')
)
SELECT p_section,p_scope,CASE WHEN grouping(family)=1 THEN '全部' ELSE family END,
       CASE WHEN grouping(strat)=1 THEN '合计' ELSE strat END,b,p,
       coalesce(d1,''),l1,coalesce(d2,''),l2,coalesce(d3,''),l3,
       sum(recall_n),CASE WHEN p_fact_set='order' THEN count(DISTINCT eid) ELSE sum(submit_n) END,
       sum(apply_orders),sum(funded_orders),sum(due_orders),sum(due_principal),sum(due_repaid),
       sum(overdue_n),sum(overdue_principal),sum(overdue_repaid),sum(zero_n),sum(zero_principal)
FROM src GROUP BY b,p,l1,l2,l3,GROUPING SETS ((family,strat),(family),(strat),());
$$;

SELECT pg_temp.add_cells('overview','pre_recall','event');
SELECT pg_temp.add_cells('batch','pre_recall','event',split_batch=>true);
SELECT pg_temp.add_cells('period','pre_recall','event',split_period=>true);
SELECT pg_temp.add_cells('risk_sensitivity','pre_recall','event',label_period=>'原统一口径');
SELECT pg_temp.add_cells('risk_sensitivity','pre_recall','strict',label_period=>
  '排除'||to_char(maturity_last_day,'MM/DD')||'到期') FROM pg_parameters;

-- 全量单双三维及行为变化组合清单沿用 analysis.py 的真实规则，不手工省略维度。
DO $$ DECLARE c record;
BEGIN
    FOR c IN SELECT * FROM pg_combo WHERE panel<>'strategy_compare' LOOP
        PERFORM pg_temp.add_cells(c.panel,c.scope,
          CASE WHEN c.panel='landmark' THEN 'landmark'
               WHEN c.panel LIKE 'submit_%' OR c.panel LIKE 'change_submit_%' THEN 'order' ELSE 'event' END,
          c.dim1,c.dim2,c.dim3);
    END LOOP;
    -- 训练期候选初筛的单/双维格；留出期不参与筛选。
    PERFORM pg_temp.add_cells('train_screen','pre_recall','event',train_only=>true);
    FOR c IN SELECT * FROM pg_combo WHERE panel='strategy_compare' LOOP
        PERFORM pg_temp.add_cells('train_screen','pre_recall','event',c.dim1,c.dim2,c.dim3,train_only=>true);
    END LOOP;
END $$;

-- 比率仅由真实汇总底数计算，分母为0返回 NULL。
CREATE FUNCTION pg_temp.rate(n numeric,d numeric) RETURNS numeric
LANGUAGE sql IMMUTABLE AS $$ SELECT n/nullif(d,0) $$;

-- Wilson 95% 置信区间（与原代码相同 z 值）。
CREATE FUNCTION pg_temp.wilson(n numeric,d numeric, direction integer) RETURNS numeric
LANGUAGE sql IMMUTABLE AS $$
WITH p AS (SELECT pg_temp.rate(n,d) p,1.959963984540054::numeric z)
SELECT CASE WHEN d=0 OR d IS NULL THEN NULL
    WHEN direction<0 THEN greatest(0,(p+z*z/(2*d)-z*sqrt(greatest(0,p*(1-p)/d+z*z/(4*d*d))))/(1+z*z/d))
    ELSE least(1,(p+z*z/(2*d)+z*sqrt(greatest(0,p*(1-p)/d+z*z/(4*d*d))))/(1+z*z/d)) END
FROM p
$$;

CREATE TEMP VIEW pg_metric_summary AS
SELECT c.*,pg_temp.rate(submit_n,recall_n) submit_rate,
    due_repaid-due_principal profit_amt,pg_temp.rate(due_repaid-due_principal,due_principal) profit_rate,
    pg_temp.rate(overdue_n,due_orders) overdue_rate,pg_temp.rate(overdue_repaid,overdue_principal) overdue_repay_rate,
    pg_temp.rate(zero_n,due_orders) zero_rate,pg_temp.rate(zero_principal,due_principal) zero_principal_rate,
    pg_temp.wilson(submit_n,recall_n,-1) submit_ci_lo,pg_temp.wilson(submit_n,recall_n,1) submit_ci_hi,
    pg_temp.wilson(overdue_n,due_orders,-1) overdue_ci_lo,pg_temp.wilson(overdue_n,due_orders,1) overdue_ci_hi,
    pg_temp.rate(due_orders,funded_orders) maturity_rate,
    CASE WHEN coalesce(recall_n,submit_n)<5 THEN '隐去不足5人次'
         WHEN due_orders<20 THEN '到期样本有限'
         WHEN due_orders>=50 THEN '样本相对充足' ELSE '探索样本' END evidence
FROM pg_cells c;

-- 3. 行为：覆盖不足或实际后窗时长≤0不进入次数比较。
-- 活跃日期以实际观察自然日为分母，其余指标统一按每24小时。
CREATE TEMP VIEW pg_behavior AS
WITH metric_list(key,metric) AS (VALUES
  ('days','活跃日期数'),('logs','行为日志'),('amount','更改金额'),
  ('term','切换期次'),('plan','查看还款计划'),('core','任一核心行为'),('page','进入提单页')),
source AS (
    SELECT e.family,e.strat,e.applied,e.post_hours,m.key,m.metric,w.days,
           CASE WHEN e.applied=1 THEN '已提单' ELSE '未提单' END applied_group,
           (e.behavior->>('pre'||w.days||'_'||m.key))::numeric pre,
           (e.behavior->>('post_'||m.key))::numeric post,
           e.recall_date+3<=p.business_snapshot full_d3
    FROM pg_event e CROSS JOIN pg_parameters p CROSS JOIN metric_list m
    CROSS JOIN (VALUES (3),(7)) w(days)
    WHERE e.post_hours>0
),expanded AS (
    SELECT s.*,q.period,c.cohort FROM source s
    CROSS JOIN LATERAL (VALUES ('全部'),('完整三日批次')) q(period)
    CROSS JOIN LATERAL (VALUES ('全部'),(s.applied_group)) c(cohort)
    WHERE pre IS NOT NULL AND post IS NOT NULL AND (q.period='全部' OR full_d3)
),g AS (
    SELECT CASE WHEN grouping(family)=1 THEN '全部' ELSE family END family,
           CASE WHEN grouping(strat)=1 THEN '合计' ELSE strat END strat,period,cohort,metric,key,days baseline_window,
           count(*) n,sum(applied) submit_n,sum(24*days) pre_hours,sum(post_hours) post_hours,
           sum(days) pre_exposure_days,sum(ceil(post_hours/24)) post_exposure_days,
           sum(pre) pre_total,sum(post) post_total,count(*) FILTER (WHERE pre>0) pre_active_n,
           count(*) FILTER (WHERE post>0) post_active_n,count(*) FILTER (WHERE pre<=0 AND post>0) new_active_n,
           count(*) FILTER (WHERE pre>0 AND post<=0) lost_active_n
    FROM expanded GROUP BY period,cohort,metric,key,days,GROUPING SETS ((family,strat),(family),(strat),())
),r AS (
    SELECT g.*,CASE WHEN key='days' THEN '每个观察自然日活跃比例' ELSE '每24小时次数' END rate_basis,
       pg_temp.rate(pre_total,CASE WHEN key='days' THEN pre_exposure_days ELSE pre_hours/24.0 END) pre_rate,
       pg_temp.rate(post_total,CASE WHEN key='days' THEN post_exposure_days ELSE post_hours/24.0 END) post_rate
    FROM g
)
SELECT r.*,post_rate-pre_rate delta_rate,pg_temp.rate(pre_active_n,n) pre_active_rate,
    pg_temp.rate(post_active_n,n) post_active_rate,pg_temp.rate(new_active_n,n) new_active_rate,
    pg_temp.rate(lost_active_n,n) lost_active_rate,
    CASE WHEN n<5 THEN '隐去不足5人次' WHEN n<50 THEN '样本有限' ELSE '描述性比较' END evidence
FROM r;

-- 4. 24小时先行行为共同支持标准化；相同客群/批次/风险/score/活跃分层内，
-- base 与目标策略双方≥10人，使用目标策略分层人次作为权重。
CREATE TEMP VIEW pg_behavior_standardized AS
WITH metric_list(key,metric) AS (VALUES ('logs','行为日志'),('amount','更改金额'),
    ('term','切换期次'),('plan','查看还款计划'),('core','任一核心行为'),('page','进入提单页')),
source AS (
    SELECT e.family,e.strat,e.batch,e.features->>'risk_level' risk,e.features->>'score_pct' score,
           e.features->>'pre7_active' activity,w.days,m.metric,
           (e.behavior->>('pre'||w.days||'_'||m.key))::numeric/w.days AS before,
           (e.behavior->>('landmark24_'||m.key))::numeric AS after,
           CASE WHEN e.first_apply_time>=e.recall_date+1 AND e.first_apply_time<e.recall_date+3 THEN 1 ELSE 0 END converted
    FROM pg_event e CROSS JOIN pg_parameters p CROSS JOIN metric_list m CROSS JOIN (VALUES (3),(7)) w(days)
    WHERE e.landmark_eligible=1 AND e.recall_date+3<=p.business_snapshot
),s AS (
    SELECT family,strat,batch,risk,score,activity,days,metric,count(*) n,
           avg(before) pre_rate,avg(after) post_rate,avg(after-before) delta,avg(converted) submit_rate
    FROM source WHERE before IS NOT NULL AND after IS NOT NULL
    GROUP BY family,strat,batch,risk,score,activity,days,metric
),matched AS (
    SELECT t.*,b.n base_n,b.pre_rate base_pre,b.post_rate base_post,b.delta base_delta,b.submit_rate base_submit,
      CASE WHEN t.n>=10 AND b.n>=10 THEN t.n ELSE 0 END weight
    FROM s t LEFT JOIN (SELECT * FROM s WHERE strat='base') b USING(family,batch,risk,score,activity,days,metric)
    WHERE t.strat<>'base'
),g AS (
    SELECT CASE WHEN grouping(family)=1 THEN '全部' ELSE family END family,strat,days baseline_window,metric,
      sum(n) n,sum(weight) common_n,sum(CASE WHEN weight>0 THEN base_n ELSE 0 END) base_n,
      count(*) FILTER (WHERE weight>0) common_cells,
      pg_temp.rate(sum(weight*pre_rate),sum(weight)) pre_rate,pg_temp.rate(sum(weight*post_rate),sum(weight)) post_rate,
      pg_temp.rate(sum(weight*delta),sum(weight)) raw_delta,
      pg_temp.rate(sum(weight*base_pre),sum(weight)) base_pre_rate,
      pg_temp.rate(sum(weight*base_post),sum(weight)) base_post_rate,
      pg_temp.rate(sum(weight*base_delta),sum(weight)) base_delta,
      pg_temp.rate(sum(weight*submit_rate),sum(weight)) submit_rate,
      pg_temp.rate(sum(weight*base_submit),sum(weight)) base_submit_rate
    FROM matched GROUP BY strat,days,metric,GROUPING SETS ((family),())
)
SELECT g.*,pg_temp.rate(common_n,n) common_coverage,raw_delta-base_delta adjusted_delta,
       submit_rate-base_submit_rate submit_delta,
       CASE WHEN pg_temp.rate(common_n,n)>=0.5 THEN '共同支持≥50%' ELSE '共同支持不足' END evidence
FROM g;

-- 5. 策略共同支持对照：同客群/批次/特征格内，人数≥10、财务比较双方到期≥5。
CREATE TEMP TABLE pg_strategy_compare (
    family text,strat text,dim1 text,level1 text,dim2 text,level2 text,
    total_n numeric,total_due numeric,matched_n numeric,base_n numeric,common_coverage numeric,
    matched_due numeric,base_due numeric,financial_coverage numeric,
    target_submit_rate numeric,base_submit_rate numeric,submit_delta numeric,
    target_profit_rate numeric,base_profit_rate numeric,profit_delta numeric,
    target_overdue_rate numeric,base_overdue_rate numeric,overdue_delta numeric,evidence text,action text
);
CREATE FUNCTION pg_temp.compare_cells(d1 text,d2 text) RETURNS void LANGUAGE sql AS $$
INSERT INTO pg_strategy_compare
WITH s AS (
    SELECT family,batch,strat,features->>d1 l1,CASE WHEN coalesce(d2,'')='' THEN '' ELSE features->>d2 END l2,
       sum(recall_n) recall_n,sum(submit_n) submit_n,sum(due_orders) due_orders,
       sum(due_principal) principal,sum(due_repaid) repaid,sum(overdue_n) overdue_n
    FROM pg_event CROSS JOIN pg_parameters WHERE recall_date+3<=business_snapshot
    GROUP BY family,batch,strat,l1,l2
),m AS (
    SELECT t.*,b.recall_n bn,b.submit_n bs,b.due_orders bd,b.principal bp,b.repaid br,b.overdue_n bo,
      coalesce(t.recall_n>=10 AND b.recall_n>=10,false) conv,
      coalesce(t.recall_n>=10 AND b.recall_n>=10 AND t.due_orders>=5 AND b.due_orders>=5
        AND t.principal>0 AND b.principal>0,false) fin
    FROM s t LEFT JOIN (SELECT * FROM s WHERE strat='base') b USING(family,batch,l1,l2)
    WHERE t.strat<>'base'
),g AS (
    SELECT CASE WHEN grouping(family)=1 THEN '全部' ELSE family END family,strat,l1,l2,
       sum(recall_n) total_n,sum(due_orders) total_due,
       sum(CASE WHEN conv THEN recall_n ELSE 0 END) matched_n,sum(CASE WHEN conv THEN bn ELSE 0 END) base_n,
       sum(CASE WHEN fin THEN due_orders ELSE 0 END) matched_due,sum(CASE WHEN fin THEN bd ELSE 0 END) base_due,
       sum(CASE WHEN fin THEN principal ELSE 0 END) mp,
       sum(CASE WHEN conv THEN submit_n ELSE 0 END) ts,
       sum(CASE WHEN conv THEN pg_temp.rate(bs,bn)*recall_n ELSE 0 END) bs,
       sum(CASE WHEN fin THEN repaid-principal ELSE 0 END) tp,
       sum(CASE WHEN fin THEN pg_temp.rate(br-bp,bp)*principal ELSE 0 END) bp,
       sum(CASE WHEN fin THEN overdue_n ELSE 0 END) tovr,
       sum(CASE WHEN fin THEN pg_temp.rate(bo,bd)*due_orders ELSE 0 END) bovr
    FROM m GROUP BY strat,l1,l2,GROUPING SETS ((family),())
),r AS (
    SELECT g.*,pg_temp.rate(matched_n,total_n) cc,pg_temp.rate(matched_due,total_due) fc,
      pg_temp.rate(ts,matched_n) t_submit,pg_temp.rate(bs,matched_n) b_submit,
      pg_temp.rate(tp,mp) t_profit,pg_temp.rate(bp,mp) b_profit,
      pg_temp.rate(tovr,matched_due) t_overdue,pg_temp.rate(bovr,matched_due) b_overdue
    FROM g
),e AS (
    SELECT r.*,matched_n>=100 AND base_n>=100 AND cc>=.5 AND matched_due>=25 AND base_due>=25 AND fc>=.5 supported
    FROM r
)
SELECT family,strat,d1,l1,coalesce(d2,''),l2,total_n,total_due,matched_n,base_n,cc,matched_due,base_due,fc,
       t_submit,b_submit,t_submit-b_submit,t_profit,b_profit,t_profit-b_profit,t_overdue,b_overdue,t_overdue-b_overdue,
       CASE WHEN supported THEN '共同支持且财务样本较充足' WHEN matched_n>0 THEN '共同支持/财务样本有限' ELSE '无共同支持' END,
       CASE WHEN supported AND t_profit-b_profit<=-.05 AND t_overdue-b_overdue>=.05 THEN '复测减力度/收紧风险'
            WHEN supported AND t_profit-b_profit>=.05 AND t_overdue-b_overdue<=-.05 AND t_submit>b_submit THEN '保持并复测增加' ELSE '仅探索' END
FROM e;
$$;
DO $$ DECLARE c record;
BEGIN FOR c IN SELECT * FROM pg_combo WHERE panel='strategy_compare' LOOP
    PERFORM pg_temp.compare_cells(c.dim1,c.dim2);
END LOOP; END $$;

-- 6. 实验分组：原 analysis.py 使用真实名单中的 experiment ID 和 arm，匿名化后供复算。
-- 未确认随机性时仅作组间观察差；400次用户聚类 bootstrap 的95%区间由 Python 原实现复现。
CREATE TEMP VIEW pg_experiment AS
SELECT m.family,m.batch,m.test_id,m.arm,'合计' strat,
    string_agg(DISTINCT nullif(m.test_label,''),' / ' ORDER BY nullif(m.test_label,'')) test_label,
    sum(e.recall_n) recall_n,sum(e.submit_n) submit_n,sum(e.apply_orders) apply_orders,
    sum(e.funded_orders) funded_orders,sum(e.due_orders) due_orders,sum(e.due_principal) due_principal,
    sum(e.due_repaid) due_repaid,sum(e.overdue_n) overdue_n,sum(e.overdue_principal) overdue_principal,
    sum(e.overdue_repaid) overdue_repaid,sum(e.zero_n) zero_n,sum(e.zero_principal) zero_principal,
    pg_temp.rate(sum(e.submit_n),sum(e.recall_n)) submit_rate,
    pg_temp.rate(sum(e.due_repaid-e.due_principal),sum(e.due_principal)) profit_rate,
    pg_temp.rate(sum(e.overdue_n),sum(e.due_orders)) overdue_rate,
    bool_and(m.period<>'最新观察期') full_d3
FROM pg_experiment_members m JOIN pg_event e USING(eid)
GROUP BY m.family,m.batch,m.test_id,m.arm;

CREATE TEMP VIEW pg_experiment_comparison AS
WITH s AS (
 SELECT e.*,count(*) FILTER (WHERE arm LIKE '对照%') OVER (PARTITION BY family,batch,test_id) control_n,
  first_value(arm) OVER(PARTITION BY family,batch,test_id ORDER BY
      CASE WHEN arm LIKE '对照%' THEN 0 ELSE 1 END,arm) control,
  first_value(arm) OVER(PARTITION BY family,batch,test_id ORDER BY arm) first_arm
 FROM pg_experiment e
),t AS (
 SELECT *,CASE WHEN control_n=1 THEN control ELSE first_arm END reference_arm FROM s
)
SELECT t.family,t.batch,t.test_id,t.reference_arm,t.arm compare_arm,
 b.recall_n reference_n,t.recall_n compare_n,b.due_orders reference_due,t.due_orders compare_due,
 b.submit_rate reference_rate,t.submit_rate compare_rate,t.submit_rate-b.submit_rate rate_delta,
 b.profit_rate reference_profit,t.profit_rate compare_profit,t.profit_rate-b.profit_rate profit_delta,
 b.overdue_rate reference_overdue,t.overdue_rate compare_overdue,t.overdue_rate-b.overdue_rate overdue_delta,
 t.control_n=1 control_label_confirmed,t.full_d3 AND b.full_d3 full_d3,
 least(t.recall_n,b.recall_n)>=50 AND t.full_d3 AND b.full_d3 conversion_ci_eligible,
 least(t.due_orders,b.due_orders)>=10 AND least(t.recall_n,b.recall_n)>=50
   AND t.full_d3 AND b.full_d3 financial_ci_eligible
FROM t JOIN t b ON (t.family,t.batch,t.test_id,t.reference_arm)=(b.family,b.batch,b.test_id,b.arm)
WHERE t.arm<>t.reference_arm;

-- 7. 训练期候选资格和打分。各段及同策略其余人群≥100召回/25到期，
-- 盈利和逾期差需各≥5pp、方向相反。仅训练期扫描。
CREATE TEMP VIEW pg_train_candidates AS
WITH g AS (
 SELECT a.*,
       b.recall_n-a.recall_n rest_recall_n,b.due_orders-a.due_orders rest_due_orders,
       a.profit_rate-pg_temp.rate((b.due_repaid-a.due_repaid)-(b.due_principal-a.due_principal),b.due_principal-a.due_principal) profit_delta,
       a.overdue_rate-pg_temp.rate(b.overdue_n-a.overdue_n,b.due_orders-a.due_orders) overdue_delta
 FROM pg_metric_summary a JOIN pg_metric_summary b USING(family,strat)
 WHERE a.section='train_screen' AND b.section='train_screen' AND b.dim1=''
   AND a.dim1<>'' AND a.family<>'全部' AND a.strat<>'合计'
   AND least(a.recall_n,b.recall_n-a.recall_n)>=100
   AND least(a.due_orders,b.due_orders-a.due_orders)>=25
   AND a.level1 NOT IN ('缺失','无法判定','未完整覆盖','其他')
   AND a.level2 NOT IN ('缺失','无法判定','未完整覆盖','其他')
)
SELECT g.*,CASE WHEN profit_delta<=-.05 AND overdue_delta>=.05 THEN '风险抬升' ELSE '价值优良' END direction,
 (abs(profit_delta)+abs(overdue_delta))*least(2,sqrt(due_orders/25))*
  CASE WHEN dim2='' THEN 1 ELSE .9 END selection_score
FROM g WHERE (profit_delta<=-.05 AND overdue_delta>=.05) OR (profit_delta>=.05 AND overdue_delta<=-.05);

-- 候选成员集合精确去重、同客群同策略同向最多2条、规则号及种子，由 canonical Python 产生
-- pg_selected_rules。SQL 独立使用同条件复算训练、留出及较早留出敏感性各组点估计。
CREATE TEMP VIEW pg_validation_point_estimates AS
WITH source AS (
 SELECT r.rule_id,r.family,r.strat,r.direction,r.dim1,r.level1,r.dim2,r.level2,e.recall_date,
   e.period,e.features->>r.dim1=r.level1 AND
   (coalesce(r.dim2,'')='' OR e.features->>r.dim2=r.level2) segment,
   e.recall_n,e.submit_n,e.due_orders,e.due_principal,e.due_repaid,e.overdue_n,
   e.zero_principal,e.zero_n,e.funded_orders
 FROM pg_selected_rules r JOIN pg_event e USING(family,strat)
 WHERE e.period<>'最新观察期'
),phases AS (
 SELECT s.*,p.phase
 FROM source s CROSS JOIN (VALUES ('train'),('validation'),('older_holdout')) p(phase)
 WHERE (p.phase='train' AND s.period='发现期') OR (p.phase='validation' AND s.period='留出验证期')
       OR (p.phase='older_holdout' AND s.period='留出验证期' AND s.recall_date<=date '2026-11-30')
),g AS (
 SELECT rule_id,family,strat,direction,phase,segment,
   sum(recall_n) n,sum(submit_n) submit_n,sum(due_orders) due_orders,sum(due_principal) due_principal,
   sum(due_repaid) due_repaid,sum(overdue_n) overdue_n,sum(zero_principal) zero_principal,
   sum(zero_n) zero_n,sum(funded_orders) funded_orders
 FROM phases GROUP BY rule_id,family,strat,direction,phase,segment
),r AS (
 SELECT g.*,pg_temp.rate(submit_n,n) submit_rate,
    pg_temp.rate(due_repaid-due_principal,due_principal) profit_rate,
    pg_temp.rate(overdue_n,due_orders) overdue_rate,pg_temp.rate(zero_n,due_orders) zero_rate,
    pg_temp.rate(zero_principal,due_principal) zero_principal_rate,pg_temp.rate(due_orders,funded_orders) maturity_rate
 FROM g
)
SELECT a.rule_id,a.family,a.strat,a.direction,a.phase,a.n segment_n,b.n rest_n,
       a.submit_n segment_submit_n,b.submit_n rest_submit_n,a.due_orders segment_due,b.due_orders rest_due,
       a.due_principal segment_principal,b.due_principal rest_principal,
       a.submit_rate segment_submit_rate,b.submit_rate rest_submit_rate,a.submit_rate-b.submit_rate submit_delta,
       a.profit_rate segment_profit_rate,b.profit_rate rest_profit_rate,a.profit_rate-b.profit_rate profit_delta,
       a.overdue_rate segment_overdue_rate,b.overdue_rate rest_overdue_rate,a.overdue_rate-b.overdue_rate overdue_delta,
       a.zero_principal_rate segment_zero_principal_rate,b.zero_principal_rate rest_zero_principal_rate,
       a.zero_principal_rate-b.zero_principal_rate zero_principal_delta,
       least(a.n,b.n)>=50 AND least(a.due_orders,b.due_orders)>=10 holdout_eligible,
       CASE WHEN a.direction='风险抬升' THEN a.profit_rate<b.profit_rate AND a.overdue_rate>b.overdue_rate
            ELSE a.profit_rate>b.profit_rate AND a.overdue_rate<b.overdue_rate END direction_replicated
FROM r a JOIN r b USING(rule_id,family,strat,direction,phase) WHERE a.segment AND NOT b.segment;

-- 8. 单维重点观察与数据质量核心复核。
CREATE TEMP VIEW pg_dimension_highlights AS
WITH s AS (
 SELECT a.*,count(*) OVER(PARTITION BY scope,family,dim1) levels,
 row_number() OVER(PARTITION BY scope,family,dim1 ORDER BY profit_rate,level1) low_rank,
 row_number() OVER(PARTITION BY scope,family,dim1 ORDER BY profit_rate DESC,level1 DESC) high_rank
 FROM pg_metric_summary a WHERE section IN ('recall_single','submit_single')
 AND strat='合计' AND due_orders>=50 AND level1 NOT IN ('缺失','无法判定','未完整覆盖','其他')
)
SELECT a.scope,a.family,a.dim1 dimension,a.levels,a.level1 low_level1,b.level1 high_level1,
  a.recall_n low_recall_n,b.recall_n high_recall_n,a.due_orders low_due_orders,b.due_orders high_due_orders,
  a.submit_rate low_submit_rate,b.submit_rate high_submit_rate,
  a.profit_rate low_profit_rate,b.profit_rate high_profit_rate,b.profit_rate-a.profit_rate profit_gap,
  a.overdue_rate low_overdue_rate,b.overdue_rate high_overdue_rate,b.overdue_rate-a.overdue_rate overdue_gap
FROM s a JOIN s b USING(scope,family,dim1) WHERE a.low_rank=1 AND b.high_rank=1 AND a.levels>=2;

-- 全期单/双/三维重点组合；同实际客群同策略其余人群为参考，双方均≥200人次且≥50到期。
-- 使用原维度标签字典解释 dim/level；以下在 SQL 中也检查子集是否实际缩窄人群。
CREATE TEMP VIEW pg_cross_findings AS
WITH g AS (
 SELECT a.*, b.recall_n-a.recall_n rest_recall_n,b.submit_n-a.submit_n rest_submit_n,
  b.due_orders-a.due_orders rest_due_orders,
  pg_temp.rate(b.submit_n-a.submit_n,b.recall_n-a.recall_n) rest_submit_rate,
  pg_temp.rate((b.due_repaid-a.due_repaid)-(b.due_principal-a.due_principal),b.due_principal-a.due_principal) rest_profit_rate,
  pg_temp.rate(b.overdue_n-a.overdue_n,b.due_orders-a.due_orders) rest_overdue_rate
 FROM pg_metric_summary a JOIN pg_metric_summary b USING(family,strat)
 WHERE b.section='overview' AND a.section IN ('recall_single','recall_pair','recall_three')
   AND a.family<>'全部' AND a.strat<>'合计'
   AND least(a.recall_n,b.recall_n-a.recall_n)>=200 AND least(a.due_orders,b.due_orders-a.due_orders)>=50
   AND a.level1 NOT IN ('缺失','无法判定','未完整覆盖','其他')
   AND a.level2 NOT IN ('缺失','无法判定','未完整覆盖','其他')
   AND a.level3 NOT IN ('缺失','无法判定','未完整覆盖','其他')
),delta AS (
 SELECT g.*,profit_rate-rest_profit_rate profit_delta,overdue_rate-rest_overdue_rate overdue_delta,
       submit_rate-rest_submit_rate submit_delta
 FROM g
 WHERE NOT EXISTS (
    SELECT 1 FROM pg_metric_summary m
    WHERE m.family=g.family AND m.strat=g.strat AND m.recall_n=g.recall_n
      AND ((g.section='recall_pair' AND m.section='recall_single')
        OR (g.section='recall_three' AND m.section='recall_pair'))
      AND (m.dim1,m.level1) IN ((g.dim1,g.level1),(g.dim2,g.level2),(g.dim3,g.level3))
      AND (m.dim2='' OR (m.dim2,m.level2) IN ((g.dim1,g.level1),(g.dim2,g.level2),(g.dim3,g.level3)))
 )
),r AS (
 SELECT delta.*,CASE section WHEN 'recall_single' THEN '单维' WHEN 'recall_pair' THEN '双维' ELSE '三维' END tier,
 CASE WHEN profit_delta>=.05 AND overdue_delta<=-.05 THEN '低风险高盈利' ELSE '高风险低盈利' END direction,
 least(abs(profit_delta),abs(overdue_delta))*sqrt(least(due_orders,rest_due_orders)) support_score
 FROM delta WHERE (profit_delta>=.05 AND overdue_delta<=-.05) OR (profit_delta<=-.05 AND overdue_delta>=.05)
),ranked AS (
 SELECT r.*,row_number() OVER(PARTITION BY tier,family,strat,direction ORDER BY support_score DESC,dim1,level1,dim2,level2,dim3,level3) rank
 FROM r
)
SELECT * FROM ranked WHERE rank=1;

CREATE TEMP VIEW pg_quality AS
SELECT '召回人次' item,count(*)::numeric value FROM pg_event
UNION ALL SELECT '三日提单人次',sum(submit_n) FROM pg_event
UNION ALL SELECT '全局去重提单订单',sum(apply_orders) FROM pg_order
UNION ALL SELECT '成功放款订单',sum(funded_orders) FROM pg_order
UNION ALL SELECT '到期订单',sum(due_orders) FROM pg_order
UNION ALL SELECT '到期本金',sum(due_principal) FROM pg_order
UNION ALL SELECT '到期累计回款',sum(due_repaid) FROM pg_order
UNION ALL SELECT '逾期单量',sum(overdue_n) FROM pg_order
UNION ALL SELECT '0回款到期单量',sum(zero_n) FROM pg_order
UNION ALL SELECT '最新业务日到期单量',sum(due_orders)
  FROM pg_order CROSS JOIN pg_parameters WHERE due_date=maturity_last_day
UNION ALL SELECT 'D3完整召回人次',count(*) FROM pg_event CROSS JOIN pg_parameters WHERE recall_date+3<=business_snapshot
UNION ALL SELECT '固定24小时landmark',count(*) FROM pg_event CROSS JOIN pg_parameters
 WHERE recall_date+3<=business_snapshot AND landmark_eligible=1;

COMMIT;
-- 在交互式 psql 会话中使用 \i postgresql_reproduction.sql 后查询临时视图。
-- 底数全部为内部完整数据，公开下载以经过隐私抑制的聚合 ZIP 为准。
SELECT * FROM pg_quality;
SELECT family,strat,recall_n,submit_n,submit_rate,due_orders,profit_rate,overdue_rate
FROM pg_metric_summary WHERE section='overview' ORDER BY family,strat;
SELECT section,count(*) AS aggregate_cells FROM pg_cells GROUP BY section ORDER BY section;
