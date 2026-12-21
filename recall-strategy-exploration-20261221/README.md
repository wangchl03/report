# 0910—1219 召回策略探索、行为机制及验证分析

## 复现范围

报告数据冻结于北京时间 **2026-12-21 15:24:33.515202**（业务时间 2026-12-21 01:24:33.515202，America/Belize）。新增与活跃共27个实际召回批次，按实际名单、订单归属和统一到期定义统计。

已利用原始冻结本地输入重新运行公开的统计源码，并逐表与报告公布的聚合表核验。**30/30 张 CSV，共 447,785 行一致**（数值浮点比较 rtol=1e-9，atol=1e-8）。包括单、双、三维交叉、实验真实分组、行为变化、策略标准化、时间留出验证、建议及覆盖审计。

本目录的 `source_code.zip` 包含完整取数与统计源码，`postgresql_reproduction.sql` 为新增 PostgreSQL 复算入口，`aggregate_tables.zip` 是发布的冻结聚合结果。授权本地环境中的四张明细 Parquet、审计 JSON 与快照信息是重新计算历史快照的必要输入，公开下载包不包含这些逐行数据或连接认证。

## 路线 A · 精确复现冻结结果（推荐）

解压 `source_code.zip`，准备 Python 3.11+。已核验的运行环境为 Python 3.12、pandas 3.0.0、NumPy 1.26.4、pyarrow 21.0.0；依赖见 `requirements.txt`。项目根目录中需有以下授权本地输入：

| 文件 | 粒度与用途 |
| --- | --- |
| data/events.parquet | family、batch、uid 唯一的名单召回事件；首提状态、召回日前历史放款、风险及二次流失 |
| data/orders.parquet | serial_id 全局去重的实际三日提单订单；放款、到期、风险、回款和提单前历史 |
| data/behavior_events.parquet | 每召回事件的前3/7日、召回后至首提或观察截止、固定D0 24h窗口特征 |
| data/behavior_orders.parquet | 每实际订单的提单前3/7日及召回至本笔提单前行为 |
| data/base_audit.json | 实际名单、订单底数、直接标签盲核验、数据源最新时点与到期日风险敏感性 |
| data/behavior_audit.json | 全源行为覆盖、窗口可观察性及质量审计 |
| snapshot/cutoff.json | 原冻结业务时间、北京时间、时区及快照信息 |

在根目录执行：

```bash
python -m pip install -r requirements.txt
python code/analysis.py --root .
python code/verify_frozen.py --root . --reference /path/to/aggregate_tables.zip
```

`report/*.csv` 对每个章节生成公开聚合表，数值比例按0—1储存；`report/analysis.json` 及大型交叉分组 JSON 是展示使用的聚合数据。`data/aggregate_full/*.csv` 保存内部完整底数，公开前必须经过 `analysis.py` 的 `public_frame()` 脱敏处理。

## 路线 B · PostgreSQL 逐章节复算

新增的 SQL 使用真实统计程序完成的同一套身份去重、订单分配、训练期分箱和行为覆盖特征；无需改动业务数仓，使用授权本地 PostgreSQL 14+ 分析库。

```bash
python code/analysis.py --root . --prepare-pgsql
psql -X -v ON_ERROR_STOP=1 -d local_analysis
```

在 psql 会话中执行：

```sql
\i postgresql_reproduction.sql
SELECT * FROM pg_quality;
SELECT * FROM pg_metric_summary WHERE section='overview';
SELECT * FROM pg_metric_summary WHERE section='recall_pair'
  AND dim1='funded_before' AND dim2='risk_level';
SELECT * FROM pg_behavior;
SELECT * FROM pg_behavior_standardized;
SELECT * FROM pg_strategy_compare;
SELECT * FROM pg_experiment_comparison;
SELECT * FROM pg_train_candidates;
SELECT * FROM pg_validation_point_estimates;
```

SQL 文件读取 `pgsql_input/*.csv` 项目相对路径，以会话临时表执行；保持 psql 会话才能继续查询视图。该目录由 `code/pgsql_prepare.py` 生成，只包含内部分析事件键、标准化特征、行为及底数，仍是私有逐行业务数据。导入文件保存在本地，禁止发布。

### SQL 与精确统计程序对应关系

