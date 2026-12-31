#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
T7+ 召回看板 · 后端
默认刷新配置中的召回批次及累计召回。

  export PGPASSWORD='...'
  python3 appendix_t7_0818_dashboard.py
  python3 appendix_t7_0818_dashboard.py 0902 0910 0917 0930

统计截止：CURRENT_DATE - 1；到期订单：due_date < CURRENT_DATE。
"""
from __future__ import annotations

import html as html_lib
import json
import os
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent

BATCHES = [
    {
        "slug": "0818",
        "table": "wangchuanliang.t7recalllist_0818",
        "recall_date": "2026-08-18",
        "filter_recall_date": True,
        "observation_days": 7,
    },
    {
        "slug": "0902",
        "table": "wangchuanliang.t7recalllist_0902",
        "recall_date": "2026-09-02",
        "filter_recall_date": False,
    },
    {
        "slug": "0910",
        "table": "wangchuanliang.t7recalllist_0910",
        "recall_date": "2026-09-10",
        "filter_recall_date": False,
    },
    {
        "slug": "0917",
        "table": "wangchuanliang.t7recalllist_0917",
        "recall_date": "2026-09-17",
        "filter_recall_date": False,
    },
    {
        "slug": "0930",
        "table": "wangchuanliang.t7recalllist_0930",
        "recall_date": "2026-09-30",
        "filter_recall_date": False,
    },
    {
        "slug": "1010",
        "table": "wangchuanliang.t7recalllist_1010",
        "recall_date": "2026-10-10",
        "filter_recall_date": False,
    },
    {
        "slug": "1016",
        "table": "wangchuanliang.t7recalllist_1016",
        "recall_date": "2026-10-16",
        "filter_recall_date": False,
    },
    {
        "slug": "1023",
        "table": "wangchuanliang.t7recalllist_1023",
        "recall_date": "2026-10-23",
        "filter_recall_date": False,
    },
    {
        "slug": "1030",
        "table": "wangchuanliang.t7recalllist_1030",
        "recall_date": "2026-10-30",
        "filter_recall_date": False,
    },
    {
        "slug": "1106",
        "table": "wangchuanliang.t7recalllist_1106",
        "recall_date": "2026-11-06",
        "filter_recall_date": False,
    },
    {
        "slug": "1116",
        "table": "wangchuanliang.t7recalllist_1116",
        "recall_date": "2026-11-16",
        "filter_recall_date": False,
    },
    {
        "slug": "1123",
        "table": "wangchuanliang.t7recalllist_1123",
        "recall_date": "2026-11-23",
        "filter_recall_date": False,
    },
    {
        "slug": "1130",
        "table": "wangchuanliang.t7recalllist_1130",
        "recall_date": "2026-11-30",
        "filter_recall_date": False,
    },
    {
        "slug": "1205",
        "table": "wangchuanliang.t7recalllist_1205",
        "recall_date": "2026-12-05",
        "filter_recall_date": False,
    },
    {
        "slug": "1212",
        "table": "wangchuanliang.t7recalllist_1212",
        "recall_date": "2026-12-12",
        "filter_recall_date": True,
        "new_recall_only": True,
    },
    {
        "slug": "1219",
        "table": "wangchuanliang.t7recalllist_1219",
        "recall_date": "2026-12-19",
        "filter_recall_date": True,
        "new_recall_only": True,
    },
    {
        "slug": "1226",
        "table": "wangchuanliang.t7recalllist_1226",
        "recall_date": "2026-12-26",
        "filter_recall_date": True,
        "new_recall_only": True,
    },
    {
        "slug": "cumulative",
        "table": "全部有效召回批次名单（跨批次按用户去重）",
        "recall_date": "2026-08-18",
        "filter_recall_date": False,
        "cumulative": True,
    },
]


def cumulative_list_parts():
    return [
        (f"SELECT d.*, '{b['slug']}'::text AS source_batch, "
         f"d.recall_dt + {b.get('observation_days', 3)} AS window_end FROM ({raw_list_cte(b)}) d")
        for b in BATCHES if not b.get("cumulative")
    ]


def list_cte(batch, recall_membership="all_recall_lists") -> str:
    if batch.get("cumulative"):
        return f"""WITH ranked_users AS (
            SELECT user_id,strat,churn_days,recall_dt,
                   ROW_NUMBER() OVER(PARTITION BY user_id ORDER BY recall_dt,source_batch,strat,churn_days) AS rn
            FROM {recall_membership} WHERE recall_dt<=CURRENT_DATE-1
        )
        SELECT user_id,strat,churn_days,recall_dt FROM ranked_users WHERE rn=1"""
    selected = raw_list_cte(batch)
    window_end = (date.fromisoformat(batch["recall_date"])
                  + timedelta(days=batch.get("observation_days", 3))).isoformat()
    later = [b for b in BATCHES if not b.get("cumulative")
             and batch["recall_date"] < b["recall_date"] < window_end]
    if not later:
        return "SELECT s.*, NULL::date AS next_recall_dt FROM (" + selected + ") s"
    # A later valid recall ends this user's current recall episode. Orders keep
    # this attribution after funding/maturity, using their original apply_date.
    future_lists = "\nUNION ALL\n".join(raw_list_cte(b) for b in later)
    return f"""WITH selected_batch AS ({selected}), later_recall_lists AS (
{future_lists}
), next_recalls AS (
    SELECT user_id, MIN(recall_dt) AS next_recall_dt
    FROM later_recall_lists
    GROUP BY user_id
)
SELECT s.*, n.next_recall_dt
FROM selected_batch s
LEFT JOIN next_recalls n ON n.user_id=s.user_id"""


def raw_list_cte(batch) -> str:
    """Original eligible list; also preserves the cumulative population rules."""
    extra = ""
    if batch.get("filter_recall_date"):
        extra = (
            f"\n  AND recall_date = DATE '{batch['recall_date']}'"
            "\n  AND recall_date <> DATE '2026-08-19'"
        )
    return f"""
SELECT DISTINCT churn_user_id::bigint AS user_id,
       COALESCE(strat, 'NA') AS strat,
       churn_days,
       DATE '{batch['recall_date']}' AS recall_dt
FROM {batch['table']}
WHERE churn_user_id IS NOT NULL
  AND churn_user_id <> 5101518{extra}
