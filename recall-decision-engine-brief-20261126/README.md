# 召回决策引擎核心数据与流程

取数快照为北京时间 2026-12-24 11:43:04.032794，对应 Belize 时间 2026-12-23 21:43:04.032794。订单源最新可见提单时间为北京时间 2026-12-23 15:31:24。到期订单统计至 Belize 自然日 2026-12-22。

统计范围为截至 2026-12-19 的 31 张新增和活跃召回名单，包含 1212 和 1219 的新增及活跃名单。不同时点名单内的同一用户可命中多个窗口。新增 0818 窗口覆盖召回当天及后续 6 个 Belize 自然日，其余批次覆盖召回当天及后续 2 个自然日。各批次窗口取首次实际提单，同一用户跨批命中时保留其最早一笔。所纳入批次均已达到完整观察窗口。

首提客群的累计放款从所选首笔实际提单起算，计入该笔及此后成功放款的订单。全部回归用户的基准从每位用户最早历史召回后的首笔实际提单起算。

- `index.html` 为深色网页版报告，统计口径和完整代码默认折叠。
- `data.json` 为本次只读快照的聚合结果。
- `source_code.zip` 包含参数 SQL、实际执行 SQL、取数核验程序及网页构建程序。

用授权的只读连接配置 `DB_HOST`、`DB_PORT`、`DB_NAME`、`DB_USER`、`DB_PASSWORD`，并将原口径的历史排除用户编号设为环境变量 `RECALL_EXCLUDED_USER_ID`。运行 `python refresh_statistics.py`，再运行 `python build_report.py`。直接运行固定时点 SQL 时，可用 `psql -v legacy_excluded_user_id="$RECALL_EXCLUDED_USER_ID" -f executed_statistics.sql`。复算现有网页时，把发布的 `data.json` 保存为 `statistics_result.json`，直接运行网页构建程序。
