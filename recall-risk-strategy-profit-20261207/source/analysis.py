"""Offline recomputation of recall risk x strategy using the original frozen inputs.

No database/network calls and no refresh. Run: python analysis.py
Source paths and SHA256 are in adjacent source_manifest.json. This script reads
private roster/order inputs locally and exports AGGREGATES ONLY. Do not publish
private source files. The independent SQLite SELECT is in statistics.sql.
"""
from collections import Counter,defaultdict
from datetime import date,datetime,timedelta
from decimal import Decimal,getcontext
from pathlib import Path
import gzip,hashlib,json,math,os,sqlite3

getcontext().prec=60
HERE=Path(__file__).resolve().parent
PRIVATE_ROOT=Path(os.environ.get('REPORT_PRIVATE_INPUT_ROOT',HERE/'private_inputs'))
def input_path(path):
    path=Path(path)
    return path if path.is_absolute() else PRIVATE_ROOT/path
RISKS=['low','low1','middle','high','high2','high1','风险缺失']
STRATEGIES=['base','10d','10d+10r','20d','20d+10r','30d','30d+10r','40d']
POLICY_FOCUS={'low','low1','middle'}
MONTH_START=datetime(2026,11,1)
MONTH_END=datetime(2026,12,1)
DUE_CUTOFF=date(2026,12,2)
DECIMAL_FIELDS=['principal','repaid','profit','overdue_principal','overdue_repaid',
                'zero_principal','nonoverdue_principal','nonoverdue_repaid','nonoverdue_profit',
                'positive_overdue_principal','positive_overdue_repaid','positive_overdue_profit']

def sha(path):return hashlib.sha256(input_path(path).read_bytes()).hexdigest()
def load(path):
    path=input_path(path)
    with (gzip.open(path,'rt',encoding='utf-8') if path.suffix=='.gz' else path.open(encoding='utf-8')) as f:
        return json.load(f)