"""


def with_population(batch) -> str:
    if not batch.get("cumulative"):
        return f"WITH u AS ({list_cte(batch)})"
    membership = "\nUNION ALL\n".join(cumulative_list_parts())
    return f"WITH all_recall_lists AS ({membership}), u AS ({list_cte(batch)})"


def order_scope(batch, recall_membership="all_recall_lists") -> str:
    """Keep the application window attached to the order at funding and maturity."""
    clause = "o.apply_date >= u.recall_dt AND o.apply_date <= CURRENT_DATE - 1"
    if batch.get("cumulative"):
        return clause + f""" AND EXISTS (
            SELECT 1 FROM {recall_membership} r
            WHERE r.user_id = u.user_id AND r.recall_dt <= o.apply_date
              AND o.apply_date < r.window_end
        )"""
    return (clause + f" AND o.apply_date < u.recall_dt + {batch.get('observation_days', 3)}"
            " AND (u.next_recall_dt IS NULL OR o.apply_date < u.next_recall_dt)")


def cohort_note(batch) -> str:
    if batch.get("cumulative"):
        return "0818 用独立名单，观察召回日起 7 个自然日。其余批次观察 3 个自然日。"
    observation = f"提单观察期为召回日起 {batch.get('observation_days', 3)} 个自然日，含召回当天。"
    if batch.get("new_recall_only"):
        return "仅统计本批新增召回名单，实验组与对照组合并汇总。" + observation
    return observation


def md_label(recall_date: str) -> str:
    _y, m, d = recall_date.split("-")
    return f"{int(m)}/{int(d)}"


def _iso(d) -> str:
    return d if isinstance(d, str) else str(d)


def fill_daily_spine(rows, start, end, n_key="n"):
    """补齐召回日至统计日的日历轴，零值日也有点，避免折线标记跳日缺失。"""
    start_d = date.fromisoformat(_iso(start)[:10])
    end_d = date.fromisoformat(_iso(end)[:10])
    by = {_iso(r["d"])[:10]: r for r in rows or []}
    out = []
    last = {}
    cur = start_d
    while cur <= end_d:
        key = cur.isoformat()
        if key in by:
            rec = dict(by[key])
            rec["d"] = key
            last = rec
            out.append(rec)
        else:
            rec = {"d": key, n_key: 0}
            if last:
                if "cum" in last:
                    rec["cum"] = last["cum"]
                if "rate" in last:
                    rec["rate"] = last["rate"]
            out.append(rec)
        cur += timedelta(days=1)
    return out


def complete_dashboard_series(data):
    k = data.get("kpi") or {}
    start = k.get("recall_date")
    end = k.get("as_of")
    n_user = int(k.get("n_user") or 0)
    if not start or not end:
        return
    first = fill_daily_spine(data.get("first_daily") or [], start, end, "n")
    cum = 0
    for r in first:
        r["n"] = int(r.get("n") or 0)
        cum += r["n"]
        r["cum"] = cum
        r["rate"] = round(100.0 * cum / n_user, 2) if n_user else 0
    data["first_daily"] = first
    data["apply_daily"] = fill_daily_spine(data.get("apply_daily") or [], start, end, "n_user")
    for r in data["apply_daily"]:
        r["n_user"] = int(r.get("n_user") or 0)
        r["n_order"] = int(r.get("n_order") or 0)
    remit = fill_daily_spine(data.get("remit_daily") or [], start, end, "n")
    rcum = 0
    for r in remit:
        r["n"] = int(r.get("n") or 0)
        rcum += r["n"]
        r["cum"] = rcum
    data["remit_daily"] = remit
    due = fill_daily_spine(data.get("due_daily") or [], start, end, "n_due")
    for r in due:
        r["n_due"] = int(r.get("n_due") or 0)
        r["n_od"] = int(r.get("n_od") or 0)
        if not r.get("n_due"):
            r["profit_pct"] = None
            r["overdue_pct"] = None
            r["remit"] = float(r.get("remit") or 0)
            r["repaid"] = float(r.get("repaid") or 0)
    data["due_daily"] = due
    attach_due_cum(due)


def attach_due_cum(due_daily):
    cum_repaid = 0.0
    cum_remit = 0.0
    cum_due = 0
    cum_od = 0
    for r in due_daily:
        n_due = int(r.get("n_due") or 0)
        n_od = int(r.get("n_od") or 0)
        remit = float(r.get("remit") or 0)
        repaid = float(r.get("repaid") or 0)
        r["n_due"] = n_due
        r["n_od"] = n_od
        r["profit_pct"] = round(100.0 * (repaid - remit) / remit, 2) if remit else None
        r["overdue_pct"] = round(100.0 * n_od / n_due, 2) if n_due else None
        cum_repaid += repaid
        cum_remit += remit
        cum_due += n_due
        cum_od += n_od
        r["cum_profit_pct"] = (
            round(100.0 * (cum_repaid - cum_remit) / cum_remit, 2) if cum_remit else None
        )
        r["cum_overdue_pct"] = round(100.0 * cum_od / cum_due, 2) if cum_due else None
    return due_daily


def connect():
    pwd = os.environ.get("PGPASSWORD")
    if not pwd:
        raise SystemExit("请先设置环境变量 PGPASSWORD")
    import psycopg2

    conn = psycopg2.connect(
        host=os.environ.get("PGHOST", "47.89.225.85"),
        port=int(os.environ.get("PGPORT", "8000")),
        dbname=os.environ.get("PGDATABASE", "kaby_dw"),
        user=os.environ.get("PGUSER", "wangchuanliang_readonly"),
        password=pwd,
        connect_timeout=30,
        options="-c statement_timeout=0",
    )
    conn.autocommit = True
    return conn


def rows(cur, sql):
    cur.execute(sql)
    cols = [d[0] for d in cur.description]
    out = []
    for r in cur.fetchall():
        item = {}
        for c, v in zip(cols, r):
            if hasattr(v, "as_tuple"):
                v = float(v)
            elif hasattr(v, "isoformat"):
                v = str(v)
            item[c] = v
        out.append(item)
    return out


def one(cur, sql):
    return rows(cur, sql)[0]


def fetch(batch):
    U = with_population(batch)
    APPLY_SCOPE = order_scope(batch)
    RECALL_DATE = batch["recall_date"]
    conn = connect()
    cur = conn.cursor()
    cur.execute("SET search_path TO wangchuanliang, public")
    cur.execute(
        """
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'wangchuanliang' AND table_name = 'order_loan_f_v2_copy'
          AND column_name = 'remit_date'
        """
    )
    remit_day = "o.remit_date::date" if cur.fetchone() else "o.apply_date::date"
    print("batch", batch["slug"], "remit day expr", remit_day, flush=True)

    kpi = one(
        cur,
        f"""
        {U},
        params AS (
            SELECT DATE '{RECALL_DATE}' AS recall_dt,
                   DATE_TRUNC('week', CURRENT_DATE - 1)::date AS week_start,
                   (CURRENT_DATE - 1) AS as_of
        ),
        apply_u AS (
            SELECT DISTINCT o.user_id
            FROM u
            INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
            CROSS JOIN params p
            WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of
        ),
        first_apply AS (
            SELECT o.user_id, MIN(o.apply_date) AS first_dt
            FROM u
            INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
            CROSS JOIN params p
            WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of
            GROUP BY 1
        )
        SELECT
            (SELECT COUNT(*) FROM u) AS n_user,
            (SELECT COUNT(*) FROM apply_u) AS n_apply,
            (SELECT COUNT(DISTINCT o.user_id)
             FROM u
             INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
             CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date >= p.week_start AND o.apply_date <= p.as_of) AS n_apply_week,
            (SELECT COUNT(*) FROM first_apply f CROSS JOIN params p
             WHERE f.first_dt >= p.week_start AND f.first_dt <= p.as_of) AS n_first_week,
            (SELECT COUNT(*)
             FROM u
             INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
             CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND {remit_day} <= p.as_of) AS n_remit,
            (SELECT COUNT(*)
             FROM u
             INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
             CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND {remit_day} >= p.week_start AND {remit_day} <= p.as_of) AS n_remit_week,
            (SELECT COUNT(*)
             FROM u
             INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
             CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_due = 1 AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND o.due_date < CURRENT_DATE) AS n_due,
            (SELECT COUNT(*)
             FROM u
             INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
             CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_due = 1 AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0 AND o.loan_status_code = 8
               AND o.due_date < CURRENT_DATE) AS n_due_od,
            (SELECT SUM(COALESCE(o.repaid_amt, 0))
             FROM u
             INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
             CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_due = 1 AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND o.due_date < CURRENT_DATE) AS due_repaid,
            (SELECT SUM(o.remit_amt)
             FROM u
             INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
             CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_due = 1 AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND o.due_date < CURRENT_DATE) AS due_remit,
            (SELECT week_start FROM params) AS week_start,
            (SELECT as_of FROM params) AS as_of
        """,
    )

    n_user = int(kpi["n_user"] or 0)
    n_apply = int(kpi["n_apply"] or 0)
    n_due = int(kpi["n_due"] or 0)
    n_due_od = int(kpi["n_due_od"] or 0)
    due_repaid = float(kpi["due_repaid"] or 0)
    due_remit = float(kpi["due_remit"] or 0)
    profit = (due_repaid - due_remit) / due_remit if due_remit else None
    overdue = n_due_od / n_due if n_due else None

    kpi_out = {
        "generated_at_beijing": datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d %H:%M:%S"),
        "n_user": n_user,
        "n_apply": n_apply,
        "apply_rate": round(100.0 * n_apply / n_user, 2) if n_user else 0,
        "n_apply_week": int(kpi["n_apply_week"] or 0),
        "n_first_week": int(kpi["n_first_week"] or 0),
        "n_remit": int(kpi["n_remit"] or 0),
        "n_remit_week": int(kpi["n_remit_week"] or 0),
        "n_due": n_due,
        "n_due_od": n_due_od,
        "profit_pct": None if profit is None else round(100.0 * profit, 2),
        "overdue_pct": None if overdue is None else round(100.0 * overdue, 2),
        "week_start": str(kpi["week_start"]),
        "as_of": str(kpi["as_of"]),
        "recall_date": RECALL_DATE,
        "remit_day": remit_day,
    }
    if not batch.get("cumulative"):
        # Retain additive monetary totals: combined profitability must be weighted
        # by actual principal, never the average of rounded batch percentages.
        kpi_out.update(due_repaid=due_repaid, due_remit=due_remit)

    print("daily series", flush=True)
    first_daily = rows(
        cur,
        f"""
        {U},
        fa AS (
          SELECT o.user_id, MIN(o.apply_date) AS first_apply
          FROM u
          INNER JOIN order_loan_f_v2_copy o
            ON o.user_id = u.user_id AND {APPLY_SCOPE} AND o.apply_date <= (CURRENT_DATE - 1)
          GROUP BY 1
        )
        SELECT first_apply::text AS d, COUNT(*) AS n
        FROM fa GROUP BY 1 ORDER BY 1
        """,
    )
    cum = 0
    for r in first_daily:
        r["n"] = int(r["n"])
        cum += r["n"]
        r["cum"] = cum
        r["rate"] = round(100.0 * cum / n_user, 2) if n_user else 0

    apply_daily = rows(
        cur,
        f"""
        {U}
        SELECT o.apply_date::text AS d,
               COUNT(*) AS n_order,
               COUNT(DISTINCT o.user_id) AS n_user
        FROM u
        INNER JOIN order_loan_f_v2_copy o
          ON o.user_id = u.user_id AND {APPLY_SCOPE} AND o.apply_date <= (CURRENT_DATE - 1)
        GROUP BY 1 ORDER BY 1
        """,
    )
    for r in apply_daily:
        r["n_order"] = int(r["n_order"])
        r["n_user"] = int(r["n_user"])

    remit_daily = rows(
        cur,
        f"""
        {U}
        SELECT {remit_day}::text AS d, COUNT(*) AS n
        FROM u
        INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
        WHERE {APPLY_SCOPE}
          AND o.is_remit = 1 AND COALESCE(o.remit_amt, 0) > 0
          AND {remit_day} IS NOT NULL
          AND {remit_day} <= (CURRENT_DATE - 1)
        GROUP BY 1 ORDER BY 1
        """,
    )
    rcum = 0
    for r in remit_daily:
        r["n"] = int(r["n"])
        rcum += r["n"]
        r["cum"] = rcum

    due_daily = rows(
        cur,
        f"""
        {U}
        SELECT o.due_date::text AS d,
               COUNT(*) AS n_due,
               SUM(CASE WHEN o.loan_status_code = 8 THEN 1 ELSE 0 END) AS n_od,
               SUM(COALESCE(o.repaid_amt, 0)) AS repaid,
               SUM(o.remit_amt) AS remit
        FROM u
        INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
        WHERE {APPLY_SCOPE}
          AND o.is_due = 1 AND o.is_remit = 1 AND COALESCE(o.remit_amt, 0) > 0
          AND o.due_date IS NOT NULL
          AND o.due_date < CURRENT_DATE
        GROUP BY 1 ORDER BY 1
        """,
    )
    attach_due_cum(due_daily)

    strat = rows(
        cur,
        f"""
        {U}
        SELECT CASE WHEN NULLIF(TRIM(u.strat), '') IS NULL OR LOWER(TRIM(u.strat)) IN ('na', 'null') THEN 'NA' ELSE u.strat END AS strat, COUNT(*) AS n_user, COUNT(a.user_id) AS n_apply
        FROM u
        LEFT JOIN (
          SELECT DISTINCT o.user_id
          FROM u
          INNER JOIN order_loan_f_v2_copy o
            ON o.user_id = u.user_id AND {APPLY_SCOPE} AND o.apply_date <= (CURRENT_DATE - 1)
        ) a ON a.user_id = u.user_id
        GROUP BY 1 ORDER BY n_user DESC
        """,
    )
    for r in strat:
        r["n_user"] = int(r["n_user"])
        r["n_apply"] = int(r["n_apply"])
        r["pct"] = round(100.0 * r["n_apply"] / r["n_user"], 2) if r["n_user"] else 0

    churn_raw = rows(
        cur,
        f"""
        {U}
        SELECT
          CASE
            WHEN churn_days <= 15 THEN '7-15d'
            WHEN churn_days <= 30 THEN '16-30d'
            WHEN churn_days <= 60 THEN '31-60d'
            WHEN churn_days <= 90 THEN '61-90d'
            WHEN churn_days <= 180 THEN '91-180d'
            ELSE '180d+'
          END AS bin,
          COUNT(*) AS n_user,
          COUNT(a.user_id) AS n_apply
        FROM u
        LEFT JOIN (
          SELECT DISTINCT o.user_id
          FROM u
          INNER JOIN order_loan_f_v2_copy o
            ON o.user_id = u.user_id AND {APPLY_SCOPE} AND o.apply_date <= (CURRENT_DATE - 1)
        ) a ON a.user_id = u.user_id
        GROUP BY 1
        """,
    )
    order = ["7-15d", "16-30d", "31-60d", "61-90d", "91-180d", "180d+"]
    by = {r["bin"]: r for r in churn_raw}
    churn = []
    for k in order:
        if k not in by:
            continue
        r = by[k]
        r["n_user"] = int(r["n_user"])
        r["n_apply"] = int(r["n_apply"])
        r["pct"] = round(100.0 * r["n_apply"] / r["n_user"], 2) if r["n_user"] else 0
        churn.append(r)

    conn.close()
    return {
        **({"attribution": {
            "mode": "latest_valid_recall_before_apply",
            "user_count_unit": "recall_occurrence",
            "observation_days": batch.get("observation_days", 3),
            "interval": "recall_dt <= apply_date < min(recall_dt + observation_days, next_recall_dt)",
        }} if not batch.get("cumulative") else {}),
        "kpi": kpi_out,
        "first_daily": first_daily,
        "apply_daily": apply_daily,
        "remit_daily": remit_daily,
        "due_daily": due_daily,
        "strat": strat,
        "churn": churn,
    }


def build_sql(batch, remit_day: str) -> str:
    LIST_TABLE = batch["table"]
    RECALL_DATE = batch["recall_date"]
    membership_sql = ""
    if batch.get("cumulative"):
        parts = "\nUNION ALL\n".join(cumulative_list_parts())
        membership_sql = ("DROP TABLE IF EXISTS tmp_t7_recall_windows;\n"
                          f"CREATE TEMP TABLE tmp_t7_recall_windows AS\n{parts};\n")
    u_body = list_cte(batch, "tmp_t7_recall_windows").strip()
    APPLY_SCOPE = order_scope(batch, "tmp_t7_recall_windows")
    scope_description = (
        "累计名单跨批次按用户去重，订单须落在任一有效召回窗口内（0818 七日，其余三日）"
        if batch.get("cumulative")
        else f"提单归属召回日起 {batch.get('observation_days', 3)} 个自然日内，且早于下一次有效召回。放款及到期跟随原提单"
    )
    first_scope = "召回后首次" if batch.get("cumulative") else "本批归属首次"
    return f"""-- T7 召回看板 · 可复现 PGSQL
-- 库：kaby_dw · schema：wangchuanliang
-- 名单：{LIST_TABLE}
-- 名单补充：纳入全部有效用户标识，strat 为 NULL、空字符串或纯空格均不剔除。
-- 日历起点：{RECALL_DATE}；{scope_description}
-- 放款日：优先 o.remit_date::date（无该列时用 o.apply_date::date）
-- 本文件当前放款日表达式：{remit_day}
-- 本周：DATE_TRUNC('week', CURRENT_DATE - 1)::date（周一）
-- 统计截止：CURRENT_DATE - 1；到期：due_date < CURRENT_DATE
-- 执行前：SET search_path TO wangchuanliang, public;

