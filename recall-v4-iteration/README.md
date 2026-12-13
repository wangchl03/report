# V4 迭代分析复算说明

## 用已核验数据生成报告

在源码包根目录执行以下命令。生成网页使用 Python 3 标准库。

```sh
python3 prepare_data.py --evidence-dir evidence --output data.json
python3 build_report.py --data data.json --appendix appendix_sources --output index.html
```

`evidence/` 保存报告所用的汇总数据和原 V4 模型特征重要性依据。`template.html` 和 `report.css` 用于生成网页。

## 用数仓复算汇总

安装 `psycopg2`，为已授权的只读账号设置 `DB_HOST`、`DB_PORT`、`DB_NAME`、`DB_USER`、`DB_PASSWORD`。通过 `RECALL_EXCLUDED_USER_ID` 提供原 7 日首提报告沿用的名单剔除项。

```sh
python3 appendix_sources/run_sql.py --analysis all --output-dir recalculated
python3 appendix_sources/run_validation.py
python3 appendix_sources/summarize_validation.py
```

`run_sql.py` 组合公共名单 SQL、对应批次或财务 SQL，并导出分组结果。统计范围截至 1205 批次，观察截点为 Belize 时间 2026-12-13 06:50:46.081213，窗口外回归的财务截点为同日 07:20:43.006688。订单到期日期取前一业务日及以前。复算使用数仓现存数据，原统计快照以 `evidence/` 的汇总为准。

`run_validation.py` 统计各历史用户批次 D0–D6 内是否提单。`summarize_validation.py` 按借款次数和流失天数聚合，另在共同批次与同一借款次数的样本中做描述性对照。`executed_validation.sql` 固定观察截点，支持通过 `psql` 提供名单剔除参数后执行。