def save(name,value):
    (HERE/name).write_text(json.dumps(value,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf-8')
def dec(value):return Decimal(str(value))
def ratio(n,d):return float(dec(n)/dec(d)) if d else None
def norm_strategy(value):
    return 'base' if value is None or str(value).strip().lower() in ('','null','none','base') else str(value).strip()
def norm_risk(value):
    text='' if value is None else str(value).strip().lower()
    return '风险缺失' if text in ('','null','none','风险等级缺失') else text
def uid(value):
    n=dec(value)
    assert n.is_finite() and n==n.to_integral_value() and 0<n<=9223372036854775807
    return int(n)
def moment(value):return datetime.fromisoformat(str(value))
def wilson(k,n):
    if not n:return [None,None]
    z=1.959963984540054;p=k/n;d=1+z*z/n
    mid=(p+z*z/(2*n))/d
    half=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d
    return [max(0,mid-half),min(1,mid+half)]
def cent(value):
    n=dec(value)*100
    assert n==n.to_integral_value(),'Frozen money has more than two decimals'
    return int(n)

def main():
    manifest=load(HERE/'source_manifest.json')
    assert manifest['mode']=='offline_frozen_recompute'
    for source in manifest['sources']:
        assert sha(source['path'])==source['sha256'],'Frozen source SHA256 mismatch: '+source['role']
    cohort=[];member_keys=set();raw_risk_strategy=Counter();roster_qa=[]
    for source in manifest['rosters']:
        count=0;seen={};duplicates=0
        with gzip.open(input_path(source['path']),'rt',encoding='utf-8') as f:
            for line in f:
                if not line.strip():continue
                raw=json.loads(line);user=uid(raw['churn_user_id'])
                risk=norm_risk(raw.get('prod_risk_level'));strategy=norm_strategy(raw.get('strat'))
                key=(source['family'],source['batch'],user)
                assigned=(risk,strategy)
                if user in seen:
                    assert seen[user]==assigned,'Conflicting same-batch user labels'
                    duplicates+=1;continue
                seen[user]=assigned
                assert key not in member_keys
                member_keys.add(key);count+=1
                value=raw.get('strat')
                raw_kind='SQL_NULL' if value is None else 'blank' if not str(value).strip() else 'literal_null' if str(value).strip().lower() in ('null','none') else 'base' if str(value).strip().lower()=='base' else 'named_policy'
                raw_risk_strategy[(risk,raw_kind)]+=1
                cohort.append({'user_id':user,'family':source['family'],'batch':source['batch'],
                               'recall_date':source['recall_date'],'risk_level':risk,'strat':strategy,
                               'raw_strategy_kind':raw_kind,'key':key,'T':moment(source['recall_date'])})
        assert count==source['expected_rows']
        roster_qa.append({'family':source['family'],'batch':source['batch'],'members':count,
                          'duplicate_identical_members_removed':duplicates,'conflicting_labels':0})
    assert len(cohort)==56905 and len(member_keys)==56905
    # Cross-check raw roster identities/labels against the old report's private
    # member input. Old aggregate results are NEVER used as calculation inputs.
    frozen_members=load(manifest['paths']['old_member_input'])
    old_members={(r['family'],r['batch'],uid(r['user_id'])):r for r in frozen_members}
    assert set(old_members)==member_keys
    assert all(norm_risk(old_members[c['key']]['risk_level'])==c['risk_level'] and
               norm_strategy(old_members[c['key']]['strat'])==c['strat'] for c in cohort)
    applications=load(manifest['paths']['applications'])
    by_user=defaultdict(list);application_index={}
    for a in applications:
        serial=uid(a['serial_id']);user=uid(a['user_id'])
        assert serial not in application_index,'Duplicate/conflicting application order'
        a={**a,'serial_id':serial,'user_id':user,'A':moment(a['apply_time'])}
        application_index[serial]=a;by_user[user].append(a)
    assert len(applications)==2661
    finance_rows=load(manifest['paths']['financial_orders'])
    finance={uid(r['serial_id']):r for r in finance_rows}
    assert len(finance)==len(finance_rows)==21230
    types={uid(r['serial_id']):r['recycle_type'] for r in load(manifest['paths']['recycle_types'])}
    assert set(types)==set(finance)
    for serial,f in finance.items():
        assert f['is_remit']==1 and dec(f['remit_amt'])>0 and f['repaid_amt'] is not None
        assert MONTH_START<=moment(f['apply_time'])<MONTH_END
        assert MONTH_START<=moment(f['remit_time'])<MONTH_END
        assert date(2000,1,1)<date.fromisoformat(f['due_date'])<=DUE_CUTOFF
        assert f['loan_status_code'] in (7,8)
        f['recycle_type']=types[serial]
    first={};first_nov={};qualified={};all_window_orders=Counter();month_first_replacements=0
    for c in cohort:
        eligible=[a for a in by_user[c['user_id']] if c['T']<=a['A']<c['T']+timedelta(days=3)]
        key=c['key'];all_window_orders[key]=len(eligible)
        if not eligible:continue
        a=min(eligible,key=lambda a:(a['A'],a['serial_id']))
        first[key]=a
        if not MONTH_START<=a['A']<MONTH_END:
            month_first_replacements+=any(MONTH_START<=x['A']<MONTH_END for x in eligible)
            continue
        first_nov[key]=a
        f=finance.get(a['serial_id'])
        if f is None:continue
        assert uid(f['user_id'])==c['user_id'] and moment(f['apply_time'])==a['A']
        qualified[key]=dict(f)
    serial_members=defaultdict(list)
    for k,f in qualified.items():serial_members[uid(f['serial_id'])].append(k)
    conflicts=[keys for keys in serial_members.values() if len(keys)>1]
    assert not conflicts,'Financial order has multiple recall memberships; original rule requires audit, not silent relabeling'
    assert len(qualified)==len(serial_members)==335
    # Compare to the old private chosen-order identity only, never its aggregates.
    old_finance=load(manifest['paths']['old_qualified_identity'])
    assert set(serial_members)=={uid(r['serial_id']) for r in old_finance}
    for r in old_finance:
        k=(r['family'],r['batch'],uid(r['user_id']))
        assert k in qualified
        assert norm_risk(r['risk_level'])==next(c['risk_level'] for c in cohort if c['key']==k)
        assert norm_strategy(r['strat'])==next(c['strat'] for c in cohort if c['key']==k)

    def financial_stats(records):
        rows=list({uid(r['serial_id']):r for r in records}.values())
        overdue=[r for r in rows if r['loan_status_code']==8]
        zero=[r for r in rows if dec(r['repaid_amt'])==0]
        positive=[r for r in overdue if dec(r['repaid_amt'])>0]
        nonoverdue=[r for r in rows if r['loan_status_code']!=8]
        assert all(r['loan_status_code']==8 for r in zero)
        def sums(rs):
            p=sum((dec(r['remit_amt']) for r in rs),Decimal(0))
            cash=sum((dec(r['repaid_amt']) for r in rs),Decimal(0))
            return p,cash,cash-p
        p,cash,profit=sums(rows);op,oc,_=sums(overdue);zp,_,_=sums(zero)
        np,nc,nprofit=sums(nonoverdue);pp,pc,pprofit=sums(positive)
        assert profit==nprofit+pprofit-zp
        return {'due_orders':len(rows),'due_users':len({uid(r['user_id']) for r in rows}),
                'principal':str(p),'repaid':str(cash),'profit':str(profit),'profit_rate':ratio(profit,p),
                'overdue_orders':len(overdue),'overdue_users':len({uid(r['user_id']) for r in overdue}),
                'overdue_rate':ratio(len(overdue),len(rows)),'overdue_rate_wilson95':wilson(len(overdue),len(rows)),
                'overdue_principal':str(op),'overdue_repaid':str(oc),'overdue_recovery':ratio(oc,op),
                'zero_cash_orders':len(zero),'zero_principal':str(zp),
                'zero_order_rate':ratio(len(zero),len(rows)),'zero_principal_share':ratio(zp,p),
                'zero_share_of_overdue_orders':ratio(len(zero),len(overdue)),
                'zero_share_of_overdue_principal':ratio(zp,op),
                'nonoverdue_orders':len(nonoverdue),'nonoverdue_principal':str(np),
                'nonoverdue_repaid':str(nc),'nonoverdue_profit':str(nprofit),
                'positive_overdue_orders':len(positive),'positive_overdue_principal':str(pp),
                'positive_overdue_repaid':str(pc),'positive_overdue_profit':str(pprofit),
                'small_due_sample':0<len(rows)<30,'loan_type_counts':dict(Counter(r['loan_type'] for r in rows)),
                'recycle_type_counts':dict(Counter(str(r['recycle_type']) for r in rows))}
    def summarize(members):
        keys={c['key'] for c in members};users={c['user_id'] for c in members}
        all_keys=keys&first.keys();nov_keys=keys&first_nov.keys();due_keys=keys&qualified.keys()
        fu={first[k]['user_id'] for k in all_keys};nu={first_nov[k]['user_id'] for k in nov_keys}
        out=financial_stats(qualified[k] for k in due_keys)
        out.update(recall_users=len(users),recall_user_batches=len(keys),
                   full3_first_users=len(fu),full3_first_user_batches=len(all_keys),full3_first_rate=ratio(len(fu),len(users)),
                   nov_first_users=len(nu),nov_first_user_batches=len(nov_keys),nov_first_rate=ratio(len(nu),len(users)))
        return out
    scopes=defaultdict(list)
    scope_fields={
        'overall':(), 'by_risk':('risk_level',),'by_strategy':('strat',),
        'risk_strategy':('risk_level','strat'),'by_family':('family',),
        'by_family_risk':('family','risk_level'),'by_family_strategy':('family','strat'),
        'by_family_risk_strategy':('family','risk_level','strat'),
        'by_batch':('family','batch','recall_date'),'by_batch_risk':('family','batch','risk_level'),
        'by_batch_risk_strategy':('family','batch','risk_level','strat')}
    output={}
    for name,fields in scope_fields.items():
        grouped=defaultdict(list)
        for c in cohort:grouped[tuple(c[f] for f in fields)].append(c)
        rows=[]
        for values,members in grouped.items():
            row={**dict(zip(fields,values)),**summarize(members)}
            if 'risk_level' in fields:row['policy_adjustable']=row['risk_level'] in POLICY_FOCUS
            rows.append(row)
        def ordering(row):
            risk=row.get('risk_level');strategy=row.get('strat')
            return (row.get('family',''),row.get('batch',''),
                    RISKS.index(risk) if risk in RISKS else 99,
                    STRATEGIES.index(strategy) if strategy in STRATEGIES else 99,strategy or '')
        rows.sort(key=ordering);output[name]=rows[0] if name=='overall' else rows
    overall=output['overall']
    # All retained order financials are disjoint by same-batch risk/strategy.
    additive=['due_orders','overdue_orders','zero_cash_orders','nonoverdue_orders','positive_overdue_orders']
    checks=[]
    def check(name,ok):checks.append({'check':name,'passed':bool(ok)})
    for field in additive:
        for name in ['by_risk','by_strategy','risk_strategy','by_family','by_family_risk_strategy','by_batch']:
            check(name+'_sum_'+field,sum(r[field] for r in output[name])==overall[field])
    for field in DECIMAL_FIELDS:
        for name in ['by_risk','by_strategy','risk_strategy','by_family','by_family_risk_strategy','by_batch']:
            check(name+'_sum_'+field,sum((dec(r[field]) for r in output[name]),Decimal(0))==dec(overall[field]))
    for row in output['risk_strategy']:
        row['share_of_total_principal']=ratio(row['principal'],overall['principal'])
        row['share_of_total_overdue_orders']=ratio(row['overdue_orders'],overall['overdue_orders'])
        row['share_of_total_zero_principal']=ratio(row['zero_principal'],overall['zero_principal'])
    output['policy_adjustable']=summarize([c for c in cohort if c['risk_level'] in POLICY_FOCUS])
    output['current_no_discount_policy']=summarize([c for c in cohort if c['risk_level'] in ('high','high2')])
    output['market']={label:financial_stats(r for r in finance_rows if r['loan_type']=='reloan' and types[uid(r['serial_id'])]==code)
                      for label,code in [('settled',3),('circular',2)]}
    # Independent local SQLite calculation: integer cents avoid floating money sums.
    db=sqlite3.connect(':memory:');db.row_factory=sqlite3.Row
    db.executescript('CREATE TABLE frozen_cohort(user_id INTEGER,family TEXT,batch TEXT,recall_date TEXT,risk_level TEXT,strat TEXT);'
                     'CREATE TABLE frozen_applications(user_id INTEGER,serial_id INTEGER,apply_time TEXT);'
                     'CREATE TABLE frozen_financial(user_id INTEGER,serial_id INTEGER,apply_time TEXT,remit_time TEXT,is_remit INTEGER,due_date TEXT,remit_cents INTEGER,repaid_cents INTEGER,loan_status_code INTEGER);')
    db.executemany('INSERT INTO frozen_cohort VALUES(?,?,?,?,?,?)',[(c['user_id'],c['family'],c['batch'],c['recall_date'],c['risk_level'],c['strat']) for c in cohort])
    db.executemany('INSERT INTO frozen_applications VALUES(?,?,?)',[(a['user_id'],a['serial_id'],a['apply_time']) for a in application_index.values()])
    db.executemany('INSERT INTO frozen_financial VALUES(?,?,?,?,?,?,?,?,?)',[(uid(r['user_id']),uid(r['serial_id']),r['apply_time'],r['remit_time'],r['is_remit'],r['due_date'],cent(r['remit_amt']),cent(r['repaid_amt']),r['loan_status_code']) for r in finance_rows])
    sql_rows=[dict(r) for r in db.execute((HERE/'statistics.sql').read_text(encoding='utf-8'))]
    sql_index={(r['scope'],r['family'],r['batch'],r['risk_level'],r['strat']):r for r in sql_rows}
    for section,rows in output.items():
        if section not in scope_fields:continue
        for r in ([rows] if section=='overall' else rows):
            key=(section,r.get('family',''),r.get('batch',''),r.get('risk_level',''),r.get('strat',''))
            independent=sql_index[key]
            for field in ['recall_users','recall_user_batches','full3_first_users','full3_first_user_batches',
                          'nov_first_users','nov_first_user_batches','due_orders','due_users','overdue_orders','zero_cash_orders']:
                check('sqlite_'+str(key)+'_'+field,r[field]==independent[field])
            for field in ['principal','repaid','profit','overdue_principal','overdue_repaid','zero_principal']:
                check('sqlite_'+str(key)+'_'+field,cent(r[field])==independent[field+'_cents'])
    db.close()
    first_members=defaultdict(list)
    for key,a in first.items():first_members[a['serial_id']].append(key)
    user_risks=defaultdict(set);user_policies=defaultdict(set)
    for c in cohort:user_risks[c['user_id']].add(c['risk_level']);user_policies[c['user_id']].add(c['strat'])
    high_exceptions=[c for c in cohort if c['risk_level'] in ('high','high2') and c['strat']!='base']
    check('no_financial_multiple_memberships',not conflicts)
    check('335_original_financial_orders',overall['due_orders']==335)
    check('no_high_high2_named_policy',len(high_exceptions)==0)
    check('no_month_filter_first_replacement',month_first_replacements==0)
    quality={'passed':all(x['passed'] for x in checks),'check_count':len(checks),
             'failed_checks':[x for x in checks if not x['passed']],
             'cohort_user_batches':len(cohort),'cohort_unique_users':len(user_risks),
             'raw_application_rows':len(applications),'full3_first_user_batches':len(first),
             'nov_first_user_batches':len(first_nov),'qualified_due_first_orders':len(qualified),
             'financial_multi_membership_orders':len(conflicts),
             'all_first_multi_membership_orders':sum(len(v)>1 for v in first_members.values()),
             'cross_batch_risk_multi_label_users':sum(len(v)>1 for v in user_risks.values()),
             'cross_batch_strategy_multi_label_users':sum(len(v)>1 for v in user_policies.values()),
             'raw_high_named_policy_members':len(high_exceptions),
             'all_zero_cash_are_current_overdue':True,'raw_roster_controls':roster_qa,
             'source_hashes_checked':len(manifest['sources'])}
    components=[]
    for section in ['overall','by_risk','risk_strategy','by_family','by_batch']:
        rows=output[section] if isinstance(output[section],list) else [output[section]]
        for r in rows:
            components.append({**{k:r[k] for k in ['risk_level','strat','family','batch'] if k in r},
                               'scope':section,'nonoverdue_profit':r['nonoverdue_profit'],
                               'positive_overdue_profit':r['positive_overdue_profit'],
                               'zero_cash_loss':str(-dec(r['zero_principal'])),'total_profit':r['profit']})
    definitions={
        'scope':'新增及活跃1030/1106/1116/1123共8批，使用原报告全量冻结名单，NULL/空/base合并且全部保留。',
        'first_selection':'每实际批次+用户，召回日起T/T+1/T+2内全部状态申请按apply_time、serial_id取最早；再筛11月申请及11月成功放款、整笔due_date≤12月2日；后续单不补位。',
        'recall_users':'每分组独立按user_id去重；合计独立去重。跨批同用户可跨risk或strat，故组人数不可直接相加，另列人批数。',
        'nov_first_users':'完整3日窗口首单在11月的去重用户数，不要求放款或到期；其/召回用户数为本报告主要提单率。',
        'full3_first_users':'完整3日窗口首提去重用户，包括1030批10月30/31日首提；用于解释跨月差异。',
        'due_orders':'上述11月首提且11月成功放款、due_date≤2026-12-02的整笔订单，serial_id去重，共335笔；保留全部base。',
        'profit_rate':'到期订单Σ(repaid_amt−remit_amt)/Σremit_amt；回款冻结北京2026-12-04 13:29:22.922713，包含当时已记入的累计回款，不扣其他成本。',
        'overdue_rate':'冻结财务快照loan_status_code=8的到期订单数/到期订单数，是当前逾期而非历史曾逾期。',
        'overdue_recovery':'当前逾期订单Σrepaid_amt/Σremit_amt，是累计回款比例，不等于逾期后催收效率。',
        'zero_cash':'单笔订单repaid_amt=0；订单占比/到期订单数，金额占比/到期放款本金；不代表用户生命周期未还过款。',
        'financial_components':'盈利金额=非当前逾期订单盈利＋当前逾期但有回款订单盈利−0回款订单放款本金。',
        'risk':'沿用各实际召回同批名单prod_risk_level，low/low1/middle为政策可调整重点；high/high2按本次业务背景当前不发优惠，名单具名策略例外另核查；风险缺失保留。',
        'strategy':'NULL/空白/文字null/none/base归base是分析标签，不证明实际没有其他红包或触达；具名strat为名单政策，不等于核实实际发券或用券。',
        'sample_limit':'小于30笔到期为小样本提示；所有策略分配是观察性，风险/额度/账期/批次结构可能不同，不能将差异直接当成策略因果。',
        'snapshot_limit':'本次不查询数据库，不刷新财务。名单、申请身份与财务沿原报告各自冻结来源，财务快照不混入12月7日实时结果；旧截止参数不能还原另一物理快照。',
        'funding_layer_limit':'原冻结财务源只覆盖合格已到期放款，未用于推断全部首提中的未到期放款/未放款分层。'}
    result={'title':'召回用户风险与策略盈利诊断','snapshot':manifest['snapshot'],
            'scope':manifest['scope'],**output,'components':components,
            'raw_strategy_by_risk':[{'risk_level':risk,'raw_strategy_kind':kind,'user_batches':count}
                                    for (risk,kind),count in sorted(raw_risk_strategy.items())],
            'quality':quality,'definitions':definitions,'source_manifest_sha256':sha(HERE/'source_manifest.json'),
            'code_sha256':{name:sha(HERE/name) for name in
                           ['analysis.py','statistics.sql','prepare_sources.py','source_extraction_reference.sql']}}
    save('results.json',result);save('validation.json',{'summary':quality,'checks':checks})
    assert quality['passed'],'Do not publish results with failed audit checks'
    print(json.dumps({'stage':'complete','quality':quality,'overall':overall,
                      'by_risk':output['by_risk']},ensure_ascii=False,indent=2))

if __name__=='__main__':main()