SET search_path TO wangchuanliang, public;

-- ---------------------------------------------------------------------------
-- 0) 放款日字段是否存在（结果有行则用 remit_date，否则用 apply_date）
-- ---------------------------------------------------------------------------
SELECT 1 AS has_remit_date
FROM information_schema.columns
WHERE table_schema = 'wangchuanliang'
  AND table_name = 'order_loan_f_v2_copy'
  AND column_name = 'remit_date';

-- ---------------------------------------------------------------------------
-- 1) 召回名单（去重用户）
-- ---------------------------------------------------------------------------
{membership_sql}DROP TABLE IF EXISTS tmp_t7_u;
CREATE TEMP TABLE tmp_t7_u AS
{u_body};

-- ---------------------------------------------------------------------------
-- 2) KPI（提单率、本周提单/新增提单、放款、到期盈利与逾期）
-- ---------------------------------------------------------------------------
WITH params AS (
    SELECT DATE '{RECALL_DATE}' AS recall_dt,
           DATE_TRUNC('week', CURRENT_DATE - 1)::date AS week_start,
           (CURRENT_DATE - 1) AS as_of
),
apply_u AS (
    SELECT DISTINCT o.user_id
    FROM tmp_t7_u u
    INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
    CROSS JOIN params p
    WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of
),
first_apply AS (
    SELECT o.user_id, MIN(o.apply_date) AS first_dt
    FROM tmp_t7_u u
    INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
    CROSS JOIN params p
    WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of
    GROUP BY 1
)
SELECT
    (SELECT COUNT(*) FROM tmp_t7_u) AS n_user,
    (SELECT COUNT(*) FROM apply_u) AS n_apply,
    ROUND(100.0 * (SELECT COUNT(*) FROM apply_u)
        / NULLIF((SELECT COUNT(*) FROM tmp_t7_u), 0), 2) AS apply_rate,
    (SELECT COUNT(DISTINCT o.user_id)
     FROM tmp_t7_u u
     INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
     CROSS JOIN params p
     WHERE {APPLY_SCOPE} AND o.apply_date >= p.week_start AND o.apply_date <= p.as_of) AS n_apply_week,
    (SELECT COUNT(*) FROM first_apply f CROSS JOIN params p
     WHERE f.first_dt >= p.week_start AND f.first_dt <= p.as_of) AS n_first_week,
    (SELECT COUNT(*)
     FROM tmp_t7_u u
     INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
     CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND {remit_day} <= p.as_of) AS n_remit,
    (SELECT COUNT(*)
     FROM tmp_t7_u u
     INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
     CROSS JOIN params p
     WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_remit = 1
       AND COALESCE(o.remit_amt, 0) > 0
       AND {remit_day} >= p.week_start AND {remit_day} <= p.as_of) AS n_remit_week,
    (SELECT COUNT(*)
     FROM tmp_t7_u u
     INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
     CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_due = 1 AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND o.due_date < CURRENT_DATE) AS n_due,
    (SELECT COUNT(*)
     FROM tmp_t7_u u
     INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
     CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_due = 1 AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0 AND o.loan_status_code = 8
               AND o.due_date < CURRENT_DATE) AS n_due_od,
    (SELECT SUM(COALESCE(o.repaid_amt, 0))
     FROM tmp_t7_u u
     INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
     CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_due = 1 AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND o.due_date < CURRENT_DATE) AS due_repaid,
    (SELECT SUM(o.remit_amt)
     FROM tmp_t7_u u
     INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
     CROSS JOIN params p
             WHERE {APPLY_SCOPE} AND o.apply_date <= p.as_of AND o.is_due = 1 AND o.is_remit = 1
               AND COALESCE(o.remit_amt, 0) > 0
               AND o.due_date < CURRENT_DATE) AS due_remit,
    (SELECT week_start FROM params) AS week_start,
    (SELECT as_of FROM params) AS as_of;

-- 盈利率 = (due_repaid - due_remit) / due_remit
-- 逾期率 = n_due_od / n_due

-- ---------------------------------------------------------------------------
-- 3) {first_scope}提单日分布（累计人数、累计提单率）
-- ---------------------------------------------------------------------------
WITH fa AS (
  SELECT o.user_id, MIN(o.apply_date) AS first_apply
  FROM tmp_t7_u u
  INNER JOIN order_loan_f_v2_copy o
    ON o.user_id = u.user_id AND {APPLY_SCOPE} AND o.apply_date <= (CURRENT_DATE - 1)
  GROUP BY 1
)
SELECT first_apply::text AS d, COUNT(*) AS n
FROM fa
GROUP BY 1
ORDER BY 1;

-- ---------------------------------------------------------------------------
-- 4) 每日提单用户（当日有过提单的去重用户）与当日提单订单数
-- ---------------------------------------------------------------------------
SELECT o.apply_date::text AS d,
       COUNT(*) AS n_order,
       COUNT(DISTINCT o.user_id) AS n_user
FROM tmp_t7_u u
INNER JOIN order_loan_f_v2_copy o
  ON o.user_id = u.user_id AND {APPLY_SCOPE} AND o.apply_date <= (CURRENT_DATE - 1)
GROUP BY 1
ORDER BY 1;

-- ---------------------------------------------------------------------------
-- 5) 每日放款单量
-- ---------------------------------------------------------------------------
SELECT {remit_day}::text AS d, COUNT(*) AS n
FROM tmp_t7_u u
INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
WHERE {APPLY_SCOPE}
  AND o.is_remit = 1 AND COALESCE(o.remit_amt, 0) > 0
  AND {remit_day} IS NOT NULL
  AND {remit_day} <= (CURRENT_DATE - 1)
GROUP BY 1
ORDER BY 1;

-- ---------------------------------------------------------------------------
-- 6) 按到期日的当天盈利率、逾期率（累计值由按 due_date 顺序滚动 repaid/remit、逾期单量计算）
-- ---------------------------------------------------------------------------
SELECT o.due_date::text AS d,
       COUNT(*) AS n_due,
       SUM(CASE WHEN o.loan_status_code = 8 THEN 1 ELSE 0 END) AS n_od,
       SUM(COALESCE(o.repaid_amt, 0)) AS repaid,
       SUM(o.remit_amt) AS remit
FROM tmp_t7_u u
INNER JOIN order_loan_f_v2_copy o ON o.user_id = u.user_id
WHERE {APPLY_SCOPE}
  AND o.is_due = 1 AND o.is_remit = 1 AND COALESCE(o.remit_amt, 0) > 0
  AND o.due_date IS NOT NULL
  AND o.due_date < CURRENT_DATE
GROUP BY 1
ORDER BY 1;

-- ---------------------------------------------------------------------------
-- 7) 分层 strat 名单人数与提单率
-- ---------------------------------------------------------------------------
SELECT CASE WHEN NULLIF(TRIM(u.strat), '') IS NULL OR LOWER(TRIM(u.strat)) IN ('na', 'null') THEN 'NA' ELSE u.strat END AS strat,
       COUNT(*) AS n_user,
       COUNT(a.user_id) AS n_apply
FROM tmp_t7_u u
LEFT JOIN (
  SELECT DISTINCT o.user_id
  FROM tmp_t7_u u
  INNER JOIN order_loan_f_v2_copy o
    ON o.user_id = u.user_id AND {APPLY_SCOPE} AND o.apply_date <= (CURRENT_DATE - 1)
) a ON a.user_id = u.user_id
GROUP BY 1
ORDER BY n_user DESC;

-- ---------------------------------------------------------------------------
-- 8) 流失天数分箱名单人数与提单率
-- ---------------------------------------------------------------------------
SELECT
  CASE
    WHEN churn_days <= 15 THEN '7-15d'
    WHEN churn_days <= 30 THEN '16-30d'
    WHEN churn_days <= 60 THEN '31-60d'
    WHEN churn_days <= 90 THEN '61-90d'
    WHEN churn_days <= 180 THEN '91-180d'
    ELSE '180d+'
  END AS bin,
  COUNT(*) AS n_user,
  COUNT(a.user_id) AS n_apply
FROM tmp_t7_u u
LEFT JOIN (
  SELECT DISTINCT o.user_id
  FROM tmp_t7_u u
  INNER JOIN order_loan_f_v2_copy o
    ON o.user_id = u.user_id AND {APPLY_SCOPE} AND o.apply_date <= (CURRENT_DATE - 1)
) a ON a.user_id = u.user_id
GROUP BY 1;
"""


def strat_chart_data_js() -> str:
    """Combine NA and base for the strat chart without changing source statistics."""
    return r"""
