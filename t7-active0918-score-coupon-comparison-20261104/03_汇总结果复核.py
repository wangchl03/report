"""Offline recomputation of the refreshed ten-batch report from aggregate counts."""
import argparse
from datetime import date, timedelta
from decimal import Decimal, localcontext
from pathlib import Path
import json

KEYS = ('0918', '1010', '1016', '1023', '1030', '1106', '1116', '1123', '1130', '1205')
WINDOW_DAYS = (3, 7, 15, 30)
LABELS5 = ('637-1000', '561-636', '518-560', '460-517', '459-')
LABELS3 = ('600-1000', '528-600', '528-')


def verify(source):
    snapshot = source['latest_observation']
    cutoff_stamp = snapshot['complete_data_cutoff_exclusive']
    cutoff = date.fromisoformat(cutoff_stamp[:10])
    assert cutoff_stamp == cutoff.isoformat() + ' 00:00:00'
    batches = source['batches']
    assert len(batches) == len(KEYS)
    assert tuple(b['key'] for b in batches) == KEYS
    assert tuple(b['batch'] for b in batches) == tuple('t7recalllist_active' + k for k in KEYS)
    assert source['timezone'] == 'America/Belize'
    assert snapshot['read_only'] and snapshot['isolation'] == 'REPEATABLE READ'
    assert tuple(snapshot['batches']) == tuple(b['batch'] for b in batches)
    assert cutoff == min(date.fromisoformat(snapshot['snapshot_business'][:10]),
                         max(date.fromisoformat(item['apply_day']) for item in snapshot['source_coverage']))
    checked = 0
    maturity = {}
    for idx, b in enumerate(batches):
        start = date.fromisoformat(b['recall_date'])
        days = [str(day) for day in WINDOW_DAYS if start + timedelta(days=day) <= cutoff]
        assert list(b['windows']) == days, b['key']
        maturity[b['key']] = days
        assert days and start.strftime('%m%d') == b['key']
        assert b['timezone'] == source['timezone']
        assert b['complete_data_cutoff_exclusive'] == cutoff_stamp
        assert b['snapshots_business']['coupon'] == b['snapshots_business']['score'] == snapshot['snapshot_business']
        assert b['score_valid_range_inclusive'] == [0, 3000]
        assert b['score_tie_rule'] == 'score DESC, user_id ASC'
        for day in days:
            window = b['windows'][day]
            assert window['start_inclusive'] == start.isoformat() + ' 00:00:00'
            assert window['end_exclusive'] == (start + timedelta(days=int(day))).isoformat() + ' 00:00:00'
        groups = b['groups']
        expected_labels = LABELS5 if idx < 4 else LABELS3
        assert tuple(g['coupon_label'] for g in groups) == expected_labels
        sizes = [g['users'] for g in groups]
        assert b['group_sizes'] == sizes
        assert all(n > 0 for n in sizes)
        total = sum(sizes)
        assert total == b['score_selected_users'] == b['coupon_selected_users']
        assert b['score_valid_users'] >= total
        assert total + b['invalid_coupon_users'] == b['source_users']
        assert sum(item['users'] for item in b['invalid_coupon_breakdown']) == b['invalid_coupon_users']
        assert b['source_conflict_free'] and b['results_aggregate_only']
        assert len(groups) == len(b['cumulative'])
        assert sorted(b['score_gradient']) == sorted(days)
        for day in days:
            gradient = all(Decimal(a['windows'][day]['score_rate']) > Decimal(z['windows'][day]['score_rate']) for a, z in zip(groups, groups[1:]))
            assert b['score_gradient'][day] == gradient
        for i, g in enumerate(groups):
            assert g['group'] == i+1
            assert g['score_rank_min'] == sum(sizes[:i])+1
            assert g['score_rank_max'] == sum(sizes[:i+1])
            assert Decimal(0) <= Decimal(g['score_min']) <= Decimal(g['score_max']) <= Decimal(3000)
            if i: assert Decimal(groups[i-1]['score_min']) >= Decimal(g['score_max'])
            assert list(g['windows']) == days
            for family in ('coupon', 'score'):
                count = [g['windows'][d][family+'_applicants'] for d in days]
                assert count == sorted(count)
                assert all(isinstance(n, int) and 0<=n<=g['users'] for n in count)
            for day in days:
                w = g['windows'][day]
                with localcontext() as ctx:
                    ctx.prec = 28
                    for family in ('coupon', 'score'):
                        assert Decimal(w[family+'_rate']) == Decimal(w[family+'_applicants'])/g['users']
                        checked += 1
                    assert Decimal(w['difference_pp']) == Decimal(w['score_applicants'] - w['coupon_applicants'])*100/g['users']
        for i, cumul in enumerate(b['cumulative']):
            assert cumul['top_groups'] == i+1
            assert cumul['users'] == sum(sizes[:i+1])
            assert list(cumul['windows']) == days
            for day, w in cumul['windows'].items():
                with localcontext() as ctx:
                    ctx.prec = 28
                    for family in ('coupon','score'):
                        a = sum(g['windows'][day][family+'_applicants'] for g in groups[:i+1])
                        assert w[family+'_applicants'] == a
                        assert Decimal(w[family+'_rate']) == Decimal(a)/cumul['users']
                        checked += 1
                    assert w['additional_observed_applicants'] == w['score_applicants'] - w['coupon_applicants']
                    assert Decimal(w['difference_pp']) == Decimal(w['score_applicants'] - w['coupon_applicants'])*100/cumul['users']
    return {
        'all_passed': True, 'batches': len(KEYS), 'rates_verified': checked,
        'same_readonly_snapshot': snapshot['snapshot_business'], 'cutoff_exclusive': cutoff_stamp,
        'mature_windows_by_batch': maturity, 'database_required': False,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('data', nargs='?', type=Path,
        default=Path(__file__).resolve().parent/'02_对比统计数据.json')
    arg = parser.parse_args()
    print(json.dumps(verify(json.loads(arg.data.read_text())), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
