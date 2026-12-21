(() => {
'use strict';
const D=window.REPORT_DATA||{};
const $=id=>document.getElementById(id);
const labels={support_score:'探索排序分值',rest_recall_n:'其余客群召回人次',rest_submit_n:'其余客群提单人次',rest_submit_rate:'其余客群提单率',rest_due_orders:'其余客群到期单量',rest_profit_rate:'其余客群盈利率',rest_overdue_rate:'其余客群逾期率',rest_zero_principal_rate:'其余客群0回款本金占比',rate_basis:'频次/比例计算单位',pre_exposure_days:'前窗观察自然日数',post_exposure_days:'后窗观察自然日数',test_label:'实验业务名称',full_d3:'D3观察完整',rate_delta_ci_lo:'提单率差CI下限',rate_delta_ci_hi:'提单率差CI上限',profit_delta_ci_lo:'盈利率差CI下限',profit_delta_ci_hi:'盈利率差CI上限',overdue_delta_ci_lo:'逾期率差CI下限',overdue_delta_ci_hi:'逾期率差CI上限',day:'业务日期',raw_logs:'原始日志量',invalid_time_logs:'时间异常日志量',first_event_time:'首条事件时间',last_event_time:'最后事件时间',complete:'完整窗口人次',null_logs:'缺失日志人次',requested_hours:'请求观察小时数',observed_hours:'实际观察小时数',recall_date:'召回日期',source_rows:'源表行数',within_batch_users:'批内召回人次',invalid_rows:'无效ID行数',date_mismatches:'日期异常行数',missing_source_date_rows:'缺失源召回日期行数',source_logs:'全源日志数',source_users:'全源用户量',business_date:'业务日期',available:'可用',window:'窗口',dimension:'维度',dimension_label:'维度名称',levels:'分组范围',low_level1:'低盈利分组',low_recall_n:'低组召回人次',low_submit_n:'低组提单人次',low_submit_rate:'低组提单率',low_due_orders:'低组到期量',low_profit_rate:'低组盈利率',low_overdue_rate:'低组逾期率',low_zero_principal_rate:'低组0回款本金占比',high_level1:'高盈利分组',high_recall_n:'高组召回人次',high_submit_n:'高组提单人次',high_submit_rate:'高组提单率',high_due_orders:'高组到期量',high_profit_rate:'高组盈利率',high_overdue_rate:'高组逾期率',high_zero_principal_rate:'高组0回款本金占比',profit_gap:'盈利差',overdue_gap:'逾期差',common_n:'共同支持样本',base_n:'base样本',common_cells:'共同支持分层数',common_coverage:'覆盖率',raw_delta:'本策略行为变化',base_pre_rate:'base前窗日均',base_post_rate:'base后窗日均',base_delta:'base行为变化',adjusted_delta:'调整后变化差',base_submit_rate:'base提单率',submit_delta:'转化差',reference_arm:'参考实验组',compare_arm:'对比实验组',reference_n:'参考组人数',compare_n:'对比组人数',reference_due:'参考到期单量',compare_due:'对比到期单量',reference_rate:'参考提单率',compare_rate:'对比提单率',reference_profit:'参考盈利率',compare_profit:'对比盈利率',reference_overdue:'参考逾期率',compare_overdue:'对比逾期率',control_label_confirmed:'对照标签确认',rate_delta:'转化差',profit_delta:'盈利率差',overdue_delta:'逾期率差',rule_id:'候选规则',direction:'调整方向',tier:'证据等级',train_segment_n:'探索客群人次',train_segment_due:'探索到期单量',train_profit_delta:'探索盈利率差',train_overdue_delta:'探索逾期率差',train_submit_delta:'探索提单率差',validation_segment_n:'验证客群人次',validation_segment_due:'验证到期单量',validation_profit_delta:'验证盈利率差',validation_overdue_delta:'验证逾期率差',validation_submit_delta:'验证提单率差',validation_status:'验证结论',validation_profit_ci_lo:'验证盈利率差CI下限',validation_profit_ci_hi:'验证盈利率差CI上限',validation_overdue_ci_lo:'验证逾期率差CI下限',validation_overdue_ci_hi:'验证逾期率差CI上限',item:'核验项',notes:'说明',matched_n:'匹配召回人次',matched_due:'匹配到期单量',total_n:'总样本',target_submit_rate:'目标提单率',target_profit_rate:'目标盈利率',target_overdue_rate:'目标逾期率',base_profit_rate:'base盈利率',base_overdue_rate:'base逾期率',scope:'分析范围',family:'客群',strat:'strat',batch:'批次',period:'观察期',dim1:'维度1',level1:'分组1',dim2:'维度2',level2:'分组2',dim3:'维度3',level3:'分组3',recall_n:'召回人次',submit_n:'提单人次',submit_rate:'提单率',apply_orders:'提单单量',funded_orders:'放款单量',due_orders:'到期单量',due_principal:'到期本金',due_repaid:'到期回款',profit_amt:'盈利额',profit_rate:'盈利率',overdue_n:'逾期单量',overdue_rate:'逾期率',overdue_principal:'逾期本金',overdue_repaid:'逾期回款额',overdue_repay_rate:'逾期回款率',zero_n:'0回款单量',zero_rate:'0回款单量占比',zero_principal:'0回款本金',zero_principal_rate:'0回款本金占比',submit_ci_lo:'提单率95%CI下限',submit_ci_hi:'提单率95%CI上限',overdue_ci_lo:'逾期率95%CI下限',overdue_ci_hi:'逾期率95%CI上限',maturity_rate:'到期成熟率',evidence:'证据/样本支持',cohort:'观察客群',metric:'行为指标',baseline_window:'前置窗口',n:'观察人次',pre_hours:'召回前小时数',post_hours:'召回后小时数',pre_total:'召回前总量',post_total:'召回后总量',pre_rate:'召回前日均',post_rate:'召回后日均',delta_rate:'日均变化',pre_active_n:'前窗发生人数',post_active_n:'后窗发生人数',new_active_n:'新增行为人数',lost_active_n:'行为减少人数',pre_active_rate:'前窗发生率',post_active_rate:'后窗发生率',new_active_rate:'新增行为占比',lost_active_rate:'行为流失占比',test_id:'实验标识',arm:'实验分组',condition:'客群特征条件',action:'策略动作',strategy:'当前策略',comparison:'对照策略',train_n:'探索样本数',validation_n:'验证样本数',validation_due:'验证到期量',conclusion:'验证结论',title:'标题',text:'说明',key:'核验项',value:'核验值',status:'状态',reason:'原因',note:'说明'};
for(const m of D.metrics||[]){if(m.id&&m.label)labels[m.id]=m.label}
const fmtMap=new Map((D.metrics||[]).map(m=>[m.id,m.format]));
const dimLabels=new Map((D.dimensions||[]).map(d=>[d.id,d.label||d.id]));
const nfmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0});
const afmt=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const pctKeys=new Set(['common_coverage','submit_delta','reference_rate','compare_rate','reference_profit','compare_profit','reference_overdue','compare_overdue','rate_delta','profit_delta','overdue_delta','train_profit_delta','train_overdue_delta','train_submit_delta','validation_profit_delta','validation_overdue_delta','validation_submit_delta','validation_profit_ci_lo','validation_profit_ci_hi','validation_overdue_ci_lo','validation_overdue_ci_hi','submit_rate','profit_rate','overdue_rate','overdue_repay_rate','zero_rate','zero_principal_rate','submit_ci_lo','submit_ci_hi','overdue_ci_lo','overdue_ci_hi','maturity_rate','pre_active_rate','post_active_rate','new_active_rate','lost_active_rate']);
const ppKeys=new Set(['rate_delta_ci_lo','rate_delta_ci_hi','profit_delta_ci_lo','profit_delta_ci_hi','overdue_delta_ci_lo','overdue_delta_ci_hi','submit_delta','rate_delta','profit_delta','overdue_delta','profit_gap','overdue_gap','train_profit_delta','train_overdue_delta','train_submit_delta','validation_profit_delta','validation_overdue_delta','validation_submit_delta','validation_profit_ci_lo','validation_profit_ci_hi','validation_overdue_ci_lo','validation_overdue_ci_hi']);
const amountKeys=new Set(['due_principal','due_repaid','profit_amt','overdue_principal','overdue_repaid','zero_principal']);
const textKeys=new Set(['scope','family','strat','batch','period','dim1','level1','dim2','level2','dim3','level3','evidence','cohort','metric','baseline_window','test_id','arm','condition','action','strategy','comparison','conclusion','title','text','key','value','status','reason','note']);
const missing=v=>v===null||v===undefined||v==='';
const num=v=> missing(v)?null:Number(v);
const pct=v=>missing(v)||!Number.isFinite(Number(v))?'—':`${(Number(v)*100).toFixed(2)}%`;
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function pretty(k,v){if(missing(v)) return '—'; if(k==='dim1'||k==='dim2'||k==='dim3')return dimLabels.get(v)||String(v);if(typeof v==='boolean')return v?'是':'否';if(textKeys.has(k)&&!(typeof v==='number'))return String(v);const n=Number(v);if(!Number.isFinite(n))return String(v);const f=fmtMap.get(k)||'';if(ppKeys.has(k))return (n>0?'+':'')+(n*100).toFixed(2)+' pp';if(pctKeys.has(k)||f==='percent'||f==='pct'||/(_rate|_ci_lo|_ci_hi|_share)$/.test(k)&&!['pre_rate','post_rate','delta_rate','base_pre_rate','base_post_rate'].includes(k))return pct(n);if(amountKeys.has(k)||f==='money'||f==='amount'||/_principal|_repaid|_profit_amt/.test(k))return afmt.format(n);if(k==='pre_rate'||k==='post_rate'||k==='delta_rate'||/_hours$/.test(k)||f==='decimal')return afmt.format(n);return Number.isInteger(n)?nfmt.format(n):afmt.format(n);}
const cache=new Map(), loadingSections=new Map();
async function ensureSection(name){const section=D.sections?.[name];if(!section?.file||section.rows?.length)return;if(!loadingSections.has(name))loadingSections.set(name,(async()=>{const response=await fetch(section.file);if(!response.ok)throw new Error('数据加载失败 '+response.status);const payload=await response.json();D.sections[name]={...section,...payload};cache.delete(name)})());await loadingSections.get(name);}
function sectionRows(name){if(cache.has(name))return cache.get(name);const s=D.sections?.[name];if(!s)return [];let rows;if(Array.isArray(s))rows=s;else if(Array.isArray(s.rows)){rows=s.rows.map(r=>Array.isArray(r)?Object.fromEntries((s.headers||[]).map((h,i)=>[h,r[i]])):r)}else rows=[];cache.set(name,rows);return rows;}
const values=(rows,key)=>[...new Set(rows.map(r=>r[key]).filter(v=>!missing(v)))];
const totalLabels=new Set(['合计','全部','整体','总体','all','total','ALL','Total']);
const isTotal=v=>totalLabels.has(String(v));
function allPeriod(rows){const p=values(rows,'period');if(p.length<2)return rows;const total=p.find(isTotal)||p.find(x=>/全量|全期|全部|整段|全期间/.test(String(x)));return total?rows.filter(r=>r.period===total):rows;}
function fillSelect(id,opts,defaultVal,allText){const el=$(id);if(!el)return;let prior=el.value;el.replaceChildren();if(allText){const o=new Option(allText,'*');el.add(o)}for(const opt of opts){const v=typeof opt==='object'?opt.value:String(opt), name=typeof opt==='object'?opt.label:String(opt);el.add(new Option(name,v));}if([...el.options].some(x=>x.value===prior)&&prior)el.value=prior;else if(defaultVal!==undefined&&[...el.options].some(x=>x.value===String(defaultVal)))el.value=String(defaultVal);}
const famSort=a=>a.sort((x,y)=>(isTotal(x)?0:x==='新增'?1:x==='活跃'?2:3)-(isTotal(y)?0:y==='新增'?1:y==='活跃'?2:3)||String(x).localeCompare(String(y),'zh-Hans-CN'));
const stratSort=a=>a.sort((x,y)=>(isTotal(x)?99:['base','10d','10d+10r','20d','20d+10r','30d','30d+10r','40d'].indexOf(x)<0?50:['base','10d','10d+10r','20d','20d+10r','30d','30d+10r','40d'].indexOf(x))-(isTotal(y)?99:['base','10d','10d+10r','20d','20d+10r','30d','30d+10r','40d'].indexOf(y)<0?50:['base','10d','10d+10r','20d','20d+10r','30d','30d+10r','40d'].indexOf(y))||String(x).localeCompare(String(y)));
function getFamily(r){return r.family??r.scope??'整体'}
function familyOptions(rows){return famSort([...new Set(rows.map(getFamily))]);}
function selectFilter(rows,key,val){return val==='*'||missing(val)?rows:rows.filter(r=>String(key==='family'?getFamily(r):r[key])===val);}
function csvFile(name,rows,cols){const quote=x=>`"${String(x??'').replace(/"/g,'""')}"`;const data='\ufeff'+[cols.map(k=>quote(labels[k]||k)).join(','),...rows.map(r=>cols.map(k=>quote(r[k])).join(','))].join('\r\n');const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function metricCols(rows,keys){return keys.filter(k=>rows.some(r=>Object.prototype.hasOwnProperty.call(r,k)));}
function columnKeys(rows){return rows.length?[...new Set(rows.flatMap(r=>Object.keys(r)))]:[];}
function displayVisual(id, rows, options = {}) {
  const host = $(id + 'Visual');
  if (!host) return;
  try {
    window.RecallVisuals?.render(id, rows, {
      ...options, labels, dimensions: D.dimensions || [], pretty, pct,
      formatNumber: nfmt.format.bind(nfmt), sectionData: D.sections
    });
  } catch (error) {
    console.error('图表渲染失败', id, error);
    host.innerHTML = '<p class="note">图表暂不可用，可展开下方明细核验数据。</p>';
  }
}
function visualMessage(id, message) {
  const host = $(id + 'Visual');
  if (host) host.textContent = message;
}
function mountTable(id,rows,columns,opts={}){const host=$(id);if(!host)return;
  const counter = $(id + 'Count');
  if (counter) counter.textContent = nfmt.format(rows.length) + ' 行';
  displayVisual(id, rows, opts);
  host.replaceChildren();if(!rows.length){host.innerHTML='<div class="empty">该筛选范围没有可展示的结果。</div>';return;}const keys=columns?.length?columns:columnKeys(rows);let state={sort:null,desc:false,page:0,size:opts.pageSize||40};let sorted=rows.slice();const wrapper=document.createElement('div');wrapper.className='table-wrap';const table=document.createElement('table');wrapper.append(table);host.append(wrapper);const tools=document.createElement('div');tools.className='table-tools';host.append(tools);
function render(){if(state.sort){const k=state.sort;sorted=rows.slice().sort((a,b)=>{const va=a[k],vb=b[k];if(missing(va))return missing(vb)?0:1;if(missing(vb))return -1;const an=Number(va),bn=Number(vb);const cmp=!textKeys.has(k)&&Number.isFinite(an)&&Number.isFinite(bn)?an-bn:String(va).localeCompare(String(vb),'zh-Hans-CN',{numeric:true});return state.desc?-cmp:cmp;})}else sorted=rows.slice();const pages=Math.max(1,Math.ceil(sorted.length/state.size));state.page=Math.min(state.page,pages-1);const slice=sorted.slice(state.page*state.size,(state.page+1)*state.size);let html='<thead><tr>'+keys.map(k=>`<th class="${textKeys.has(k)?'text-col':''}" data-col="${esc(k)}">${esc(labels[k]||k)}${state.sort===k?(state.desc?' ▼':' ▲'):''}</th>`).join('')+'</tr></thead><tbody>';for(const row of slice){const cls=(isTotal(row.strat)?'totalrow':(row.due_orders!=null&&Number(row.due_orders)<10?'small-sample':''));html+=`<tr class="${cls}">`+keys.map(k=>{const str=pretty(k,row[k]),long=String(str).length>48||['condition','action','conclusion','reason','note','text'].includes(k);let style=(k==='profit_rate'||k==='profit_amt')&&!missing(row[k])?(Number(row[k])<0?' bad':'') :'';return `<td class="${textKeys.has(k)||long?'text-col':''}${long?' long-cell':''}${style}">${esc(str)}</td>`}).join('')+'</tr>';}html+='</tbody>';table.innerHTML=html;table.querySelectorAll('th').forEach(th=>th.onclick=()=>{const k=th.dataset.col;if(state.sort===k)state.desc=!state.desc;else{state.sort=k;state.desc=!textKeys.has(k)}state.page=0;render()});tools.innerHTML=`<span>显示 ${state.page*state.size+1}–${Math.min((state.page+1)*state.size,sorted.length)} / ${nfmt.format(sorted.length)} 行 · 点击列头排序</span><div><button data-a="prev" ${state.page===0?'disabled':''}>上一页</button> <button data-a="next" ${state.page>=pages-1?'disabled':''}>下一页</button> <button data-a="csv">下载当前数据</button></div>`;tools.querySelector('[data-a="prev"]').onclick=()=>{state.page--;render()};tools.querySelector('[data-a="next"]').onclick=()=>{state.page++;render()};tools.querySelector('[data-a="csv"]').onclick=()=>csvFile(opts.name||id,sorted,columnKeys(sorted));}
render();}
function mountFiltered(id,rows,name){const host=$(id);if(!host)return;if(!rows.length){$(id+'Filters')?.replaceChildren();mountTable(id,rows,[]);return}const keys=columnKeys(rows),filterKeys=['family','strat','period','direction','tier','test_id'].filter(k=>keys.includes(k)&&values(rows,k).length>1),combo=keys.includes('dim1')&&values(rows,'dim1').length>1;host.replaceChildren();const filters=document.createElement('div');filters.className='filters';const filterHost=$(id+'Filters')||host;filterHost.replaceChildren(filters);const selects={};for(const k of filterKeys){const label=document.createElement('label');label.className='field';label.append(document.createTextNode(labels[k]||k));const sel=document.createElement('select');const allNames={family:'所有客群',strat:'所有策略',period:'所有观察期',direction:'所有调整方向',tier:'所有证据层级',test_id:'所有实验'};sel.add(new Option(allNames[k]||'全部条件','*'));let opts=values(rows,k).map(String);if(k==='family')opts=famSort(opts);if(k==='strat')opts=stratSort(opts);for(const v of opts)sel.add(new Option(v,v));label.append(sel);filters.append(label);selects[k]=sel;}let comboSel=null;if(combo){const label=document.createElement('label');label.className='field grow';label.append(document.createTextNode('特征组合'));comboSel=document.createElement('select');comboSel.add(new Option('全部特征组合','*'));const unique=new Map();for(const r of rows){const d=[r.dim1,r.dim2,r.dim3].filter(x=>!missing(x));if(d.length)unique.set(JSON.stringify(d),d.map(x=>dimLabels.get(x)||x).join(' × '));}for(const [k,v] of [...unique].sort((a,b)=>a[1].localeCompare(b[1],'zh-Hans-CN')))comboSel.add(new Option(v,k));label.append(comboSel);filters.append(label);}const searchLabel=document.createElement('label');searchLabel.className='field grow';searchLabel.append(document.createTextNode('搜索结果'));const input=document.createElement('input');input.type='search';input.placeholder='搜索批次、客群、策略或特征';searchLabel.append(input);filters.append(searchLabel);const tableHost=host;function update(){let out=rows.filter(r=>filterKeys.every(k=>selects[k].value==='*'||String(r[k])===selects[k].value));if(comboSel&&comboSel.value!=='*')out=out.filter(r=>JSON.stringify([r.dim1,r.dim2,r.dim3].filter(x=>!missing(x)))===comboSel.value);const query=input.value.trim().toLowerCase();if(query)out=out.filter(r=>Object.values(r).some(v=>String(v??'').toLowerCase().includes(query)));mountTable(tableHost.id,out,keys,{name,pageSize:40});}for(const sel of Object.values(selects))sel.onchange=update;if(comboSel)comboSel.onchange=update;input.oninput=update;update();}
const BASIC=['family','strat','recall_n','submit_n','submit_rate','apply_orders','funded_orders','due_orders','profit_rate','overdue_rate','overdue_repay_rate','zero_n','zero_rate','zero_principal','zero_principal_rate'];
const DEEP=['due_principal','due_repaid','profit_amt','overdue_n','overdue_principal','overdue_repaid','maturity_rate','submit_ci_lo','submit_ci_hi','overdue_ci_lo','overdue_ci_hi','evidence'];
const overAll=allPeriod(sectionRows('overview'));
const origFamily=familyOptions(overAll);fillSelect('overviewFamily',origFamily,origFamily.find(isTotal)||origFamily[0]);
let dots=[];let chartRows=[];
function currentOverview(){return selectFilter(overAll,'family',$('overviewFamily')?.value)}
function summaryAggregate(rows){const x=rows.find(r=>isTotal(r.strat));if(x)return x;const s={};for(const k of ['recall_n','submit_n','apply_orders','funded_orders','due_orders','due_principal','due_repaid','overdue_n','overdue_principal','overdue_repaid','zero_n','zero_principal'])s[k]=rows.reduce((t,r)=>t+(Number(r[k])||0),0);const rate=(a,b)=>b?a/b:null;s.submit_rate=rate(s.submit_n,s.recall_n);s.profit_rate=rate(s.due_repaid-s.due_principal,s.due_principal);s.overdue_rate=rate(s.overdue_n,s.due_orders);s.overdue_repay_rate=rate(s.overdue_repaid,s.overdue_principal);s.zero_rate=rate(s.zero_n,s.due_orders);s.zero_principal_rate=rate(s.zero_principal,s.due_principal);return s;}
function completeD3(family) {
  const periods = sectionRows('period').filter(r => r.family === family && isTotal(r.strat) && r.period !== '最新观察期');
  const recall_n = periods.reduce((sum, r) => sum + Number(r.recall_n || 0), 0);
  const submit_n = periods.reduce((sum, r) => sum + Number(r.submit_n || 0), 0);
  return { recall_n, submit_n, submit_rate: recall_n ? submit_n / recall_n : null };
}
function metricCard([name,key,value,sub,tone]) {
  return `<article class="kpi"><p class="klabel">${esc(name)}</p><div class="kvalue ${tone||'neutral'}">${esc(pretty(key,value))}</div><p class="sub">${esc(sub)}</p></article>`;
}
function renderOverview() {
  const rows=currentOverview(), total=summaryAggregate(rows), d3=completeD3($('overviewFamily').value);
  const metrics=[
    ['全期召回人次','recall_n',total.recall_n,'全部已纳入批次','neutral'],
    ['窗口内首提人次','submit_n',total.submit_n,'含1219未满三日的观测值','neutral'],
    ['全期观测提单率','submit_rate',total.submit_rate,'含最新未完整观察批次','neutral'],
    ['完整三日提单率','submit_rate',d3.submit_rate,`${nfmt.format(d3.submit_n)} / ${nfmt.format(d3.recall_n)} 人次 · 0910–1212`,'good'],
    ['去重到期订单','due_orders',total.due_orders,`${pretty('funded_orders',total.funded_orders)} 笔累计放款`,'neutral'],
    ['到期盈利率','profit_rate',total.profit_rate,'到期本金加权','good'],
    ['到期逾期率','overdue_rate',total.overdue_rate,'逾期订单 / 到期订单','bad'],
    ['0回款订单占比','zero_rate',total.zero_rate,`逾期回款率 ${pct(total.overdue_repay_rate)}`,'bad']
  ];
  $('kpis').innerHTML=metrics.map(metricCard).join('');
  mountTable('overviewTable',rows,metricCols(rows,[...BASIC,...DEEP]),{name:'召回策略经营指标',pageSize:25});
  $('downloadOverview').onclick=e=>{e.preventDefault();csvFile('召回策略经营指标',rows,columnKeys(rows))};
  chartRows=rows.filter(r=>!isTotal(r.strat)&&!missing(r.submit_rate)&&!missing(r.profit_rate));
  drawChart();renderBars(chartRows);
}
function drawChart(){const c=$('strategyChart');if(!c)return;const ctx=c.getContext('2d'),rect=c.getBoundingClientRect(),w=Math.max(250,rect.width),h=Math.max(260,rect.height);const ratio=window.devicePixelRatio||1;c.width=Math.floor(w*ratio);c.height=Math.floor(h*ratio);ctx.scale(ratio,ratio);ctx.clearRect(0,0,w,h);const p={l:60,r:21,t:28,b:49};const rows=chartRows;dots=[];if(!rows.length){ctx.fillStyle='#a8b8cb';ctx.font='14px sans-serif';ctx.fillText('该客群暂无可用策略数据',p.l,p.t+15);return;}const xs=rows.map(r=>Number(r.submit_rate)),ys=rows.map(r=>Number(r.profit_rate));const xmin=0,xmax=Math.max(.02,Math.max(...xs)*1.18);const ymin=Math.min(0,Math.min(...ys)*1.17-.005),ymax=Math.max(.05,Math.max(...ys)*1.18);const X=x=>p.l+(x-xmin)/(xmax-xmin)*(w-p.l-p.r),Y=y=>h-p.b-(y-ymin)/(ymax-ymin)*(h-p.t-p.b);ctx.font='11px sans-serif';ctx.textAlign='center';ctx.strokeStyle='#2c435a';ctx.fillStyle='#a8b8cb';for(let i=0;i<=5;i++){const x=xmin+(xmax-xmin)*i/5,y=ymin+(ymax-ymin)*i/5;ctx.beginPath();ctx.moveTo(X(x),p.t);ctx.lineTo(X(x),h-p.b);ctx.stroke();ctx.fillText((x*100).toFixed(1)+'%',X(x),h-p.b+16);ctx.beginPath();ctx.moveTo(p.l,Y(y));ctx.lineTo(w-p.r,Y(y));ctx.stroke();ctx.textAlign='right';ctx.fillText((y*100).toFixed(1)+'%',p.l-8,Y(y)+4);ctx.textAlign='center';}ctx.fillText('全期观测提单率',p.l+(w-p.l-p.r)/2,h-9);ctx.save();ctx.translate(14,p.t+(h-p.t-p.b)/2);ctx.rotate(-Math.PI/2);ctx.fillText('到期盈利率',0,0);ctx.restore();const maxDue=Math.max(1,...rows.map(r=>Number(r.due_orders)||0));for(const r of rows){const x=X(Number(r.submit_rate)),y=Y(Number(r.profit_rate)),rad=5+13*Math.sqrt((Number(r.due_orders)||0)/maxDue);const od=Number(r.overdue_rate);ctx.fillStyle=od<=.25?'#52d9c0':od<=.35?'#efbd6d':'#fc8795';ctx.globalAlpha=.83;ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle='#e4effb';ctx.lineWidth=1.2;ctx.stroke();ctx.font='11px sans-serif';ctx.fillStyle='#e9f1fa';ctx.textAlign='left';let lx=x+rad+4;if(lx+58>w-p.r)lx=x-rad-53;ctx.fillText(String(r.strat),lx,y+4);dots.push({x,y,rad,row:r})}c.onmousemove=e=>{const b=c.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;const dot=dots.find(d=>Math.hypot(d.x-x,d.y-y)<d.rad+6);const tip=$('chartTip');if(!dot){tip.hidden=true;return}const r=dot.row;tip.textContent=`${r.strat}\n提单率 ${pct(r.submit_rate)}\n盈利率 ${pct(r.profit_rate)}\n逾期率 ${pct(r.overdue_rate)}\n到期单量 ${pretty('due_orders',r.due_orders)}`;tip.style.left=`${Math.min(w-160,x+9)}px`;tip.style.top=`${Math.min(h-100,y+9)}px`;tip.hidden=false};c.onmouseleave=()=>{$('chartTip').hidden=true};}
function renderBars(rows) {
  const host=$('strategyBars');
  if(!rows.length){host.innerHTML='<p class="note">暂无数据。</p>';return;}
  const metrics=rows.flatMap(r=>[num(r.profit_rate),num(r.overdue_rate)]).filter(Number.isFinite);
  const min=Math.min(0, Math.floor(Math.min(...metrics)*10)/10);
  const max=Math.max(.1,Math.ceil(Math.max(...metrics)*10)/10);
  const zero=-min/(max-min)*100;
  function track(value, kind) {
    const n=num(value);
    if(n===null||!Number.isFinite(n))return '<div class="bartrack"><span class="bartext">—</span></div>';
    const position=(n-min)/(max-min)*100, left=Math.min(zero,position), width=Math.abs(position-zero);
    return `<div class="bartrack"><span class="bar-zero" style="left:${zero}%"></span><span class="barfill ${kind}" style="left:${left}%;width:${width}%"></span><span class="bartext">${pct(n)}</span></div>`;
  }
  host.innerHTML=`<div class="barrow barhead"><span>策略</span><span>盈利率</span><span>逾期率</span></div>` + rows.map(r=>`<div class="barrow"><span class="barname">${esc(r.strat)}</span>${track(r.profit_rate,r.profit_rate<0?'red':'teal')}${track(r.overdue_rate,'red')}</div>`).join('') + `<p class="note">两组条形共用 ${pct(min)} 至 ${pct(max)} 的比例刻度。</p>`;
}
$('overviewFamily').addEventListener('change',renderOverview);new ResizeObserver(()=>drawChart()).observe($('strategyChart'));renderOverview();
const bRows=sectionRows('batch');mountFiltered('batchTable',bRows,'批次经营数据');
function insightCard(title,body){return `<article class="insight"><h3>${esc(title)}</h3><p>${esc(body)}</p></article>`}
const allHighlights=D.highlights||[];const priority=['统一口径','新增客群','活跃客群','单维探索','双维探索','三维探索','提单客户行为','D0固定','探索规则留出','二次流失状态','score批内','churn_days','历史放款次数','策略之间'];const highlightsOrder=h=>{const i=priority.findIndex(p=>String(h.title||'').includes(p));return i<0?priority.length:i};$('highlights').innerHTML=[...allHighlights].sort((a,b)=>highlightsOrder(a)-highlightsOrder(b)).map(h=>typeof h==='string'?insightCard('分析发现',h):insightCard(h.title||h.name||'分析发现',h.text||h.content||h.note||'')).join('');
let mode='recall',full=false,exploreToken=0;const isSubmitMode=()=>mode.includes('submit');
const dimTuple=r=>[r.dim1,r.dim2,r.dim3].filter(x=>!missing(x));
function comboList(rows){const map=new Map();for(const r of rows){const t=dimTuple(r);if(t.length){const id=JSON.stringify(t);map.set(id,t.map(x=>dimLabels.get(x)||x).join(' × '));}}return [...map].map(([value,label])=>({value,label})).sort((a,b)=>a.label.localeCompare(b.label,'zh-Hans-CN'));}
const comboCache=new Map();
const currentExploreSection=()=>`${mode}_${$('dimensionDepth').value}`;
function exploreRows(){const name=currentExploreSection(),s=D.sections?.[name];if(s?.combo_files){const key=name+'::'+$('dimensionCombo').value;return allPeriod(comboCache.get(key)||[])}return allPeriod(sectionRows(name));}
async function loadExploreCombo(name){const s=D.sections?.[name],value=$('dimensionCombo').value;if(!s?.combo_files)return;const key=name+'::'+value;if(comboCache.has(key))return;const item=s.combo_files.find(c=>c.value===value);if(!item)return;const response=await fetch(item.file);if(!response.ok)throw new Error('交叉数据加载失败 '+response.status);const data=await response.json();const rows=data.rows.map(r=>Array.isArray(r)?Object.fromEntries(data.headers.map((h,i)=>[h,r[i]])):r);if(comboCache.size>12)comboCache.delete(comboCache.keys().next().value);comboCache.set(key,rows);}
function refreshExploreFilters(rows){fillSelect('exploreFamily',familyOptions(rows),familyOptions(rows).find(isTotal)||familyOptions(rows)[0],'所有客群');fillSelect('exploreStrat',stratSort(values(rows,'strat')),undefined,'所有策略');}
async function initExplore(){const token=++exploreToken;const sectionName=currentExploreSection(),s=D.sections?.[sectionName];$('exploreSummary').textContent='正在读取该维度的数据…';visualMessage('exploreTable','正在加载所选组合的图表数据…');$('exploreTable').innerHTML='<div class="empty">正在加载完整聚合数据…</div>';try{if(s?.combo_files){fillSelect('dimensionCombo',s.combo_files.map(c=>({value:c.value,label:c.dims.map(d=>dimLabels.get(d)||d).join(' × ')})).sort((a,b)=>a.label.localeCompare(b.label,'zh-Hans-CN')));await loadExploreCombo(sectionName)}else await ensureSection(sectionName)}catch(e){$('exploreTable').innerHTML=`<div class="empty">${esc(e.message)} 请刷新页面重试。</div>`;visualMessage('exploreTable',e.message+'，请刷新页面重试。');return}if(token!==exploreToken)return;const rows=exploreRows();if(!s?.combo_files)fillSelect('dimensionCombo',comboList(rows));refreshExploreFilters(rows);if(isSubmitMode()){$('minRecall').value='0';$('minRecall').previousSibling.textContent='最小提单人次 ';}else{$('minRecall').value='30';$('minRecall').previousSibling.textContent='最小召回人次 ';}updateExplore();}
async function selectExploreCombo(){const name=currentExploreSection();if(!D.sections?.[name]?.combo_files){updateExplore();return}const token=++exploreToken;visualMessage('exploreTable','正在读取所选特征组合…');$('exploreTable').innerHTML='<div class="empty">正在加载选择的特征组合…</div>';try{await loadExploreCombo(name)}catch(e){$('exploreTable').innerHTML=`<div class="empty">${esc(e.message)}</div>`;visualMessage('exploreTable',e.message);return}if(token!==exploreToken)return;refreshExploreFilters(exploreRows());updateExplore();}

function updateExplore(){const rows=exploreRows(),combo=$('dimensionCombo').value, family=$('exploreFamily').value,strat=$('exploreStrat').value,minN=Number($('minRecall').value)||0,minDue=Number($('minDue').value)||0,search=$('exploreSearch').value.trim().toLowerCase();let filtered=rows.filter(r=>!combo||JSON.stringify(dimTuple(r))===combo);filtered=selectFilter(filtered,'family',family);filtered=selectFilter(filtered,'strat',strat);const rawN=filtered.length;filtered=filtered.filter(r=>(Number(!isSubmitMode()?r.recall_n:r.submit_n)||0)>=minN&&(Number(r.due_orders)||0)>=minDue);if(search)filtered=filtered.filter(r=>[r.strat,getFamily(r),r.level1,r.level2,r.level3,r.evidence].join(' ').toLowerCase().includes(search));$('exploreNote').textContent=mode.startsWith('change')?(!isSubmitMode()?'行为变化是召回后的观察信息，按已提交或窗口截止时点衡量；此处转化差异仅作机制探索，不直接用于召回前策略分配。':'提单行为变化用于已提单订单的盈利与风险解释，行为在提单时点前提取。'):(!isSubmitMode()?'召回时点特征的分组，提单率分母包含未提单召回人次；经营风险统计使用对应的全局去重到期订单。':'提单时点特征仅在已提单订单中观察，因此展示订单盈利风险与人数，未建立完整召回客群分母。');$('exploreSummary').textContent=`共 ${nfmt.format(rawN)} 个分组组合，当前样本筛选后 ${nfmt.format(filtered.length)} 行。样本不足的数据注明证据限制。`;const cols=['family','strat','level1','level2','level3',...(!isSubmitMode()?['recall_n','submit_n','submit_rate']:['submit_n']), 'apply_orders','funded_orders','due_orders','profit_rate','overdue_rate','overdue_repay_rate','zero_rate','zero_principal_rate',...(full?DEEP:['evidence'])].filter(k=>filtered.some(r=>!missing(r[k])));mountTable('exploreTable',filtered,cols,{name:`${!isSubmitMode()?'召回人次':'提单订单'}_特征交叉探索`,mode,depth:$('dimensionDepth').value,combo,family,strat});}
$('modeTabs').querySelectorAll('button').forEach(btn=>btn.onclick=()=>{mode=btn.dataset.mode;$('modeTabs').querySelectorAll('button').forEach(x=>{x.classList.toggle('selected',x===btn);x.setAttribute('aria-selected',String(x===btn))});initExplore()});$('dimensionDepth').onchange=initExplore;$('dimensionCombo').onchange=selectExploreCombo;for(const id of ['exploreFamily','exploreStrat','minRecall','minDue','exploreSearch']){$(id).addEventListener('input',updateExplore)}$('exploreFull').onclick=()=>{full=!full;$('exploreFull').textContent=full?'简洁指标':'显示完整底数';updateExplore()};initExplore();
const dimensions=(D.dimensions||[]).map(d=>({维度:d.label||d.id,类型:d.family,分箱:Array.isArray(d.levels)?d.levels.join('、'):d.levels,说明:d.notes||d.description}));mountTable('dimensionInventory',dimensions,['维度','类型','分箱','说明'],{name:'分析维度说明',pageSize:30});
let behavior=[];async function initBehavior(){visualMessage('behaviorTable','正在读取行为统计…');visualMessage('landmarkTable','正在读取24小时行为地标统计…');try{await Promise.all([ensureSection('behavior'),ensureSection('landmark')]);behavior=sectionRows('behavior');}catch(e){$('behaviorTable').innerHTML=`<div class="empty">${esc(e.message)}</div>`;visualMessage('behaviorTable',e.message);return}const bFam=familyOptions(behavior);fillSelect('behaviorFamily',bFam,bFam.find(isTotal)||bFam[0]);fillSelect('behaviorStrat',stratSort(values(behavior,'strat')),values(behavior,'strat').find(isTotal)||values(behavior,'strat')[0],'所有策略');fillSelect('behaviorCohort',values(behavior,'cohort'),values(behavior,'cohort').find(isTotal)||values(behavior,'cohort')[0],'所有观察客群');fillSelect('behaviorPeriod',values(behavior,'period'),values(behavior,'period').find(x=>String(x).includes('完整三日'))||values(behavior,'period')[0]);fillSelect('behaviorWindow',values(behavior,'baseline_window'),values(behavior,'baseline_window').find(x=>String(x).includes('3'))||values(behavior,'baseline_window')[0]);renderBehavior();}
function renderBehavior(){let rows=behavior;for(const [key,id]of [['family','behaviorFamily'],['strat','behaviorStrat'],['cohort','behaviorCohort'],['period','behaviorPeriod'],['baseline_window','behaviorWindow']])rows=selectFilter(rows,key,$(id).value);const cards=rows.filter(r=>r.metric&&!missing(r.pre_rate)&&!missing(r.post_rate)).slice(0,12);$('behaviorCards').innerHTML=cards.map(r=>`<article class="behavior-card"><div class="name">${esc(r.metric)} ${esc(r.strat)} · ${esc(r.cohort)}</div><div class="metric-pair"><span>${r.rate_basis?.includes('比例')?pct(r.pre_rate):pretty('pre_rate',r.pre_rate)}</span><span>→</span><span class="${Number(r.delta_rate)>=0?'good':'bad'}">${r.rate_basis?.includes('比例')?pct(r.post_rate):pretty('post_rate',r.post_rate)}</span></div><p class="sub">${esc(r.rate_basis||'每24小时次数')} · 召回前 → 召回后 · ${pretty('n',r.n)} 人次</p></article>`).join('');mountTable('behaviorTable',rows,metricCols(rows,['family','strat','period','cohort','metric','baseline_window','n','submit_n','pre_hours','post_hours','pre_exposure_days','post_exposure_days','rate_basis','pre_total','post_total','pre_rate','post_rate','delta_rate','pre_active_rate','post_active_rate','new_active_rate','lost_active_rate','pre_active_n','post_active_n','evidence']),{name:'召回前后行为变化',pageSize:40});const land=selectFilter(selectFilter(sectionRows('landmark'),'family',$('behaviorFamily').value),'strat',$('behaviorStrat').value);mountFiltered('landmarkTable',land,'24小时行为地标验证');}
for(const id of ['behaviorFamily','behaviorStrat','behaviorCohort','behaviorPeriod','behaviorWindow'])$(id).onchange=renderBehavior;initBehavior();
for(const [name,id] of [['risk_sensitivity','maturitySensitivityTable'],['dimension_highlights','dimensionHighlightsTable'],['cross_findings','crossFindingsTable'],['experiment','experimentTable'],['experiment_comparison','experimentComparisonTable'],['period','periodTable'],['strategy_compare','strategyCompareTable'],['behavior_standardized','behaviorStandardizedTable'],['validation','validationTable'],['recommendations','recommendationTable'],['quality','qualityTable'],['roster_batch_audit','rosterAuditTable'],['behavior_source_coverage','behaviorSourceCoverageTable'],['behavior_window_coverage','behaviorWindowCoverageTable']]){const load=async()=>{try{await ensureSection(name);const rows=sectionRows(name);if(['quality','roster_batch_audit','behavior_source_coverage','behavior_window_coverage'].includes(name))mountTable(id,rows,columnKeys(rows),{name:'质量核验',pageSize:60});else mountFiltered(id,rows,name)}catch(e){$(id).innerHTML=`<div class="empty">${esc(e.message)}</div>`;visualMessage(id,e.message)}};
if(D.sections?.[name]?.file&&!D.sections[name].rows?.length){
  $(id).innerHTML='<div class="empty">正在读取完整数据…</div>';
  visualMessage(id,'滚动至此加载完整统计数据…');
  const lazy=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){lazy.disconnect();load()}},{rootMargin:'350px'});
  lazy.observe($(id+'Visual')||$(id));
}else load()}