const stratDisplay = (() => {
  const groups = new Map();
  (D.strat || []).forEach(row => {
    const label = String(row.strat);
    const key = ['na','base'].includes(label.trim().toLowerCase()) ? 'base' : label;
    const group = groups.get(key) || {strat:key, n_user:0, n_apply:0, pct:row.pct};
    group.n_user += Number(row.n_user || 0);
    group.n_apply += Number(row.n_apply || 0);
    groups.set(key, group);
  });
  const rows = [...groups.values()];
  rows.forEach(row => {
    if (row.strat === 'base' || row.pct == null) {
      row.pct = row.n_user ? Math.round(10000*row.n_apply/row.n_user)/100 : 0;
    }
  });
  return rows.sort((a,b) => b.n_user-a.n_user || a.strat.localeCompare(b.strat));
})();
"""


def write_html(data, batch):
    complete_dashboard_series(data)
    k = data["kpi"]
    payload = json.dumps(data, ensure_ascii=False)
    LIST_TABLE = batch["table"]
    RECALL_DATE = batch["recall_date"]
    md = md_label(RECALL_DATE)
    due_note = (f"到期 {k['n_due']:,} 单" if k['n_due'] else "尚无到期订单") if batch['slug'] in ('1010','1016') else "到期订单"
    list_note = ""
    period_label = "有效召回窗口内" if batch.get("cumulative") else md + "批次"
    scope_note = f'<p class="meta">{cohort_note(batch)}</p>' if cohort_note(batch) else ""
    if not batch.get("cumulative"):
        scope_note += '<p class="meta">按提单前最近一次有效召回归属；下一次召回当日起的提单归后批。放款及到期数据跟随原提单归属。</p>'
    apply_window = (
        '<code>apply_date</code> 落在用户任一有效召回窗口内，且不超过 <code>CURRENT_DATE-1</code>。'
        if batch.get("cumulative")
        else f'<code>apply_date</code> 落在召回日起 {batch.get("observation_days", 3)} 个自然日内，且早于下一次有效召回日。'
    )
    total_apply_note = "有效窗口内提单用户去重" if batch.get("cumulative") else "本批归属提单用户去重"
    first_apply_note = "召回后首次提单" if batch.get("cumulative") else "本批归属首次提单"
    due_order_note = "召回后提单" if batch.get("cumulative") else "提单归属本批"
    strategy_card = "" if batch.get("new_recall_only") else (
        '  <div class="card chart"><h3>分层 strat 提单率</h3><p>人数柱 + 提单率折线</p>'
        '<div class="box"><canvas id="c9"></canvas></div></div>'
    )
    HTML_PATH = HERE / f"t7-{batch['slug']}.html"
    json_name = f"t7_{batch['slug']}_dashboard_data.json"

    def fmt(n):
        return f"{int(n):,}"

    def pct(v):
        return "—" if v is None else f"{v:.2f}%"

    html_head = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>T7 召回看板 · {RECALL_DATE}</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
<style>
:root{{--bg:#071b2f;--card:#0c2944;--line:#2a5c7e;--text:#eff8ff;--muted:#aac5da;--cy:#43c7e7;--gr:#64dcae;--am:#ffc26b;--pk:#f68ab0}}
*{{box-sizing:border-box}}body{{margin:0;background:#06192b;color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}}
.wrap{{max-width:1480px;margin:auto;padding:24px 28px 64px}}
.top{{text-align:center;border-bottom:1px solid var(--line);padding-bottom:16px}}
.kicker{{color:var(--cy);font-size:12px;letter-spacing:2px;font-weight:700}}
h1{{font-size:24px;margin:8px 0 6px}}
.meta{{color:var(--muted);font-size:13px;line-height:1.7}}
.kpis{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}}
.card{{background:rgba(10,41,68,.95);border:1px solid var(--line);border-radius:14px;padding:16px}}
.label{{color:var(--muted);font-size:12px}}
.num{{font-size:26px;font-weight:800;margin:6px 0 2px;color:var(--cy);line-height:1.15}}
.num.g{{color:var(--gr)}}.num.a{{color:var(--am)}}.num.p{{color:var(--pk)}}
.sub{{color:var(--muted);font-size:12px}}
.grid{{display:grid;grid-template-columns:1fr 1fr;gap:14px}}
.chart h3{{margin:0 0 4px;font-size:15px}}
.chart p{{margin:0 0 10px;font-size:12px;color:var(--muted)}}
.box{{height:300px;position:relative;overflow:visible}}
.chart-tip{{position:absolute;z-index:20;pointer-events:none;opacity:0;background:#0c2944;border:1px solid #2a5c7e;color:#eff8ff;padding:8px 10px;border-radius:8px;font-size:12px;line-height:1.55;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.35)}}
.chart-tip .t{{color:var(--cy);font-weight:700;margin-bottom:2px}}
.foot{{color:#7fa6c2;font-size:12px;margin-top:28px;border-top:1px solid var(--line);padding-top:14px;line-height:1.8}}
.appendix{{margin-top:36px;border-top:1px solid var(--line);padding-top:8px}}
.appendix h2{{font-size:18px;margin:22px 0 10px}}
.appendix p,.appendix li{{color:var(--muted);font-size:13px;line-height:1.8}}
.appendix ul{{padding-left:1.2em}}
details.code{{margin:10px 0;background:rgba(10,41,68,.95);border:1px solid var(--line);border-radius:12px;padding:10px 14px}}
details.code summary{{cursor:pointer;color:var(--cy);font-weight:700;font-size:13px}}
details.code pre{{overflow:auto;max-height:520px;font-size:11px;line-height:1.45;color:#d7ecf8;white-space:pre-wrap;word-break:break-word}}
@media(max-width:900px){{.kpis,.grid{{grid-template-columns:1fr}}}}
</style>
</head>
<body>
<main class="wrap">
<div class="top">
  <div class="kicker">DASHBOARD · T7+ RECALL · {'累计召回' if batch.get('cumulative') else RECALL_DATE}</div>
  <h1>流失 7 天以上召回 · 看板</h1>
  <p class="meta">名单 {fmt(k['n_user'])} 人{list_note} · 统计至 {k['as_of']} · 本周 {k['week_start']} 起（周一）</p>
{scope_note}</div>
<section class="kpis">
  <article class="card"><div class="label">提单率</div><div class="num a">{pct(k['apply_rate'])}</div><div class="sub">{fmt(k['n_apply'])} / {fmt(k['n_user'])} · {period_label}去重用户</div></article>
  <article class="card"><div class="label">总提单人数</div><div class="num g">{fmt(k['n_apply'])}</div><div class="sub">{period_label}任意提单用户</div></article>
  <article class="card"><div class="label">本周提单人数</div><div class="num">{fmt(k['n_apply_week'])}</div><div class="sub">本周有过提单的去重用户</div></article>
  <article class="card"><div class="label">本周新增提单人数</div><div class="num p">{fmt(k['n_first_week'])}</div><div class="sub">{first_apply_note}落在本周</div></article>
  <article class="card"><div class="label">放款单量</div><div class="num g">{fmt(k['n_remit'])}</div><div class="sub">{period_label}已放款订单数</div></article>
  <article class="card"><div class="label">本周新增放款单量</div><div class="num">{fmt(k['n_remit_week'])}</div><div class="sub">本周新放款订单数</div></article>
  <article class="card"><div class="label">订单盈利率</div><div class="num a">{pct(k['profit_pct'])}</div><div class="sub">{due_note}</div></article>
  <article class="card"><div class="label">订单逾期率</div><div class="num p">{pct(k['overdue_pct'])}</div><div class="sub">{due_note}</div></article>
</section>
<div class="grid">
  <div class="card chart"><h3>累计提单人数与提单率</h3><p>按{first_apply_note}日累计，分母={fmt(k['n_user'])}</p><div class="box"><canvas id="c1"></canvas></div></div>
  <div class="card chart"><h3>每日新增首次提单</h3><p>每人只记{first_apply_note.replace('首次', '第一笔')}所在日</p><div class="box"><canvas id="c2"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>每日提单用户</h3><p>当日有过提单的去重用户</p><div class="box"><canvas id="c3"></canvas></div></div>
  <div class="card chart"><h3>每日放款单量与累计</h3><p>已放款订单；本周新增见 KPI</p><div class="box"><canvas id="c4"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>按到期日的盈利率</h3><p>当天到期单 vs 截至当日累计到期单，(repaid−remit)/remit</p><div class="box"><canvas id="c5"></canvas></div></div>
  <div class="card chart"><h3>按到期日的逾期率</h3><p>当天到期单 vs 截至当日累计到期单，loan_status_code=8 占比</p><div class="box"><canvas id="c6"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>转化结构</h3><p>已提单 vs 尚未提单</p><div class="box pie"><canvas id="c7"></canvas></div></div>
  <div class="card chart"><h3>本周 vs 累计</h3><p>本周新增提单用户 / 本周提单用户 / 本周放款单量</p><div class="box"><canvas id="c8"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
{strategy_card}
  <div class="card chart"><h3>流失天数提单率</h3><p>7–15 / 16–30 / 31–60 / 61–90 / 91–180 / 180d+</p><div class="box"><canvas id="c10"></canvas></div></div>
</div>
"""
    html_js = strat_chart_data_js() + r"""
const col = {cy:'#43c7e7', gr:'#64dcae', am:'#ffc26b', pk:'#f68ab0'};
Chart.defaults.font.family='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
Chart.defaults.color='#aac5da';
function htmlTip(ctx) {
  const {chart, tooltip} = ctx;
  const wrap = chart.canvas.parentNode;
  let el = wrap.querySelector('.chart-tip');
  if (!el) {
    el = document.createElement('div');
    el.className = 'chart-tip';
    wrap.appendChild(el);
  }
  if (!tooltip || tooltip.opacity === 0) {
    el.style.opacity = '0';
    return;
  }
  const title = (tooltip.title || []).join(' ');
  const lines = (tooltip.body || []).map(b => (b.lines || []).join(' '));
  el.innerHTML = '<div class="t">' + title + '</div>' + lines.map(l => '<div>' + l + '</div>').join('');
  const w = el.offsetWidth || 180, h = el.offsetHeight || 70;
  let left = tooltip.caretX + 14;
  if (left + w > wrap.clientWidth - 6) left = tooltip.caretX - w - 14;
  if (left < 6) left = 6;
  let top = tooltip.caretY - h - 12;
  if (top < 6) top = tooltip.caretY + 16;
  el.style.left = left + 'px';
  el.style.top = top + 'px';
  el.style.opacity = '1';
}
function base(y2) {
  const scales = {
    x: {ticks:{color:'#aac5da', maxRotation:45, autoSkip:true, autoSkipPadding:6}, grid:{display:false}},
    y: {type:'linear', position:'left', ticks:{color:'#aac5da'}, grid:{color:'rgba(42,92,126,.25)'}, beginAtZero:true, grace:'22%'}
  };
  if (y2) scales.y2 = {type:'linear', position:'right', ticks:{color:'#ffc26b'}, grid:{drawOnChartArea:false}, beginAtZero:true, grace:'22%'};
  return {responsive:true, maintainAspectRatio:false, clip:false,
    interaction:{mode:'index', intersect:false},
    layout:{padding:{top:28,right:48,bottom:8,left:12}},
    elements:{point:{radius:3, hoverRadius:5, hitRadius:18, borderWidth:1.5, borderColor:'#0c2944'}},
    plugins:{
      legend:{labels:{color:'#eff8ff', padding:16}},
      tooltip:{enabled:false, external:htmlTip}
    },
    scales};
}
function line(id, labels, datasets, y2, extraOpt) {
  const baseOpt = base(y2);
  const opt = Object.assign({}, baseOpt, extraOpt || {});
  if (extraOpt && extraOpt.plugins) {
    opt.plugins = Object.assign({}, baseOpt.plugins, extraOpt.plugins);
    opt.plugins.tooltip = Object.assign({enabled:false, external:htmlTip}, extraOpt.plugins.tooltip || {}, {enabled:false, external:htmlTip});
  }
  if (extraOpt && extraOpt.scales) {
    opt.scales = Object.assign({}, baseOpt.scales, extraOpt.scales);
  }
  opt.clip = false;
  new Chart(document.getElementById(id), {type:'line', data:{labels, datasets}, options:opt});
}
function drawRateLabels(chart) {
  const {ctx} = chart;
  chart.data.datasets.forEach((ds,i)=>{
    if(!String(ds.label).includes('提单率')) return;
    const pts = chart.getDatasetMeta(i).data;
    ctx.save();
    ctx.font='11px sans-serif';
    ctx.fillStyle='#f68ab0';
    ctx.textBaseline='bottom';
    pts.forEach((pt,j)=>{
      const v=ds.data[j];
      if(v==null) return;
      let dx=0, dy=-16, align='center';
      if(j===0){ align='left'; dx=10; }
      else if(j===pts.length-1){ align='right'; dx=-10; }
      const prev=pts[j-1], next=pts[j+1];
      if(prev && next && pt.y>=prev.y && pt.y>=next.y) dy=-20;
      ctx.textAlign=align;
      ctx.fillText(Number(v).toFixed(2)+'%', pt.x+dx, pt.y+dy);
    });
    ctx.restore();
  });
}
const fd = D.first_daily, ad = D.apply_daily, rd = D.remit_daily, dd = D.due_daily, k=D.kpi;
line('c1', fd.map(x=>x.d.slice(5)), [
  {label:'累计提单人数', data:fd.map(x=>x.cum), borderColor:col.cy, backgroundColor:'rgba(67,199,231,.12)', fill:true, tension:.25, yAxisID:'y', pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.cy, pointBorderColor:col.cy, borderWidth:2, clip:false},
  {label:'提单率%', data:fd.map(x=>x.rate), borderColor:col.am, backgroundColor:col.am, fill:false, tension:.25, yAxisID:'y2', pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.am, pointBorderColor:col.am, borderWidth:2, clip:false, showLine:true}
], true, {
  plugins: Object.assign({}, base(true).plugins, {
    tooltip: Object.assign({}, base(true).plugins.tooltip, {
      callbacks: {
        title(items) {
          const i = items[0].dataIndex;
          return (fd[i] && fd[i].d) ? fd[i].d : items[0].label;
        },
        label(ctx) {
          const r = fd[ctx.dataIndex];
          if (!r) return ctx.formattedValue;
          if (String(ctx.dataset.label).includes('提单率')) {
            return '提单率 ' + Number(r.rate).toFixed(2) + '%';
          }
          return '累计提单人数 ' + Number(r.cum).toLocaleString();
        }
      }
    })
  })
});
new Chart(document.getElementById('c2'), {type:'bar', data:{labels:fd.map(x=>x.d.slice(5)), datasets:[
  {label:'当日首次提单', data:fd.map(x=>x.n), backgroundColor:col.gr}
]}, options:base(false)});
new Chart(document.getElementById('c3'), {type:'bar', data:{labels:ad.map(x=>x.d.slice(5)), datasets:[
  {label:'当日提单用户', data:ad.map(x=>x.n_user), backgroundColor:'rgba(67,199,231,.7)'}
]}, options:base(false)});
line('c4', rd.map(x=>x.d.slice(5)), [
  {label:'当日放款单', data:rd.map(x=>x.n), borderColor:col.gr, backgroundColor:col.gr, fill:false, tension:.25, yAxisID:'y', pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.gr, pointBorderColor:col.gr, clip:false},
  {label:'累计放款单', data:rd.map(x=>x.cum), borderColor:col.am, backgroundColor:col.am, fill:false, tension:.25, yAxisID:'y2', pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.am, pointBorderColor:col.am, clip:false}
], true);
line('c5', dd.map(x=>x.d.slice(5)), [
  {label:'当天盈利率%', data:dd.map(x=>x.profit_pct), borderColor:col.gr, backgroundColor:col.gr, fill:false, tension:.25, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.gr, pointBorderColor:col.gr, spanGaps:true, clip:false},
  {label:'累计盈利率%', data:dd.map(x=>x.cum_profit_pct), borderColor:col.am, backgroundColor:col.am, fill:false, tension:.25, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.am, pointBorderColor:col.am, spanGaps:true, clip:false}
], false);
line('c6', dd.map(x=>x.d.slice(5)), [
  {label:'当天逾期率%', data:dd.map(x=>x.overdue_pct), borderColor:col.pk, backgroundColor:col.pk, fill:false, tension:.25, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.pk, pointBorderColor:col.pk, spanGaps:true, clip:false},
  {label:'累计逾期率%', data:dd.map(x=>x.cum_overdue_pct), borderColor:col.cy, backgroundColor:col.cy, fill:false, tension:.25, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.cy, pointBorderColor:col.cy, spanGaps:true, clip:false}
], false);
new Chart(document.getElementById('c7'), {type:'doughnut', data:{labels:['已提单','尚未提单'], datasets:[{data:[k.n_apply, k.n_user-k.n_apply], backgroundColor:[col.gr, 'rgba(42,92,126,.55)'], borderWidth:0}]},
  options:{responsive:true, maintainAspectRatio:false, cutout:'55%', layout:{padding:{top:4,bottom:8,left:4,right:8}}, plugins:{legend:{position:'right', labels:{color:'#eff8ff', padding:12, boxWidth:12}}}},
  plugins:[{id:'pieLabel', afterDatasetsDraw(chart){
    const {ctx} = chart; const ds = chart.data.datasets[0];
    const total = ds.data.reduce((a,b)=>a+b,0);
    const meta = chart.getDatasetMeta(0);
    meta.data.forEach((arc,i)=>{
      const v = ds.data[i]; const pos = arc.tooltipPosition();
      ctx.save(); ctx.fillStyle='#eff8ff'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font='13px sans-serif'; ctx.fillText((100*v/total).toFixed(2)+'%', pos.x, pos.y);
      ctx.restore();
    });
  }}]});
new Chart(document.getElementById('c8'), {type:'bar', data:{labels:['本周新增提单用户','本周提单用户','本周放款单量','累计提单人数','累计放款单量'],
  datasets:[{label:'人数/单量', data:[k.n_first_week, k.n_apply_week, k.n_remit_week, k.n_apply, k.n_remit],
    backgroundColor:[col.pk, col.cy, col.am, col.gr, 'rgba(67,199,231,.45)']}]},
  options:Object.assign(base(false), {layout:{padding:{top:22}}}),
  plugins:[{id:'barLabel', afterDatasetsDraw(chart){
    const {ctx}=chart; const meta=chart.getDatasetMeta(0);
    ctx.save(); ctx.fillStyle='#eff8ff'; ctx.font='11px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='bottom';
    meta.data.forEach((pt,j)=>{ const v=chart.data.datasets[0].data[j]; if(v==null) return; ctx.fillText(Number(v).toLocaleString(), pt.x, pt.y-4); });
    ctx.restore();
  }}]});
const strategyChart = document.getElementById('c9');
if (strategyChart) new Chart(strategyChart, {type:'bar', data:{labels:stratDisplay.map(x=>x.strat), datasets:[
  {label:'名单人数', data:stratDisplay.map(x=>x.n_user), backgroundColor:'rgba(67,199,231,.35)', yAxisID:'y'},
  {label:'提单率%', data:stratDisplay.map(x=>x.pct), type:'line', borderColor:col.pk, yAxisID:'y2', tension:.2, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.pk, pointBorderColor:col.pk, clip:false}
]}, options:Object.assign(base(true), {layout:{padding:{top:0,right:8}}}),
  plugins:[{id:'rateLabel9', afterDatasetsDraw(chart){ drawRateLabels(chart); }}]});
new Chart(document.getElementById('c10'), {type:'bar', data:{labels:D.churn.map(x=>x.bin), datasets:[
  {label:'名单人数', data:D.churn.map(x=>x.n_user), backgroundColor:'rgba(67,199,231,.35)', yAxisID:'y'},
  {label:'提单率%', data:D.churn.map(x=>x.pct), type:'line', borderColor:col.pk, yAxisID:'y2', tension:.2, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.pk, pointBorderColor:col.pk, clip:false}
]}, options:Object.assign(base(true), {layout:{padding:{top:0,right:8}}}),
  plugins:[{id:'rateLabel10', afterDatasetsDraw(chart){ drawRateLabels(chart); }}]});
</script>
</body></html>
"""
    sql_txt = build_sql(batch, k["remit_day"])
    py_txt = Path(__file__).read_text(encoding="utf-8")
    front_src = (
        html_head
        + "\n<!-- 口径与附录见页面底部 -->\n</main>\n"
        + f"<script>\nconst D = /* 由后端写入，对象结构同 {json_name} */;\n"
        + html_js
    )
    appendix = (
        '<section class="appendix" id="method">\n'
        "<h2>口径说明</h2>\n"
        "<ul>\n"
        f"<li>名单：<code>{LIST_TABLE}</code>，批次日 <code>{RECALL_DATE}</code>，按 <code>churn_user_id</code> 去重。"
        + (
            f"仅统计 <code>recall_date = {RECALL_DATE}</code>。"
            if batch.get("filter_recall_date")
            else ("合并各批次合格名单后，每位用户取首次入选日期。" if batch.get("cumulative") else "以整表为该批次名单。")
        )
        + cohort_note(batch) + "</li>\n"
        f"<li>提单：{apply_window}总提单人数={total_apply_note}；本周提单=本周任意提单用户去重；本周新增提单={first_apply_note}日期落在本周（周一 <code>DATE_TRUNC('week', CURRENT_DATE-1)</code> 至 <code>CURRENT_DATE-1</code>）。</li>\n"
        "<li>放款：<code>is_remit = 1</code> 且 <code>remit_amt &gt; 0</code>，放款日不超过 <code>CURRENT_DATE-1</code>；本周新增放款按放款日（本页为 <code>"
        + html_lib.escape(str(k["remit_day"]))
        + "</code>）落在本周的订单数。</li>\n"
        f"<li>到期盈利 / 逾期：{due_order_note}且 <code>is_due = 1</code>、<code>is_remit = 1</code>、<code>remit_amt &gt; 0</code>，且 <code>due_date &lt; CURRENT_DATE</code>。盈利率 = <code>(repaid_amt − remit_amt) / remit_amt</code>；逾期率 = <code>loan_status_code = 8</code> 占到期放款单。</li>\n"
        "<li>转化结构：已提单 vs 名单中尚未提单。"
        + ("流失天数" if batch.get("new_recall_only") else "分层 / 流失天数")
        + "：名单人数与对应提单率。</li>\n"
        "</ul>\n"
        "<h2>附录：</h2>\n"
        '<details class="code"><summary>1. PGSQL（名单 + KPI + 全部图数据）</summary><pre>'
        + html_lib.escape(sql_txt)
        + "</pre></details>\n"
        '<details class="code"><summary>2. 后端 Python（查库、汇总、写出 HTML）</summary><pre>'
        + html_lib.escape(py_txt)
        + "</pre></details>\n"
        '<details class="code"><summary>3. 前端 HTML / CSS / Chart.js（数据对象 D 由后端注入）</summary><pre>'
        + html_lib.escape(front_src)
        + "</pre></details>\n"
        "</section>\n"
        f'<p class="foot">数据：kaby_dw · {LIST_TABLE} · recall_date={RECALL_DATE} · 统计至 CURRENT_DATE-1={k["as_of"]} · 到期 due_date &lt; CURRENT_DATE</p>\n'
        "</main>\n"
        "<script>\nconst D = "
        + payload
        + ";\n"
    )
    HTML_PATH.write_text(html_head + appendix + html_js, encoding="utf-8")
    sql_path = HERE / f"appendix_t7_{batch['slug']}_dashboard.sql"
    sql_path.write_text(sql_txt, encoding="utf-8")
    print("HTML", HTML_PATH)


