window.RECALL_SQL_GUIDE = {
  verification: {
    title: "冻结结果已逐表复现",
    tables: "30 / 30",
    rows: "447,785",
    detail: "用原始冻结本地输入重新运行公开统计源码，全部30张聚合CSV数值、列和行数一致，700个交叉分片与3个大表共703个数据JSON逐字节一致，30个section清单逐项一致。另以全量176,402召回人次、5,644订单在PostgreSQL引擎校验2,369个代表性汇总格，数值一致；抽样执行各类SQL视图通过。"
  },
  steps: [
    {title: "01 · 同一业务快照与数据源", body: "全量取数SQL位于源码ZIP的code/。数据库通过原授权只读连接、单个REPEATABLE READ快照提取实际名单、订单及日志；原冻结明细保留本地，重新连接会产生新的数据日期及回款结果。"},
    {title: "02 · 精确统计复现", body: "在源码根目录准备原冻结 events、orders、behavior_events、behavior_orders 四张Parquet、抽取与行为审计JSON及 snapshot/cutoff.json。运行 python code/analysis.py --root .，随后运行 code/verify_frozen.py --root . --reference aggregate_tables.zip。"},
    {title: "03 · PostgreSQL独立重算", body: "运行 python code/analysis.py --root . --prepare-pgsql 生成私有本地事实CSV；在本地分析库psql会话执行 \\i postgresql_reproduction.sql。查询临时视图，核对全部指标底数。"},
    {title: "04 · 静态报告重建", body: "运行 python package_public.py --root . --output public_report，生成完整聚合JSON、维度组合分片、源码与聚合ZIP以及网页资源。因数据库快照冻结，原报告数值以原始本地输入为准。"}
  ],
  coverage: [
    {title: "经营结果与分期", body: "pg_metric_summary: overview / batch / period / risk_sensitivity；按召回事件与到期订单的真实底数计算转化、盈利、逾期、回款、零回款、成熟度及Wilson区间。"},
    {title: "特征、行为及交叉层级", body: "pg_metric_summary: recall_* / submit_* / change_recall_* / change_submit_*；按原25个特征维度和全部实际组合生成单双三维；订单特征去重统计提单人次。"},
    {title: "前后行为与固定D0", body: "pg_behavior / landmark / pg_behavior_standardized：区分实际后窗时长、自然日活跃比例、D1–D2后续提单以及同批同特征下的标准化差异。"},
    {title: "共同支持及真实实验", body: "pg_strategy_compare / pg_experiment / pg_experiment_comparison；使用目标策略权重进行base对照，计算实验真实组别指标和点估计。"},
    {title: "探索与时间留出", body: "pg_train_candidates / pg_validation_point_estimates；训练筛选、留出与较早成熟留出点估计由SQL复算。原Python保留成员集合精确去重、400次用户聚类bootstrap、规则排序和建议生成，确保发布区间精确复现。"},
    {title: "亮点与数据质量", body: "pg_dimension_highlights / pg_cross_findings / pg_quality；实际取数SQL另保留历史放款、二次流失、数据源覆盖的全部查询。公开脱敏及报告文字仍采用完整原统计程序。"}
  ],
  downloads:[
    {title:"PostgreSQL主入口",path:"postgresql_reproduction.sql",body:"单文件下载，包含会话临时表、各章节SQL、置信区间与质量核验。输入来自本地冻结事实。"},
    {title:"完整统计及取数源码",path:"source_code.zip",body:"名单、订单、日志、历史放款、二次流失、统计、验证、重新打包与依赖配置。"},
    {title:"公开冻结聚合表",path:"aggregate_tables.zip",body:"全部可展示的聚合数据、明细CSV及交叉JSON分片。"},
    {title:"完整复现说明",path:"README.md",body:"输入字段、执行顺序、指标与计算边界、SQL视图映射、逐表校验。"}
  ]
};
