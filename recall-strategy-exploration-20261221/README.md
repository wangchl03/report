# 0910—1219 召回策略探索、行为机制及验证分析

本报告发布的是已冻结的聚合统计结果。原始用户ID、订单编号、行为日志、数据库凭据、传输密钥、逐人数据等保留在授权本地环境。

本地完整统计代码和可复现方式：

1. 准备 Python 3.11+、pandas、NumPy、pyarrow、psycopg2 与 PGPy。配置 `RECALL_CONNECTION_HELPER_DIR` 指向可调用 `connection_kwargs()` 的已授权 `common_run.py` 目录；不将连接认证写入任何文件。使用原授权只读数仓账号。公开源码以 `__EXCLUDED_TEST_UID__` 代替内部测试账户编号，请设置 `RECALL_EXCLUDED_TEST_UID` 为项目既有测试账号编号，快照服务会替换该参数。
2. 在项目根目录创建 `data`、`report`、`snapshot/query_queue`，启动 `python snapshot/snapshot_worker.py`。
3. 执行 `BASE_ROSTER_PACKETS=1 python code/base_fast_resume.py` 读取同一快照中的实际名单、三日首提与全局去重订单。执行 `python code/base_enrich.py` 补充历史成功放款及二次流失特征。`base_normalize_transport.py` 用于核验和修复早期快照的文本传输编码，当前解码程序已包含该修复。
4. 执行 `python code/behavior_extract.py` 提取召回前后及提单前行为窗口、数据覆盖与24小时地标。所有取数与前述步骤使用同一个只读快照；若同一快照结束，重新提取的数据必须记新日期。
5. 执行 `python code/analysis.py --root .` 生成完整聚合结果、测试验证和小样本支持标记。聚合公开版隐藏少数金融样本的细分金额，完整本地聚合在 data/aggregate_full。

下载公开聚合表可复核全部可展示单维、双维、业务三维、行为变化、A/B、留出验证及样本覆盖。重新访问当前数仓会随实际回款与名单修订产生新快照，冻结结果以报告时间为准。