TAB_LABEL = {
    "0818": "8月18日批次",
    "0902": "9月2日批次",
    "0910": "9月10日批次",
    "0917": "9月17日批次",
    "0930": "9月30日批次",
    "1010": "10月10日批次",
    "1016": "10月16日批次",
    "1023": "10月23日批次",
    "1030": "10月30日批次",
    "1106": "11月6日批次",
    "1116": "11月16日批次",
    "1123": "11月23日批次",
    "1130": "11月30日批次",
    "1205": "12月5日批次",
    "1212": "12月12日批次",
    "1219": "12月19日批次",
    "1226": "12月26日批次",
    "cumulative": "累计召回",
}


def _fmt(n):
    return f"{int(n):,}"


def _pct(v):
    return "—" if v is None else f"{v:.2f}%"


def panel_body(data, batch, pfx):
    k = data["kpi"]
    md = md_label(batch["recall_date"])
    rd = batch["recall_date"]
    due_note = (f"到期 {k['n_due']:,} 单" if k['n_due'] else "尚无到期订单") if batch['slug'] in ('1010','1016') else "到期订单"
    list_note = ""
    period_label = "有效召回窗口内" if batch.get("cumulative") else md + "批次"
    scope_note = f'<p class="meta">{cohort_note(batch)}</p>' if cohort_note(batch) else ""
    return f"""
<div class="top">
  <div class="kicker">DASHBOARD · T7+ RECALL · {'累计召回' if batch.get('cumulative') else rd}</div>
  <p class="meta">名单 {_fmt(k['n_user'])} 人{list_note} · 统计至 {k['as_of']} · 本周 {k['week_start']} 起（周一）</p>
{scope_note}</div>
<section class="kpis">
  <article class="card"><div class="label">提单率</div><div class="num a">{_pct(k['apply_rate'])}</div><div class="sub">{_fmt(k['n_apply'])} / {_fmt(k['n_user'])} · {period_label}去重用户</div></article>
  <article class="card"><div class="label">总提单人数</div><div class="num g">{_fmt(k['n_apply'])}</div><div class="sub">{period_label}任意提单用户</div></article>
  <article class="card"><div class="label">本周提单人数</div><div class="num">{_fmt(k['n_apply_week'])}</div><div class="sub">本周有过提单的去重用户</div></article>
  <article class="card"><div class="label">本周新增提单人数</div><div class="num p">{_fmt(k['n_first_week'])}</div><div class="sub">召回后首次提单落在本周</div></article>
  <article class="card"><div class="label">放款单量</div><div class="num g">{_fmt(k['n_remit'])}</div><div class="sub">{period_label}已放款订单数</div></article>
  <article class="card"><div class="label">本周新增放款单量</div><div class="num">{_fmt(k['n_remit_week'])}</div><div class="sub">本周新放款订单数</div></article>
  <article class="card"><div class="label">订单盈利率</div><div class="num a">{_pct(k['profit_pct'])}</div><div class="sub">{due_note}</div></article>
  <article class="card"><div class="label">订单逾期率</div><div class="num p">{_pct(k['overdue_pct'])}</div><div class="sub">{due_note}</div></article>
</section>
<div class="grid">
  <div class="card chart"><h3>累计提单人数与提单率</h3><p>按召回后首次提单日累计，分母={_fmt(k['n_user'])}</p><div class="box"><canvas id="{pfx}c1"></canvas></div></div>
  <div class="card chart"><h3>每日新增首次提单</h3><p>每人只记召回后第一笔提单所在日</p><div class="box"><canvas id="{pfx}c2"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>每日提单用户</h3><p>当日有过提单的去重用户</p><div class="box"><canvas id="{pfx}c3"></canvas></div></div>
  <div class="card chart"><h3>每日放款单量与累计</h3><p>已放款订单；本周新增见 KPI</p><div class="box"><canvas id="{pfx}c4"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>按到期日的盈利率</h3><p>当天到期单 vs 截至当日累计到期单，(repaid−remit)/remit</p><div class="box"><canvas id="{pfx}c5"></canvas></div></div>
  <div class="card chart"><h3>按到期日的逾期率</h3><p>当天到期单 vs 截至当日累计到期单，loan_status_code=8 占比</p><div class="box"><canvas id="{pfx}c6"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>转化结构</h3><p>已提单 vs 尚未提单</p><div class="box pie"><canvas id="{pfx}c7"></canvas></div></div>
  <div class="card chart"><h3>本周 vs 累计</h3><p>本周新增提单用户 / 本周提单用户 / 本周放款单量</p><div class="box"><canvas id="{pfx}c8"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>分层 strat 提单率</h3><p>人数柱 + 提单率折线</p><div class="box"><canvas id="{pfx}c9"></canvas></div></div>
  <div class="card chart"><h3>流失天数提单率</h3><p>7–15 / 16–30 / 31–60 / 61–90 / 91–180 / 180d+</p><div class="box"><canvas id="{pfx}c10"></canvas></div></div>
</div>
"""