const recs=sectionRows('recommendations');$('recommendationCards').innerHTML=recs.slice(0,9).map(r=>insightCard(r.action||r.condition||r.title||'策略候选',r.condition&&r.action?`${r.condition}\n${r.conclusion||r.evidence||''}`:r.text||r.conclusion||r.evidence||'')).join('');
const meta=D.meta||{};const stamp=meta.cutoff_beijing||meta.snapshot_beijing||meta.cutoff?.beijing||meta.snapshot?.beijing||meta.cutoff||'';$('snapshot').innerHTML=[`北京时间快照 ${String(stamp).replace(/\.\d+$/,'')}`,`业务时区 ${meta.timezone||'America/Belize'}`,`实际召回批次 ${meta.batch_count||27}`,`到期截至 ${meta.maturity_cutoff||meta.due_cutoff||'快照日前一日'}`].map(t=>`<span class="pill">${esc(t)}</span>`).join('');
const methods=D.method||D.methods||[];$('methodNotes').innerHTML=(Array.isArray(methods)?methods:Object.entries(methods).map(([title,text])=>({title,text}))).map((m,i)=>typeof m==='string'?`<div class="definition"><b>口径 ${i+1}</b><p>${esc(m)}</p></div>`:`<div class="definition"><b>${esc(m.title||m.name||m.label||'统计口径')}</b><p>${esc(m.text||m.content||m.description||m.note||JSON.stringify(m))}</p></div>`).join('');
const codeFiles=D.code_catalog||[];const defaultFiles=[['analysis.py','聚合统计与交叉验证'],['base_extract.py','批次与订单取数'],['behavior_extract.py','行为特征统计']];$('codeList').innerHTML=(codeFiles.length?codeFiles:defaultFiles.map(([file,description])=>({file,description}))).map(c=>`<div class="definition"><b>${esc(c.file||c.name||'统计代码')}</b><p>${esc(c.description||'完整统计源码包含在ZIP中。')}</p></div>`).join('');
function renderFindings() {
  const groups=window.RECALL_FINDINGS||{};
  for(const [key,items] of Object.entries(groups)){
    const host=$('findings-'+key);
    if(!host||!Array.isArray(items))continue;
    host.innerHTML=items.map(item=>{
      const tone=['good','warn','neutral'].includes(item.tone)?item.tone:'neutral';
      return `<article class="finding ${tone}"><h3>${esc(item.title)}</h3>${item.metric?`<div class="finding-metric">${esc(item.metric)}</div>`:''}<p>${esc(item.body)}</p>${item.details?`<p class="finding-details">${esc(Array.isArray(item.details)?item.details.join(' · '):item.details)}</p>`:''}</article>`;
    }).join('');
  }
  const overall=overAll.find(r=>isTotal(r.family)&&isTotal(r.strat));
  const d3=completeD3('全部');
  if(overall){
    $('executiveMetrics').innerHTML=[
      ['总体召回规模','recall_n',overall.recall_n,'冻结快照 · 计人次','neutral'],
      ['完整三日提单率','submit_rate',d3.submit_rate,`${nfmt.format(d3.submit_n)} / ${nfmt.format(d3.recall_n)} 人次`,'good'],
      ['到期本金加权盈利率','profit_rate',overall.profit_rate,`${nfmt.format(overall.due_orders)} 笔到期订单`,'good'],
      ['到期逾期率','overdue_rate',overall.overdue_rate,`${nfmt.format(overall.overdue_n)} 笔逾期`,'bad']
    ].map(metricCard).join('');
  }
}
renderFindings();
const sqlGuide=window.RECALL_SQL_GUIDE||{};
const guideHost=$('sqlGuide');
function guideItems(items){
  return (items||[]).map(item=>`<article class="definition"><b>${esc(item.title)}</b><p>${esc(item.body)}</p></article>`).join('');
}
if(guideHost){
  const guideSections=[];
  if(sqlGuide.verification){
    const v=sqlGuide.verification;
    guideSections.push(`<div class="verification-strip"><div class="verification-main"><span>聚合表逐表核验</span><strong>${esc(v.tables)}</strong></div><div class="verification-main"><span>复现统计行数</span><strong>${esc(v.rows)}</strong></div><div class="verification-copy"><h4>${esc(v.title)}</h4><p>${esc(v.detail)}</p></div></div>`);
  }
  if(sqlGuide.steps?.length)guideSections.push(`<h4>复现步骤</h4><div class="definitions">${guideItems(sqlGuide.steps)}</div>`);
  if(sqlGuide.coverage?.length)guideSections.push(`<h4>报告章节复现范围</h4><div class="definitions">${guideItems(sqlGuide.coverage)}</div>`);
  if(sqlGuide.queries?.length)guideSections.push(`<h4>关键 SQL 查询示例</h4>${sqlGuide.queries.map(query=>`<details class="data-detail"><summary>${esc(query.title)}</summary><pre class="sql-code"><code>${esc(query.code)}</code></pre></details>`).join('')}`);
  guideHost.innerHTML=guideSections.join('');
}
const postgresSourceDetail=$('postgresSourceDetail');
const copySource=$('copyPostgresSource');
let postgresText='';
let sourceLoading=false;
postgresSourceDetail?.addEventListener('toggle', async () => {
  if(!postgresSourceDetail.open||postgresText||sourceLoading)return;
  sourceLoading=true;
  $('postgresSource').textContent='正在读取 PostgreSQL 代码…';
  try {
    const response=await fetch('postgresql_reproduction.sql');
    if(!response.ok)throw new Error('HTTP '+response.status);
    postgresText=await response.text();
    $('postgresSource').textContent=postgresText;
    copySource.disabled=false;
  } catch(error) {
    $('postgresSource').textContent='读取失败，可通过下载链接查看代码。';
  } finally {sourceLoading=false;}
});
copySource?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(postgresText);
    copySource.textContent='已复制 SQL';
  } catch(error) {copySource.textContent='请通过下载获取 SQL';}
  setTimeout(()=>{copySource.textContent='复制完整 SQL';},2500);
});
const navLinks=[...document.querySelectorAll('.nav a')];const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting)navLinks.forEach(a=>a.classList.toggle('active',a.hash===`#${entry.target.id}`))},{rootMargin:'-10% 0px -70% 0px'});document.querySelectorAll('main>section').forEach(x=>observer.observe(x));
if(!overAll.length)console.warn('Report overview data unavailable');
})();