| 报告章节 | PostgreSQL 查询 | 精确统计来源 |
| --- | --- | --- |
| 经营总览、批次、分期及成熟度敏感性 | pg_metric_summary 的 overview、batch、period、risk_sensitivity | SQL+analysis.py，统一指标底数、到期风险分母、Wilson置信区间 |
| 召回/提单特征单、双、三维 | pg_metric_summary 的 recall_*、submit_* | PGSQL全量组合，订单特征单独计去重提单事件 |
| 召回后行为变化分层 | pg_metric_summary 的 change_recall_*、change_submit_* | PGSQL全量组合；分箱/覆盖由去重事实程序给出 |
| 行为前后变化 & 固定D0 24小时地标 | pg_behavior、pg_metric_summary 的 landmark | 日均/自然日活跃比例、D1-D2提单率及财务底数 |
| 同特征标准化 | pg_strategy_compare、pg_behavior_standardized | 各策略与base按共同支持分层的点估计 |
| 真实实验组 | pg_experiment、pg_experiment_comparison | SQL组别底数及组间差；原 Python 计算、抑制 bootstrap 区间 |
| 时间留出及复测候选 | pg_train_candidates、pg_validation_point_estimates | SQL训练筛选及点估计；成员指纹去重、既定候选规则编号、400次用户聚类bootstrap、置信区间与建议由原Python精确执行 |
| 单维亮点、交叉重点 | pg_dimension_highlights、pg_cross_findings | SQL支持筛选与点估计；并列格取舍、解释文字由原Python |
| 数据完整性与质量 | pg_quality；code/base_*_coverage.sql、code/behavior_coverage.sql | 抽取端独立审计及原Python整合 |

SQL 为内部复算口径，候选排序、bootstrap、隐私抑制和文字生成保留于完整且已经通过逐表复现的 Python 源码。在 PostgreSQL 引擎（PGlite）内已用2,000个冻结召回事件抽样执行所有章节视图；另用全量176,402召回事件和5,644提单订单检验经营总览、批次、分期、风险敏感性、代表单双维、策略共同支持与真实实验点估计，共2,369个聚合格与原内部统计数值一致。其余全部维度与复杂区间以精确Python重跑的30张表覆盖。

## 静态页面发布与分片

统计程序运行完成后，在解压的源码项目根目录执行：

```bash
python package_public.py --root . --output public_report
python -m http.server 8765 --directory public_report
```

浏览器访问本地页面后可以查询全部可公开的聚合分组。打包程序从 `report/analysis.json` 及对应的大表 JSON 读取冻结结果，按照报告原来的 4 MiB 阈值把大交叉表按维度组合分片，重新生成 `analysis.data.js`、同目录 JSON、统计源码 ZIP、公开聚合 ZIP 及新版静态页面资源。本次已实测重新打包，700个交叉分片与3个独立大表JSON（共703个）和原发布文件逐字节一致，30个数据章节清单一致。只发布 `public_report/` 中生成的文件，私有输入、临时队列、认证和内部聚合保留本地。也可直接将现有公开聚合 ZIP 与对应HTML/JS/CSS部署到静态站点。

## 路线 C · 在授权数仓重新取数（新的查询快照）

仅在需要刷新数据时使用。查询采用源库单个只读 REPEATABLE READ 快照。通过已授权连接帮助程序取得认证，不存储密码。在终端 A 设置环境变量并运行：

```bash
export RECALL_CONNECTION_HELPER_DIR=/path/to/authorized/helper
export RECALL_EXCLUDED_TEST_UID=...  # 既有项目测试账号，仅在本地设置
mkdir -p data report snapshot/query_queue
python snapshot/snapshot_worker.py
```

等快照就绪后，在同项目根目录的终端 B（同一环境中）执行：

```bash
BASE_ROSTER_PACKETS=1 python code/base_fast_resume.py
BASE_ENRICH_BUCKETS=16 BASE_SECONDARY_BUCKETS=16 python code/base_enrich.py
python code/base_secondary_holdout_qa.py
python code/run_source_coverage.py
python code/base_add_watermark.py
python code/behavior_extract.py
python code/behavior_validate.py
python code/analysis.py --root . --prepare-pgsql
touch snapshot/stop_snapshot_worker
```

每步均须成功并使用同一个快照；新快照前用新的工作目录防止复用旧数据包或旧停止标记。源 SQL 文件 `base_prefix.sql`、`base_members_*`、`base_first_applications.sql`、`base_orders_compressed.sql`、`base_prior_counts_*`、`base_secondary_*` 记录了真实数据库取数、D0-D2窗口、订单归属、历史放款和二次流失判定；`behavior_daily_prefix_template.sql` 配合参数扩展记录逐日行为查询。原历史验证固定日期和报告文字需按新快照重新确认。重新查询当前数仓会随实际回款及名单修订变化，无法仅凭源码恢复过去不可再访问的数据库状态。

## 指标和统计约束

- 召回事件以客群、批次、用户为唯一键，跨批次重复用户按人次计。全局订单去重且归属最近有效召回事件。
- D0—D2三日提单率=首提召回人次/召回人次；订单特征组仅统计组内去重提单人次，无全名单转化分母。
- 到期盈利率=(到期累计回款−到期本金)/到期本金；逾期率=到期逾期单量/到期单量；逾期回款率=逾期累计回款/逾期本金；回款为0的到期订单及本金分别以到期订单、到期本金为分母。
- 固定24h地标限定D1前尚未提单、完整D0且D3已结束。变化相关性、标准化匹配及留出方向均不能独立证明策略造成的因果效果。
- 细分5人次以下隐藏；1—4笔到期的财务底数及少量逾期、零回款金额按公开隐私规则屏蔽；完整总体基于内部底数。