def charts_js_for(pfx: str) -> str:
    js = strat_chart_data_js() + r"""
const fd = D.first_daily, ad = D.apply_daily, rd = D.remit_daily, dd = D.due_daily, k=D.kpi;
line('__P__c1', fd.map(x=>x.d.slice(5)), [
  {label:'累计提单人数', data:fd.map(x=>x.cum), borderColor:col.cy, backgroundColor:'rgba(67,199,231,.12)', fill:true, tension:.25, yAxisID:'y', pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.cy, pointBorderColor:col.cy, borderWidth:2, clip:false},
  {label:'提单率%', data:fd.map(x=>x.rate), borderColor:col.am, backgroundColor:col.am, fill:false, tension:.25, yAxisID:'y2', pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.am, pointBorderColor:col.am, borderWidth:2, clip:false, showLine:true}
], true, {
  plugins: Object.assign({}, base(true).plugins, {
    tooltip: Object.assign({}, base(true).plugins.tooltip, {
      callbacks: {
        title(items) {
          const i = items[0].dataIndex;
          return (fd[i] && fd[i].d) ? fd[i].d : items[0].label;
        },
        label(ctx) {
          const r = fd[ctx.dataIndex];
          if (!r) return ctx.formattedValue;
          if (String(ctx.dataset.label).includes('提单率')) {
            return '提单率 ' + Number(r.rate).toFixed(2) + '%';
          }
          return '累计提单人数 ' + Number(r.cum).toLocaleString();
        }
      }
    })
  })
});
new Chart(document.getElementById('__P__c2'), {type:'bar', data:{labels:fd.map(x=>x.d.slice(5)), datasets:[
  {label:'当日首次提单', data:fd.map(x=>x.n), backgroundColor:col.gr}
]}, options:base(false)});
new Chart(document.getElementById('__P__c3'), {type:'bar', data:{labels:ad.map(x=>x.d.slice(5)), datasets:[
  {label:'当日提单用户', data:ad.map(x=>x.n_user), backgroundColor:'rgba(67,199,231,.7)'}
]}, options:base(false)});
line('__P__c4', rd.map(x=>x.d.slice(5)), [
  {label:'当日放款单', data:rd.map(x=>x.n), borderColor:col.gr, backgroundColor:col.gr, fill:false, tension:.25, yAxisID:'y', pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.gr, pointBorderColor:col.gr, clip:false},
  {label:'累计放款单', data:rd.map(x=>x.cum), borderColor:col.am, backgroundColor:col.am, fill:false, tension:.25, yAxisID:'y2', pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.am, pointBorderColor:col.am, clip:false}
], true);
line('__P__c5', dd.map(x=>x.d.slice(5)), [
  {label:'当天盈利率%', data:dd.map(x=>x.profit_pct), borderColor:col.gr, backgroundColor:col.gr, fill:false, tension:.25, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.gr, pointBorderColor:col.gr, spanGaps:true, clip:false},
  {label:'累计盈利率%', data:dd.map(x=>x.cum_profit_pct), borderColor:col.am, backgroundColor:col.am, fill:false, tension:.25, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.am, pointBorderColor:col.am, spanGaps:true, clip:false}
], false);
line('__P__c6', dd.map(x=>x.d.slice(5)), [
  {label:'当天逾期率%', data:dd.map(x=>x.overdue_pct), borderColor:col.pk, backgroundColor:col.pk, fill:false, tension:.25, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.pk, pointBorderColor:col.pk, spanGaps:true, clip:false},
  {label:'累计逾期率%', data:dd.map(x=>x.cum_overdue_pct), borderColor:col.cy, backgroundColor:col.cy, fill:false, tension:.25, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.cy, pointBorderColor:col.cy, spanGaps:true, clip:false}
], false);
new Chart(document.getElementById('__P__c7'), {type:'doughnut', data:{labels:['已提单','尚未提单'], datasets:[{data:[k.n_apply, k.n_user-k.n_apply], backgroundColor:[col.gr, 'rgba(42,92,126,.55)'], borderWidth:0}]},
  options:{responsive:true, maintainAspectRatio:false, cutout:'55%', layout:{padding:{top:4,bottom:8,left:4,right:8}}, plugins:{legend:{position:'right', labels:{color:'#eff8ff', padding:12, boxWidth:12}}}},
  plugins:[{id:'pieLabel', afterDatasetsDraw(chart){
    const {ctx} = chart; const ds = chart.data.datasets[0];
    const total = ds.data.reduce((a,b)=>a+b,0);
    const meta = chart.getDatasetMeta(0);
    meta.data.forEach((arc,i)=>{
      const v = ds.data[i]; const pos = arc.tooltipPosition();
      ctx.save(); ctx.fillStyle='#eff8ff'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font='13px sans-serif'; ctx.fillText((100*v/total).toFixed(2)+'%', pos.x, pos.y);
      ctx.restore();
    });
  }}]});
new Chart(document.getElementById('__P__c8'), {type:'bar', data:{labels:['本周新增提单用户','本周提单用户','本周放款单量','累计提单人数','累计放款单量'],
  datasets:[{label:'人数/单量', data:[k.n_first_week, k.n_apply_week, k.n_remit_week, k.n_apply, k.n_remit],
    backgroundColor:[col.pk, col.cy, col.am, col.gr, 'rgba(67,199,231,.45)']}]},
  options:Object.assign(base(false), {layout:{padding:{top:22}}}),
  plugins:[{id:'barLabel', afterDatasetsDraw(chart){
    const {ctx}=chart; const meta=chart.getDatasetMeta(0);
    ctx.save(); ctx.fillStyle='#eff8ff'; ctx.font='11px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='bottom';
    meta.data.forEach((pt,j)=>{ const v=chart.data.datasets[0].data[j]; if(v==null) return; ctx.fillText(Number(v).toLocaleString(), pt.x, pt.y-4); });
    ctx.restore();
  }}]});
if (!D.hide_strategy_chart) new Chart(document.getElementById('__P__c9'), {type:'bar', data:{labels:stratDisplay.map(x=>x.strat), datasets:[
  {label:'名单人数', data:stratDisplay.map(x=>x.n_user), backgroundColor:'rgba(67,199,231,.35)', yAxisID:'y'},
  {label:'提单率%', data:stratDisplay.map(x=>x.pct), type:'line', borderColor:col.pk, yAxisID:'y2', tension:.2, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.pk, pointBorderColor:col.pk, clip:false}
]}, options:Object.assign(base(true), {layout:{padding:{top:0,right:8}}}),
  plugins:[{id:'rateLabel9', afterDatasetsDraw(chart){ drawRateLabels(chart); }}]});
new Chart(document.getElementById('__P__c10'), {type:'bar', data:{labels:D.churn.map(x=>x.bin), datasets:[
  {label:'名单人数', data:D.churn.map(x=>x.n_user), backgroundColor:'rgba(67,199,231,.35)', yAxisID:'y'},
  {label:'提单率%', data:D.churn.map(x=>x.pct), type:'line', borderColor:col.pk, yAxisID:'y2', tension:.2, pointStyle:'circle', pointRadius:3, pointHoverRadius:5, pointHitRadius:18, pointBackgroundColor:col.pk, pointBorderColor:col.pk, clip:false}
]}, options:Object.assign(base(true), {layout:{padding:{top:0,right:8}}}),
  plugins:[{id:'rateLabel10', afterDatasetsDraw(chart){ drawRateLabels(chart); }}]});
"""
    return js.replace("__P__", pfx)


def monthly_panel_body():
    """A single reusable panel; batch selections are aggregated in the browser."""
    return """
<div class="empty-state" id="selection-empty" role="status" hidden>尚未选择批次，请点击上方批次胶囊，或选择“全选”。</div>
<div id="selection-data">
<p class="meta" id="selection-cohort-note" hidden>标注「新增」的批次仅统计当批新增召回名单，实验组与对照组合并汇总。</p>
<section class="kpis" aria-label="已选批次汇总指标">
  <article class="card"><div class="label">提单率</div><div class="num a" data-metric="apply_rate"></div><div class="sub" id="selection-rate-note"></div></article>
  <article class="card"><div class="label">总提单人次</div><div class="num g" data-metric="n_apply"></div><div class="sub">每批次内去重，跨批次累计</div></article>
  <article class="card"><div class="label">本周提单人次</div><div class="num" data-metric="n_apply_week"></div><div class="sub">本周有过提单的召回人次</div></article>
  <article class="card"><div class="label">本周新增提单人次</div><div class="num p" data-metric="n_first_week"></div><div class="sub">各批次首次提单落在本周</div></article>
  <article class="card"><div class="label">放款单量</div><div class="num g" data-metric="n_remit"></div><div class="sub">归属于已选批次的放款订单</div></article>
  <article class="card"><div class="label">本周新增放款单量</div><div class="num" data-metric="n_remit_week"></div><div class="sub">本周新放款订单数</div></article>
  <article class="card"><div class="label">订单盈利率</div><div class="num a" data-metric="profit_pct"></div><div class="sub selection-due-note"></div></article>
  <article class="card"><div class="label">订单逾期率</div><div class="num p" data-metric="overdue_pct"></div><div class="sub selection-due-note"></div></article>
</section>
<div class="grid">
  <div class="card chart"><h3>累计提单人次与提单率</h3><p id="selection-first-note"></p><div class="box"><canvas id="selection_c1"></canvas></div></div>
  <div class="card chart"><h3>每日新增首次提单</h3><p>每批次各记首次提单，跨批次可重复</p><div class="box"><canvas id="selection_c2"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>每日提单人次</h3><p>每批次内当日提单用户去重，跨批次累计</p><div class="box"><canvas id="selection_c3"></canvas></div></div>
  <div class="card chart"><h3>每日放款单量与累计</h3><p>按提单归属批次统计放款订单</p><div class="box"><canvas id="selection_c4"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>按到期日的盈利率</h3><p>当天到期单 vs 累计到期单，按放款本金加权</p><div class="box"><canvas id="selection_c5"></canvas></div></div>
  <div class="card chart"><h3>按到期日的逾期率</h3><p>当天到期单 vs 累计到期单，逾期单量／到期单量</p><div class="box"><canvas id="selection_c6"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart"><h3>转化结构</h3><p>已提单 vs 尚未提单的召回人次</p><div class="box pie"><canvas id="selection_c7"></canvas></div></div>
  <div class="card chart"><h3>本周 vs 累计</h3><p>已选批次的提单人次与放款单量</p><div class="box"><canvas id="selection_c8"></canvas></div></div>
</div>
<div class="grid" style="margin-top:14px">
  <div class="card chart" id="selection-strategy-card"><h3>分层 strat 提单率</h3><p>召回人次柱 + 提单率折线</p><div class="box"><canvas id="selection_c9"></canvas></div></div>
  <div class="card chart"><h3>流失天数提单率</h3><p>7–15 / 16–30 / 31–60 / 61–90 / 91–180 / 180d+</p><div class="box"><canvas id="selection_c10"></canvas></div></div>
</div>
</div>
"""


