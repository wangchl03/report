"""Build a self-contained, local HTML report from validated frozen aggregates.

No network/database calls; no private user/order data is copied. Set REPORT_DATA_DIR
when data files are elsewhere. Run python build_report.py --output /path/to/report.
"""
from pathlib import Path
import argparse,csv,hashlib,html,io,json,os,re,shutil,zipfile

HERE=Path(__file__).resolve().parent
DATA=Path(os.environ.get('REPORT_DATA_DIR',HERE.parent/'data' if (HERE.parent/'data/results.json').exists() else HERE))
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def load(path):return json.loads(Path(path).read_text(encoding='utf-8'))
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,default=HERE/'dist');args=parser.parse_args();out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
 r=load(DATA/'results.json');assert r['quality']['passed'] and r['overall']['due_orders']==335
 assert r['snapshot']['finance_refreshed'] is False and r['snapshot']['database_queried'] is False
 for name,digest in r['code_sha256'].items():assert sha(DATA/name)==digest,(name,'source hash mismatch')
 assert sha(DATA/'source_manifest.json')==r['source_manifest_sha256']
 text=json.dumps(r,ensure_ascii=False,allow_nan=False,separators=(',',':'))
 assert not re.search(r'"(?:user_id|serial_id|churn_user_id)"\s*:',text),'Raw identifiers must not be published'
 title_map={'scope':'客群与名单','first_selection':'真实首提先选定','recall_users':'用户去重与人批数','nov_first_users':'主提单人数与提单率','full3_first_users':'完整三日补充指标','due_orders':'到期放款首单','profit_rate':'盈利率','overdue_rate':'逾期率','overdue_recovery':'逾期订单回款率','zero_cash':'0回款订单及本金','financial_components':'盈利额分解','risk':'风险与政策边界','strategy':'策略标签','sample_limit':'小样本与因果边界','snapshot_limit':'冻结财务与来源','funding_layer_limit':'放款分层限制'}
 definitions=''.join(f'<div class="definition"><b>{html.escape(title_map.get(k,k))}</b><p>{html.escape(v)}</p></div>' for k,v in r['definitions'].items())
 code_specs=[('analysis.py',DATA/'analysis.py'),('statistics.sql',DATA/'statistics.sql'),('source_extraction_reference.sql',DATA/'source_extraction_reference.sql'),('prepare_sources.py',DATA/'prepare_sources.py'),('source_manifest.json',DATA/'source_manifest.json'),('README.md',DATA/'README.md'),('build_report.py',HERE/'build_report.py'),('app.js',HERE/'app.js'),('style.css',HERE/'style.css'),('index.template.html',HERE/'index.template.html')]
 source_html=[];catalog=[]
 src=out/'source';src.mkdir(exist_ok=True)
 for name,path in code_specs:
  value=path.read_text(encoding='utf-8');assert '\r' not in value
  # Public code may name identifier fields, but it must not embed individual identifiers or credentials.
  assert not re.search(r'user_id\s*(?:<>|!=|=)\s*\d{6,}',value,re.I)
  assert not re.search(r'(?:password|passwd)\s*=\s*[\'\"][^\'\"\n]+',value,re.I)
  digest=sha(path);catalog.append({'name':name,'sha256':digest,'bytes':path.stat().st_size,'lines':len(value.split('\n'))})
  shutil.copyfile(path,src/name)
  source_html.append(f'<details class="source-file"><summary>{html.escape(name)}　{len(value.splitlines())}行</summary><div class="source-sha">SHA-256 {digest}</div><pre><code>{html.escape(value)}</code></pre></details>')
 replacements={'{{STYLE}}':(HERE/'style.css').read_text(),'{{DEFINITIONS}}':definitions,'{{SOURCE_CODE}}':''.join(source_html),'{{REPORT_DATA}}':text.replace('<','\\u003c').replace('\u2028','\\u2028').replace('\u2029','\\u2029'),'{{APP}}':(HERE/'app.js').read_text()}
 page=(HERE/'index.template.html').read_text()
 for token in replacements:assert token in page
 page=re.sub(r'\{\{(?:STYLE|DEFINITIONS|SOURCE_CODE|REPORT_DATA|APP)\}\}',lambda m:replacements[m.group(0)],page)
 # Tokens inside the displayed source template are escaped code and intentionally stay literal.
 (out/'index.html').write_text(page,encoding='utf-8')
 (out/'data.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');shutil.copyfile(DATA/'results.json',src/'results.json')
 fields=['risk_level','strat','recall_users','recall_user_batches','nov_first_users','nov_first_user_batches','nov_first_rate','full3_first_users','full3_first_rate','due_orders','due_users','principal','repaid','profit','profit_rate','overdue_orders','overdue_rate','overdue_principal','overdue_repaid','overdue_recovery','zero_cash_orders','zero_principal','zero_order_rate','zero_principal_share']
 for name,rows in [('risk_strategy.csv',r['risk_strategy']),('risk.csv',r['by_risk']),('family_risk_strategy.csv',r['by_family_risk_strategy']),('batch.csv',r['by_batch'])]:
  fs=(['family','batch','recall_date'] if name=='batch.csv' else ['family'] if name.startswith('family') else [])+fields
  with (out/name).open('w',encoding='utf-8-sig',newline='') as f:
   writer=csv.DictWriter(f,fieldnames=fs,extrasaction='ignore');writer.writeheader();writer.writerows(rows)
 (out/'source_catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
 readme='''召回风险与策略盈利诊断\n\n打开 index.html 可离线阅读，图表不需要外网。完整明细和代码默认折叠。\n数据仅为冻结样本的聚合，不含用户或订单明细。主提单率=11月三日真实首提去重用户/召回去重用户。\n金额为MXN，盈利额=累计repaid_amt-remit_amt，未扣资金、营销及运营成本。\n本报告不刷新回款：财务冻结北京2026-12-04 13:29:22，整单due_date≤2026-12-02。\n\nsource/ 包含全部离线统计、SQLite勾稽、原提取SQL参考、来源manifest、HTML生成代码及冻结聚合results.json。\n在 source 目录运行 python build_report.py --output ../rebuilt 可重建当前报告，无需网络。\nanalysis.py 的重新统计需要 manifest 指向的私有冻结来源文件；未将私有明细打包。\n原提取SELECT是参数化来源参考，不是在当前数仓恢复历史回款的手段。\n风险/策略组人数独立去重，不能将各组人数相加作为总体人数；335笔财务订单无跨名单重复。\n本样本全部到期首单是结清续贷(recycle_type=3)，主要大盘参照同口径结清续贷。\n'''
 (out/'README.txt').write_text(readme,encoding='utf-8');(src/'report_README.txt').write_text(readme,encoding='utf-8')
 with zipfile.ZipFile(out/'source_code.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
  for path in sorted(src.iterdir()):
   if path.is_file():z.write(path,path.name)
 (HERE/'build_manifest.json').write_text(json.dumps({'output':str(out),'data_sha256':sha(DATA/'results.json'),'index_sha256':sha(out/'index.html'),'source_catalog':catalog,'scope':r['scope'],'snapshot':r['snapshot']},ensure_ascii=False,indent=2)+'\n')
 print(json.dumps({'output':str(out),'index_bytes':(out/'index.html').stat().st_size,'index_sha256':sha(out/'index.html'),'data_sha256':sha(DATA/'results.json'),'source_files':len(catalog)},ensure_ascii=False))
if __name__=='__main__':main()