def monthly_selection_js():
    return r"""
function rounded(value) { return Math.round((value + Number.EPSILON) * 100) / 100; }
function calendar(start, end) {
  const result = [];
  const day = new Date(start + 'T00:00:00Z');
  while (day.toISOString().slice(0,10) <= end) {
    result.push(day.toISOString().slice(0,10)); day.setUTCDate(day.getUTCDate()+1);
  }
  return result;
}
function aggregateBatches(slugs) {
  const parts = slugs.map(slug => DATA[slug]);
  if (!parts.length) return null;
  const cutoffs = [...new Set(parts.map(d => d.kpi.as_of))];
  if (cutoffs.length !== 1) throw new Error('批次统计截止日不一致，请刷新后重试。');
  const start = slugs.map(slug => BATCH_META[slug].recall_date).sort()[0];
  const days = calendar(start, cutoffs[0]);
  const k = {as_of:cutoffs[0], recall_date:start, week_start:parts[0].kpi.week_start};
  ['n_user','n_apply','n_apply_week','n_first_week','n_remit','n_remit_week','n_due','n_due_od'].forEach(key => {
    k[key] = parts.reduce((total,d) => total + Number(d.kpi[key] || 0), 0);
  });
  // Never average batch percentages: combine the actual matured-order cash amounts.
  k.due_remit = parts.reduce((total,d) => total + Number(d.kpi.due_remit ?? d.due_daily.reduce((sum,r)=>sum+Number(r.remit||0),0)), 0);
  k.due_repaid = parts.reduce((total,d) => total + Number(d.kpi.due_repaid ?? d.due_daily.reduce((sum,r)=>sum+Number(r.repaid||0),0)), 0);
  k.apply_rate = k.n_user ? rounded(100*k.n_apply/k.n_user) : 0;
  k.profit_pct = k.due_remit ? rounded(100*(k.due_repaid-k.due_remit)/k.due_remit) : null;
  k.overdue_pct = k.n_due ? rounded(100*k.n_due_od/k.n_due) : null;
  function mergeDaily(key, fields) {
    const merged = new Map(days.map(d => [d, Object.fromEntries([['d',d],...fields.map(f=>[f,0])])]));
    parts.forEach(data => (data[key] || []).forEach(row => {
      const target = merged.get(row.d);
      if (target) fields.forEach(field => { target[field] += Number(row[field] || 0); });
    }));
    return [...merged.values()];
  }
  const first = mergeDaily('first_daily',['n']); let firstCum=0;
  first.forEach(row => { row.cum=firstCum+=row.n; row.rate=k.n_user ? rounded(100*firstCum/k.n_user) : 0; });
  const remit = mergeDaily('remit_daily',['n']); let remitCum=0;
  remit.forEach(row => { row.cum=remitCum+=row.n; });
  const due = mergeDaily('due_daily',['n_due','n_od','remit','repaid']);
  let principal=0, repaid=0, dueCount=0, overdueCount=0;
  due.forEach(row => {
    row.profit_pct=row.remit ? rounded(100*(row.repaid-row.remit)/row.remit) : null;
    row.overdue_pct=row.n_due ? rounded(100*row.n_od/row.n_due) : null;
    principal+=row.remit; repaid+=row.repaid; dueCount+=row.n_due; overdueCount+=row.n_od;
    row.cum_profit_pct=principal ? rounded(100*(repaid-principal)/principal) : null;
    row.cum_overdue_pct=dueCount ? rounded(100*overdueCount/dueCount) : null;
  });
  function mergeGroups(key, field) {
    const groups = new Map();
    parts.forEach(data => (data[key] || []).forEach(row => {
      const target = groups.get(row[field]) || {[field]:row[field], n_user:0, n_apply:0};
      target.n_user += Number(row.n_user||0); target.n_apply += Number(row.n_apply||0);
      groups.set(row[field],target);
    }));
    const rows = [...groups.values()];
    rows.forEach(row => { row.pct=row.n_user ? rounded(100*row.n_apply/row.n_user) : 0; });
    return rows;
  }
  const churnOrder=['7-15d','16-30d','31-60d','61-90d','91-180d','180d+'];
  const hideStrategyChart = slugs.some(slug=>BATCH_META[slug].new_recall_only);
  return {kpi:k,first_daily:first,apply_daily:mergeDaily('apply_daily',['n_user','n_order']),
    remit_daily:remit,due_daily:due,
    hide_strategy_chart:hideStrategyChart,
    strat:hideStrategyChart ? [] : mergeGroups('strat','strat').sort((a,b)=>b.n_user-a.n_user || a.strat.localeCompare(b.strat)),
    churn:mergeGroups('churn','bin').sort((a,b)=>churnOrder.indexOf(a.bin)-churnOrder.indexOf(b.bin))};
}
const monthSelections = new Map(MONTHS.map(month => [month.key,new Set(month.slugs)]));
let activeMonth = null, selectionVersion = 0, selectionData = null;
const numberText = value => Number(value||0).toLocaleString('en-US');
const percentText = value => value == null ? '—' : Number(value).toFixed(2)+'%';
function setView(view) {
  document.querySelectorAll('.panel').forEach(panel => panel.classList.toggle('on',panel.id==='p-'+view));
  document.querySelectorAll('.period-tabs button').forEach(button => {
    const selected = view==='cumulative' ? button.dataset.mode==='cumulative' : button.dataset.month===activeMonth;
    button.classList.toggle('on',selected); button.setAttribute('aria-pressed',String(selected));
  });
  document.getElementById('batch-filter').hidden = view==='cumulative';
}
function destroySelectionCharts() {
  document.querySelectorAll('#p-selection canvas').forEach(canvas => { const chart=Chart.getChart(canvas); if(chart) chart.destroy(); });
  document.querySelectorAll('#p-selection .chart-tip').forEach(tip=>tip.remove());
}
function renderSelection() {
  const month=MONTHS.find(month=>month.key===activeMonth), chosen=monthSelections.get(activeMonth);
  const slugs=month.slugs.filter(slug=>chosen.has(slug));
  const version=++selectionVersion;
  destroySelectionCharts();
  document.querySelectorAll('#batch-buttons button').forEach(button=>{
    const selected=chosen.has(button.dataset.batch);
    button.classList.toggle('on',selected);button.setAttribute('aria-pressed',String(selected));
  });
  document.getElementById('selection-count').textContent='已选 '+slugs.length+' / '+month.slugs.length+' 个批次';
  const empty=document.getElementById('selection-empty'), content=document.getElementById('selection-data');
  empty.hidden=slugs.length>0;content.hidden=!slugs.length;
  if(!slugs.length) { selectionData=null;empty.textContent='尚未选择批次，请点击上方批次胶囊，或选择“全选”。';return; }
  try { selectionData=aggregateBatches(slugs); }
  catch(error) { content.hidden=true;empty.hidden=false;empty.textContent=error.message;return; }
  const k=selectionData.kpi;
  document.getElementById('selection-cohort-note').hidden=!selectionData.hide_strategy_chart;
  document.getElementById('selection-strategy-card').hidden=selectionData.hide_strategy_chart;
  document.querySelectorAll('#p-selection [data-metric]').forEach(element=>{
    const key=element.dataset.metric;element.textContent=key.endsWith('_pct') || key==='apply_rate' ? percentText(k[key]) : numberText(k[key]);
  });
  document.getElementById('selection-rate-note').textContent=numberText(k.n_apply)+' 提单人次 / '+numberText(k.n_user)+' 召回人次';
  document.getElementById('selection-first-note').textContent='按各批次首次提单日累计，分母='+numberText(k.n_user)+' 召回人次';
  document.querySelectorAll('.selection-due-note').forEach(element=>{element.textContent=k.n_due ? '到期 '+numberText(k.n_due)+' 单' : '尚无到期订单';});
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(version===selectionVersion && document.getElementById('p-selection').classList.contains('on')) draw('selection');
  }));
}
function showMonth(key) {
  activeMonth=key;setView('selection');
  const month=MONTHS.find(month=>month.key===key), buttons=document.getElementById('batch-buttons');
  document.getElementById('batch-filter-title').textContent=month.label+'召回批次';
  buttons.replaceChildren();
  month.slugs.forEach(slug=>{
    const button=document.createElement('button');button.type='button';button.dataset.batch=slug;
    button.textContent=BATCH_META[slug].label;button.setAttribute('aria-controls','p-selection');
    button.addEventListener('click',()=>{
      const selected=monthSelections.get(activeMonth); selected.has(slug) ? selected.delete(slug) : selected.add(slug);renderSelection();
    });buttons.appendChild(button);
  });
  renderSelection();
}
function showCumulative() {
  ++selectionVersion;setView('cumulative');
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!drawn.cumulative) {draw('cumulative');drawn.cumulative=true;}
    document.querySelectorAll('#p-cumulative canvas').forEach(canvas=>{const chart=Chart.getChart(canvas);if(chart) chart.resize();});
  }));
}
document.querySelectorAll('.period-tabs button').forEach(button=>{
  button.addEventListener('click',()=>button.dataset.mode==='cumulative' ? showCumulative() : showMonth(button.dataset.month));
});
document.getElementById('select-all').addEventListener('click',()=>{
  const month=MONTHS.find(month=>month.key===activeMonth);monthSelections.set(activeMonth,new Set(month.slugs));renderSelection();
});
document.getElementById('clear-selection').addEventListener('click',()=>{monthSelections.set(activeMonth,new Set());renderSelection();});
// Dismiss the chooser without clearing the selected month or batches.
document.addEventListener('pointerdown',event=>{
  const filter=document.getElementById('batch-filter');
  if(!filter.hidden && !filter.contains(event.target)) filter.hidden=true;
},{capture:true});
showCumulative();
"""


def write_hub(items):
    items = sorted(items, key=lambda item: (0 if item[0].get("cumulative") else 1, item[0]["recall_date"]))
    payload = {batch["slug"]: data for batch, data in items}
    generated_at = max((data["kpi"].get("generated_at_beijing", "") for _, data in items), default="")
    cumulative_batch, cumulative_data = next(item for item in items if item[0].get("cumulative"))
    batch_meta = {batch["slug"]: {
                      "label": TAB_LABEL[batch["slug"]] + (" · 新增" if batch.get("new_recall_only") else ""),
                      "recall_date": batch["recall_date"],
                      "new_recall_only": batch.get("new_recall_only", False),
                  }
                  for batch, _ in items if not batch.get("cumulative")}
    months = []
    for batch, _ in items:
        if batch.get("cumulative"):
            continue
        key = batch["recall_date"][:7]
        if not months or months[-1]["key"] != key:
            months.append({"key": key, "label": f"{int(key[:4]) % 100:02d}年{int(key[-2:])}月", "slugs": []})
        months[-1]["slugs"].append(batch["slug"])
    btns = ['<button type="button" data-mode="cumulative" class="on" aria-pressed="true" aria-controls="p-cumulative">累计召回</button>']
    btns += [f'<button type="button" data-mode="month" data-month="{month["key"]}" aria-pressed="false" aria-controls="p-selection">{month["label"]}</button>' for month in months]
    panels = [f'<section class="panel on" id="p-cumulative">{panel_body(cumulative_data, cumulative_batch, "bcumulative_")}</section>',
              f'<section class="panel" id="p-selection">{monthly_panel_body()}</section>']
    monthly_charts = charts_js_for("selection_").replace("人数", "人次").replace("提单用户", "提单人次").replace("名单人次", "召回人次")
    monthly_charts = monthly_charts.replace("(100*v/total).toFixed(2)", "(total ? 100*v/total : 0).toFixed(2)")
    draws = ["if(slug==='cumulative'){\nconst D = DATA.cumulative;\n" + charts_js_for("bcumulative_") + "\n}",
             "if(slug==='selection'){\nconst D = selectionData;\n" + monthly_charts + "\n}"]
    html = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>流失 7 天以上召回 · 看板</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
<style>
:root{{--bg:#071b2f;--card:#0c2944;--line:#2a5c7e;--text:#eff8ff;--muted:#aac5da;--cy:#43c7e7;--gr:#64dcae;--am:#ffc26b;--pk:#f68ab0}}
*{{box-sizing:border-box}}body{{margin:0;background:#06192b;color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}}
.wrap{{max-width:1480px;margin:auto;padding:24px 28px 64px}}
.page-top{{text-align:center}}
.kicker{{color:var(--cy);font-size:12px;letter-spacing:2px;font-weight:700}}
h1{{font-size:24px;margin:8px 0 6px}}
.tabs{{display:flex;flex-wrap:wrap;justify-content:center;gap:7.5px;width:100%;max-width:940px;margin:18px auto 8px}}
.tabs button{{appearance:none;flex:0 0 127.5px;max-width:100%;height:31.5px;min-width:0;border:1px solid var(--line);background:#0c2944;color:var(--text);border-radius:999px;padding:0 9px;font-size:12px;line-height:18px;font-weight:700;cursor:pointer}}
.tabs button:hover{{border-color:var(--cy)}}
.tabs button.on{{background:var(--cy);color:#062033;border-color:var(--cy)}}
.tabs button:focus-visible,.filter-actions button:focus-visible{{outline:2px solid var(--am);outline-offset:3px}}
[hidden]{{display:none!important}}
.batch-filter{{max-width:626.6667px;margin:12px auto 18px;border:1px solid var(--line);border-radius:12px;background:rgba(10,41,68,.55);padding:10px 12px}}
.batch-filter-bar{{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;min-height:22px}}
.batch-filter h2{{font-size:14px;line-height:20px;margin:0}}.selection-count{{color:var(--muted);font-size:12px;margin-left:12px;font-weight:400}}
.batch-tabs{{justify-content:flex-start;margin:6.5px 0 0;max-width:none;gap:6px}}
.batch-tabs button{{flex:0 0 auto;min-width:116px;height:26px;padding:0 15px}}
.filter-actions{{display:flex;gap:6px}}
.filter-actions button{{border:1px solid var(--line);border-radius:999px;color:var(--text);background:transparent;font-size:12px;line-height:18px;height:22px;padding:0 11px;cursor:pointer}}
.filter-actions button:hover{{border-color:var(--cy);color:var(--cy)}}
.empty-state{{text-align:center;margin-top:18px;border:1px dashed var(--line);border-radius:14px;padding:40px 16px;color:var(--muted)}}
.panel{{display:none}}
.panel.on{{display:block}}
.top{{text-align:center;border-bottom:1px solid var(--line);padding:8px 0 16px}}
.meta{{color:var(--muted);font-size:13px;line-height:1.7}}
.kpis{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}}
.card{{background:rgba(10,41,68,.95);border:1px solid var(--line);border-radius:14px;padding:16px}}
.label{{color:var(--muted);font-size:12px}}
.num{{font-size:26px;font-weight:800;margin:6px 0 2px;color:var(--cy);line-height:1.15}}
.num.g{{color:var(--gr)}}.num.a{{color:var(--am)}}.num.p{{color:var(--pk)}}
.sub{{color:var(--muted);font-size:12px}}
.grid{{display:grid;grid-template-columns:1fr 1fr;gap:14px}}
.chart h3{{margin:0 0 4px;font-size:15px}}
.chart p{{margin:0 0 10px;font-size:12px;color:var(--muted)}}
.box{{height:300px;position:relative;overflow:visible}}
.chart-tip{{position:absolute;z-index:20;pointer-events:none;opacity:0;background:#0c2944;border:1px solid #2a5c7e;color:#eff8ff;padding:8px 10px;border-radius:8px;font-size:12px;line-height:1.55;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.35)}}
.chart-tip .t{{color:var(--cy);font-weight:700;margin-bottom:2px}}
@media(max-width:900px){{.kpis,.grid{{grid-template-columns:1fr}}}}
@media(max-width:520px){{.wrap{{padding:20px 16px 48px}}.period-tabs button{{flex:1 1 26%;min-width:80px}}.batch-tabs button{{flex:1 1 40%;min-width:0}}.selection-count{{display:block;margin:5px 0 0}}}}
</style>
</head>
<body>
<main class="wrap">
<div class="page-top">
  <div class="kicker">T7+ RECALL · MULTI-BATCH</div>
  <h1>流失 7 天以上召回 · 看板</h1>
  <p class="meta">统计至业务昨日（CURRENT_DATE-1） · 到期 due_date &lt; CURRENT_DATE · 每天北京时间 17:30 自动更新</p>
  <p class="meta">本次生成（北京）：{generated_at} · 业务时区：America/Belize（UTC−6）</p>
  <nav class="tabs period-tabs" aria-label="召回月份">{"".join(btns)}</nav>
</div>
<section class="batch-filter" id="batch-filter" aria-label="月度召回批次筛选" hidden>
  <div class="batch-filter-bar"><h2><span id="batch-filter-title"></span><span class="selection-count" id="selection-count" aria-live="polite"></span></h2><div class="filter-actions"><button type="button" id="select-all">全选</button><button type="button" id="clear-selection">清空</button></div></div>
  <div class="tabs batch-tabs" id="batch-buttons" role="group" aria-label="选择召回批次"></div>
</section>
{"".join(panels)}
</main>
<script>
const DATA = {json.dumps(payload, ensure_ascii=False)};
const BATCH_META = {json.dumps(batch_meta, ensure_ascii=False)};
const MONTHS = {json.dumps(months, ensure_ascii=False)};
const col = {{cy:'#43c7e7', gr:'#64dcae', am:'#ffc26b', pk:'#f68ab0'}};
Chart.defaults.font.family='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
Chart.defaults.color='#aac5da';
function htmlTip(ctx) {{
  const {{chart, tooltip}} = ctx;
  const wrap = chart.canvas.parentNode;
  let el = wrap.querySelector('.chart-tip');
  if (!el) {{
    el = document.createElement('div');
    el.className = 'chart-tip';
    wrap.appendChild(el);
  }}
  if (!tooltip || tooltip.opacity === 0) {{
    el.style.opacity = '0';
    return;
  }}
  const title = (tooltip.title || []).join(' ');
  const lines = (tooltip.body || []).map(b => (b.lines || []).join(' '));
  el.innerHTML = '<div class="t">' + title + '</div>' + lines.map(l => '<div>' + l + '</div>').join('');
  const w = el.offsetWidth || 180, h = el.offsetHeight || 70;
  let left = tooltip.caretX + 14;
  if (left + w > wrap.clientWidth - 6) left = tooltip.caretX - w - 14;
  if (left < 6) left = 6;
  let top = tooltip.caretY - h - 12;
  if (top < 6) top = tooltip.caretY + 16;
  el.style.left = left + 'px';
  el.style.top = top + 'px';
  el.style.opacity = '1';
}}
function base(y2) {{
  const scales = {{
    x: {{ticks:{{color:'#aac5da', maxRotation:45, autoSkip:true, autoSkipPadding:6}}, grid:{{display:false}}}},
    y: {{type:'linear', position:'left', ticks:{{color:'#aac5da'}}, grid:{{color:'rgba(42,92,126,.25)'}}, beginAtZero:true, grace:'22%'}}
  }};
  if (y2) scales.y2 = {{type:'linear', position:'right', ticks:{{color:'#ffc26b'}}, grid:{{drawOnChartArea:false}}, beginAtZero:true, grace:'22%'}};
  return {{responsive:true, maintainAspectRatio:false, clip:false,
    interaction:{{mode:'index', intersect:false}},
    layout:{{padding:{{top:28,right:48,bottom:8,left:12}}}},
    elements:{{point:{{radius:3, hoverRadius:5, hitRadius:18, borderWidth:1.5, borderColor:'#0c2944'}}}},
    plugins:{{
      legend:{{labels:{{color:'#eff8ff', padding:16}}}},
      tooltip:{{enabled:false, external:htmlTip}}
    }}, scales}};
}}
function line(id, labels, datasets, y2, extraOpt) {{
  const baseOpt = base(y2);
  const opt = Object.assign({{}}, baseOpt, extraOpt || {{}});
  if (extraOpt && extraOpt.plugins) {{
    opt.plugins = Object.assign({{}}, baseOpt.plugins, extraOpt.plugins);
    opt.plugins.tooltip = Object.assign({{enabled:false, external:htmlTip}}, extraOpt.plugins.tooltip || {{}}, {{enabled:false, external:htmlTip}});
  }}
  if (extraOpt && extraOpt.scales) {{
    opt.scales = Object.assign({{}}, baseOpt.scales, extraOpt.scales);
  }}
  opt.clip = false;
  new Chart(document.getElementById(id), {{type:'line', data:{{labels, datasets}}, options:opt}});
}}
function drawRateLabels(chart) {{
  const {{ctx}} = chart;
  chart.data.datasets.forEach((ds,i)=>{{
    if(!String(ds.label).includes('提单率')) return;
    const pts = chart.getDatasetMeta(i).data;
    ctx.save();
    ctx.font='11px sans-serif';
    ctx.fillStyle='#f68ab0';
    ctx.textBaseline='bottom';
    pts.forEach((pt,j)=>{{
      const v=ds.data[j];
      if(v==null) return;
      let dx=0, dy=-16, align='center';
      if(j===0){{ align='left'; dx=10; }}
      else if(j===pts.length-1){{ align='right'; dx=-10; }}
      const prev=pts[j-1], next=pts[j+1];
      if(prev && next && pt.y>=prev.y && pt.y>=next.y) dy=-20;
      ctx.textAlign=align;
      ctx.fillText(Number(v).toFixed(2)+'%', pt.x+dx, pt.y+dy);
    }});
    ctx.restore();
  }});
}}
const drawn = {{}};
function draw(slug) {{
{chr(10).join(draws)}
}}
{monthly_selection_js()}
</script>
</body></html>
"""
    path = HERE / "t7.html"
    path.write_text(html, encoding="utf-8")
    print("HTML", path)


def write_hub_from_disk():
    items = []
    for batch in BATCHES:
        p = HERE / f"t7_{batch['slug']}_dashboard_data.json"
        if not p.exists():
            print("skip hub, missing", p.name, flush=True)
            return
        items.append((batch, json.loads(p.read_text(encoding="utf-8"))))
    for batch, data in items:
        complete_dashboard_series(data)
    write_hub(items)


if __name__ == "__main__":
    by = {b["slug"]: b for b in BATCHES}
    slugs = sys.argv[1:] or [b["slug"] for b in BATCHES]
    for slug in slugs:
        if slug not in by:
            raise SystemExit(f"未知批次 {slug}，可选：{', '.join(by)}")
        batch = by[slug]
        print("batch", slug, batch["table"], batch["recall_date"], flush=True)
        data = fetch(batch)
        json_path = HERE / f"t7_{slug}_dashboard_data.json"
        json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        write_html(data, batch)
        print("kpi", data["kpi"], flush=True)
    write_hub_from_disk()
