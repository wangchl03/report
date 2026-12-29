const get = (id) => document.getElementById(id);
const english = {
  'Kaby 长流失用户经营看板':'Kaby Long-Inactive Customer Dashboard',
  '长流失用户经营看板':'Long-Inactive Customer Dashboard',
  'Kaby 经营':'Kaby Operations',
  '看板目录':'Dashboard navigation',
  '效果总览':'Overview',
  '用户明细':'Customer details',
  '每日 16:30 北京时间':'Updates daily at 16:30 Beijing time',
  '界面语言':'Language',
  '页面主题':'Theme',
  '字体大小':'Text size',
  '缩小字号':'Decrease text size',
  '放大字号':'Increase text size',
  '字号 {0}%':'Text size {0}%',
  '中文':'Chinese',
  '深色':'Dark',
  '浅色':'Light',
  '复制共享链接':'Copy share link',
  '使用经营团队分享的完整链接，或输入访问密钥。':'Open the full link from your operations team or enter an access key.',
  '访问密钥':'Access key',
  '打开看板':'Open dashboard',
  '召回批次':'Recall batch',
  '实验分组':'Experiment group',
  '全部':'All',
  '实验组':'Treatment',
  '对照组':'Control',
  '未分组':'Unassigned',
  '观察窗口内的行为':'Activity during the observation window',
  '当前筛选用户，按各指标独立去重':'Each metric counts unique customers in the filtered group.',
  '第几次召回开始转化':'First conversion by recall attempt',
  '累计批次内同一用户的首次行为':'First recorded activity across all recall batches.',
  '召回次数':'Recall attempt',
  '召回用户':'Recalled customers',
  '首次活跃':'First activity',
  '首次提单':'First application',
  '经营筛选':'Filters',
  '选好条件后点「确定」，各项条件取交集。':'Select your filters, then click Apply. Customers must match every selected filter.',
  '确定':'Apply',
  '条件已修改，待确定':'Filter changes ready to apply',
  '请先点「确定」再导出。':'Click Apply before exporting.',
  '清空筛选':'Clear filters',
  '常用筛选':'Quick filters',
  '不限行为':'Any activity',
  '已活跃 · 未提单':'Active · No application',
  '有核心行为 · 未提单':'Key action · No application',
  '点击确认 · 未提单':'Tapped confirm · No application',
  '未活跃 · 待复召':'Inactive · Follow up',
  '行为与获额筛选':'Activity and credit filters',
  '导出筛选名单':'Export filtered list',
  '用户明细表，可横向滚动':'Customer table, scroll horizontally',
  '上一页':'Previous',
  '下一页':'Next',
  '统计口径与数据进度':'Definitions and data coverage',
  '首批自 2026 年 12 月 26 日 00:00 起，按 Kaby 业务时间观察。同一用户在同一批次只记一次，同一用户再次召回后开启新的观察窗口。不同筛选项取交集，任一核心行为为切换期次、调整金额、查看还款计划三项取并集。':'The first observation window starts on Dec 26, 2026 at 00:00 Kaby time. Each customer is counted once per batch. A new recall starts a new observation window. Filters are combined with AND. Any key action means changing the term, adjusting the amount, or viewing the repayment plan.',
  'APP 活跃天数按新旧埋点合并、按自然日去重。主动获额及获额通过来自获额表，通过按 is_pass1 = 1。提单来自订单表的提单时间，点击确认单独统计。触达名单匹配指已列入该批触达名单。':'Active days combine legacy and current app events, with one count per calendar day. Credit requests and approvals come from the credit table, with approvals identified by is_pass1 = 1. Submitted applications use the application timestamp in the order table. Confirm taps are tracked separately. Outreach roster match means the customer was listed for outreach in that batch.',
  '当前获额状态取用户从首次纳入看板的召回日零点到本次刷新时的最后一笔获额记录。没有记录显示「未获额」，末笔结果缺失或冲突显示「待确认」。':'Current credit status uses the customer’s latest credit record from midnight on their first tracked recall date through the refresh. Customers with no credit record are shown as No request. A missing or conflicting latest result is shown as Pending.',
  '关闭':'Close',
  'APP 活跃':'App activity',
  '进入提单页':'Opened application page',
  '切换期次':'Changed term',
  '调整借款金额':'Changed loan amount',
  '查看还款计划':'Viewed repayment plan',
  '任一核心行为':'Any key action',
  '点击确认提单':'Tapped confirm',
  '主动获额':'Credit requested',
  '获额通过':'Credit approved',
  '获额状态':'Credit status',
  '末笔获额通过':'Latest credit approved',
  '末笔获额时间':'Latest credit request time',
  '通过':'Approved',
  '未通过':'Not approved',
  '未获额':'No request',
  '待确认':'Pending',
  '实际提单':'Application submitted',
  '是否放款':'Funded',
  '是否放款按该批首提订单截至刷新时的实际放款结果统计。未提单显示「—」。':'Funding is based on whether the first application in the batch was funded by the snapshot time. Customers with no application are shown as —.',
  '用户 ID':'Customer ID',
  '用户ID':'Customer ID',
  '分组':'Group',
  '历史成功借款':'Prior successful loans',
  '流失天数':'Days inactive',
  '累计召回':'Total recalls',
  '活跃天数':'Active days',
  '进提单页':'Application page',
  '调整金额':'Changed amount',
  '查看计划':'Viewed plan',
  '核心行为':'Key action',
  '确认点击':'Confirm tap',
  '成功借款次数':'Successful loans',
  '累计召回次数':'Total recalls',
  '本批召回策略':'Recall strategy',
  '最小':'Min',
  '最大':'Max',
  '{0}最小值':'Minimum {0}',
  '{0}最大值':'Maximum {0}',
  '输入用户 ID':'Enter customer ID',
  '任意次数':'Any number',
  '不限':'Any',
  '是':'Yes',
  '否':'No',
  '全部策略':'All strategies',
  '名单用户':'Batch customers',
  '触达名单 {0} 人':'On outreach roster: {0}',
  '触达名单待核对':'Outreach roster pending',
  '实际首提':'First applications',
  '{0} 占名单':'{0} of batch',
  '任一核心':'Any key action',
  '点击确认':'Tapped confirm',
  '第 1 次':'1st',
  '第 2 次':'2nd',
  '第 3 次及以上':'3rd or later',
  '{0} 至 {1}':'{0} to {1}',
  '按{0}排序':'Sort by {0}',
  '当前条件下没有匹配的用户。':'No customers match these filters.',
  '符合筛选 {0} 人':'{0} matching customers',
  '{0} 人':'{0} customers',
  'Kaby 业务时间 {0} 00:00 起 · 数据快照 {1}':'Kaby time · From {0} 00:00 · Snapshot {1}',
  '本批策略':'Batch strategy',
  '匹配触达名单':'Outreach roster match',
  '暂未核对':'Pending',
  '历史成功借款次数':'Prior successful loans',
  '本批为第几次召回':'Recall attempt for this batch',
  'APP 活跃天数':'App activity days',
  '首次主动获额':'First credit request',
  '首次获额通过':'First credit approval',
  '首次实际提单':'First submitted application',
  '第几次召回后首次活跃':'Recall attempt at first activity',
  '第几次召回后首次提单':'Recall attempt at first application',
  '用户 {0}':'Customer {0}',
  '批次 {0}':'Batch {0}',
  '本批召回序号':'Recall attempt for this batch',
  '主动获额时间':'Credit request time',
  '获额通过时间':'Credit approval time',
  '首提时间':'First application time',
  'Kaby长流失_筛选名单':'Kaby_Long_Inactive_Filtered_List',
  '访问密钥格式无效，请核对共享链接。':'Invalid access key format. Check the share link.',
  '数据快照正在同步，请稍后重新打开。':'The data snapshot is syncing. Please try again shortly.',
  '读取快照失败，请稍后重试。':'Could not load the snapshot. Please try again later.',
  '快照版本不匹配，请重新打开看板。':'The snapshot version has changed. Reopen the dashboard.',
  '访问密钥无效，请核对完整共享链接。':'Invalid access key. Check the full share link.',
  '快照暂无名单。':'This snapshot has no customers yet.',
  '旧版埋点':'Legacy events',
  '新版埋点':'Current events',
  '获额表':'Credit table',
  '订单表':'Order table',
  '共享链接已复制':'Share link copied',
  '复制失败，请使用初始共享链接':'Could not copy. Use the original share link.',
  '正在加载…':'Loading…',
  '正在读取经营快照…':'Loading the dashboard snapshot…',
  '用经营团队分享的完整链接打开。':'Open the full link shared by your operations team.',
};
let locale='zh-CN';
const t = (key,...values) => (locale==='en' ? english[key]??key : key)
  .replace(/\{(\d+)\}/g,(_,position)=>values[Number(position)]??'');
const integer = new Intl.NumberFormat('zh-CN');
const formatCount = (n) => integer.format(n);
const percent = (n, total) => total ? (100 * n / total).toFixed(2) + '%' : '—';
const stamp = (value) => value ? value.replace('T', ' ').slice(0, 16) : '—';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const core = (r) => r.term || r.amount || r.plan;
const groupText = (v) => t(({treatment:'实验组',control:'对照组'})[v] || '未分组');
const creditStatuses = {approved:'通过',not_approved:'未通过',no_request:'未获额',pending:'待确认'};
const creditStatusText = (value) => t(creditStatuses[value]??creditStatuses.pending);
const positive = (r, prop) => {
  if(prop==='core') return core(r);
  if(prop==='active_days') return r.active_days>0;
  if(prop==='credit_status') return r.credit_status==='approved';
  return Boolean(r[prop]);
};
const truth = (yes) => yes ? `<span class="check">${t('是')}</span>` : '<span class="dash">—</span>';
const state = {data:null,key:null,group:'',applied:null,page:0,pageSize:25,sort:'priority',desc:true,preset:'all',visible:[]};
const outcomes = {
  active_days:'APP 活跃',entered:'进入提单页',term:'切换期次',amount:'调整借款金额',plan:'查看还款计划',core:'任一核心行为',
  clicked:'点击确认提单',first_credit:'主动获额',first_apply:'实际提单',
};
const tableColumns = [
  ['uid','用户 ID'],['group_name','分组'],['loan_count','历史成功借款'],['churn_days','流失天数'],['recall_count','累计召回'],['active_days','活跃天数'],
  ['entered','进提单页'],['term','切换期次'],['amount','调整金额'],['plan','查看计划'],['core','核心行为'],
  ['clicked','确认点击'],['first_credit','主动获额'],['credit_status','获额状态'],['first_apply','实际提单'],['first_remit','是否放款'],
];
const filters = [
  ['uid','用户 ID','text'],['loan_count','成功借款次数','range'],['churn_days','流失天数','range'],
  ['recall_count','累计召回次数','number'],['strategy','本批召回策略','strategy'],
  ...Object.entries(outcomes).map(([prop,label])=>[prop,label,'boolean']),
  ['credit_status','获额通过','credit'],
];
const presets = {
  all:{},
  active:{active_days:'yes',first_apply:'no'},
  core:{core:'yes',first_apply:'no'},
  uncertain:{clicked:'yes',first_apply:'no'},
  inactive:{active_days:'no'},
};
const labels = Object.fromEntries(filters.map(([field,name])=>[field,name]));
const sortable = new Set(['uid','loan_count','churn_days','recall_count','active_days']);
let feedbackTimer;
let gateStatus='使用经营团队分享的完整链接，或输入访问密钥。';
let accessError='';

function feedback(message) {
  clearTimeout(feedbackTimer);
  get('toast').textContent=t(message); get('toast').hidden=false;
  feedbackTimer=setTimeout(()=>get('toast').hidden=true,2500);
}
function option(value,text) {
  const item=document.createElement('option');
  item.value=value; item.textContent=text; return item;
}
function setOptions(select, pairs) {
  select.replaceChildren(...pairs.map(([val,label])=>option(val,label)));
}
function control(tag,id,attributes={}) {
  const result=document.createElement(tag);
  result.id=id;
  for(const [name,value] of Object.entries(attributes)) result.setAttribute(name,value);
  return result;
}
function createFilters() {
  for(const [prop,name,kind] of filters) {
    const label=document.createElement('label'); label.append(t(name));
    const id='f-'+prop;
    if(kind==='range') {
      const group=document.createElement('span'); group.className='range-pair';
      group.append(control('input',id+'-min',{placeholder:t('最小'),type:'number',min:'0','aria-label':t('{0}最小值',t(name))}),
        control('input',id+'-max',{placeholder:t('最大'),type:'number',min:'0','aria-label':t('{0}最大值',t(name))}));
      label.append(group);
    } else if(kind==='text'||kind==='number') {
      label.append(control('input',id,{type:kind,placeholder:t(kind==='text'?'输入用户 ID':'任意次数'),min:'1',inputmode:'numeric'}));
    } else {
      const choose=control('select',id);
      if(kind==='boolean') setOptions(choose,[['',t('不限')],['yes',t('是')],['no',t('否')]]);
      if(kind==='credit') setOptions(choose,[['',t('不限')],...Object.keys(creditStatuses).map((key)=>[key,creditStatusText(key)])]);
      label.append(choose);
    }
    get(kind==='boolean'||kind==='credit'?'behavior-filters':'primary-filters').append(label);
  }
}
function syncStrategy() {
  const previous=get('f-strategy').value;
  const visible=state.data.rows.filter((r)=>r.batch===get('batch').value);
  const strats=[...new Set(visible.map((r)=>r.strategy).filter(Boolean))].sort();
  setOptions(get('f-strategy'),[['',t('全部策略')], ...strats.map((v)=>[v,v])]);
  if(strats.includes(previous)) get('f-strategy').value=previous;
}
function syncGroupOptions() {
  const batch=state.applied.batch;
  const unassigned=get('group-filter').querySelector('[data-group="unassigned"]');
  unassigned.hidden=!state.data.rows.some((r)=>r.batch===batch&&r.group_name==='unassigned');
  if(unassigned.hidden&&state.group==='unassigned') state.group='';
  get('group-filter').querySelectorAll('[data-group]').forEach((button)=>{
    button.setAttribute('aria-pressed',String(button.dataset.group===state.group));
  });
}
function conditions() {
  const active={};
  for(const [prop,,kind] of filters) {
    const id='f-'+prop;
    if(kind==='range') {
      const a=get(id+'-min').value, b=get(id+'-max').value;
      if(a!==''||b!=='') active[prop]=[a===''?null:Number(a),b===''?null:Number(b)];
    } else {
      const value=get(id).value.trim();
      if(value!=='') active[prop]=value;
    }
  }
  return active;
}
function matches(row, query) {
  return Object.entries(query).every(([k,v])=>{
    if(Array.isArray(v)) return row[k]!=null && (v[0]===null||row[k]>=v[0]) && (v[1]===null||row[k]<=v[1]);
    if(k==='uid') return row.uid.includes(v);
    if(k==='strategy'||k==='credit_status') return row[k]===v;
    if(k==='recall_count') return row[k]===Number(v);
    return positive(row,k)===(v==='yes');
  });
}
function compare(a,b) {
  if(state.sort==='priority') {
    const priority=(r)=>r.first_apply?4:r.clicked?3:core(r)?2:r.active_days>0?1:0;
    return priority(b)-priority(a) || Number(a.uid)-Number(b.uid);
  }
  const first=a[state.sort], second=b[state.sort];
  if(first==null||second==null) return first==null?(second==null?0:1):-1;
  return (state.desc?-1:1)*(Number(first)-Number(second));
}
function count(rows, key) { return rows.reduce((s,r)=>s+Number(positive(r,key)),0); }
function topMetrics(rows) {
  const n=rows.length;
  const hasReach=rows.some((r)=>r.reached!==null);
  const reach=rows.reduce((total,r)=>total+Number(r.reached===true),0);
  const top=[['名单用户',n,hasReach?t('触达名单 {0} 人',formatCount(reach)):t('触达名单待核对')],['APP 活跃',count(rows,'active_days')],['任一核心行为',count(rows,'core')],
    ['主动获额',count(rows,'first_credit')],['末笔获额通过',count(rows,'credit_status')],['实际首提',count(rows,'first_apply')]];
  get('metrics').innerHTML=top.map(([label,value,note],i)=>`<article class="metric ${i===5?'impact':''}"><span>${t(label)}</span><strong>${formatCount(value)}</strong><small>${note||t('{0} 占名单',percent(value,n))}</small></article>`).join('');
  const bars=[['APP 活跃','active_days'],['进入提单页','entered'],['任一核心','core'],['点击确认','clicked'],['实际提单','first_apply']]
    .map(([name,k])=>[name,count(rows,k)]);
  const scale=Math.max(1,...bars.map(([,v])=>v));
  get('behavior-bars').innerHTML=bars.map(([name,v])=>`<div class="bar-row"><span>${t(name)}</span><div class="bar-track" aria-hidden="true"><i style="width:${v/scale*100}%"></i></div><strong>${formatCount(v)}</strong></div>`).join('');
}
function renderAttempts(rows) {
  const subset=new Set(rows.map((r)=>r.uid));
  const counts=Array.from({length:3},()=>({all:new Set(),active:new Set(),applied:new Set()}));
  for(const r of state.data.rows) {
    if(!subset.has(r.uid) || r.batch>state.applied.batch) continue;
    const cursor=counts[Math.min(r.attempt,3)-1];
    cursor.all.add(r.uid);
    if(r.first_active && r.first_active_attempt===r.attempt) cursor.active.add(r.uid);
    if(r.first_apply && r.first_apply_attempt===r.attempt) cursor.applied.add(r.uid);
  }
  get('attempts').innerHTML=counts.map((c,i)=>`<tr><td>${t(['第 1 次','第 2 次','第 3 次及以上'][i])}</td><td>${formatCount(c.all.size)}</td><td>${formatCount(c.active.size)}</td><td>${formatCount(c.applied.size)}</td></tr>`).join('');
}
function chipText(k,v) {
  if(Array.isArray(v)) return t('{0} 至 {1}',v[0]??t('不限'),v[1]??t('不限'));
  if(k==='credit_status') return creditStatusText(v);
  if(v==='yes'||v==='no') return t(v==='yes'?'是':'否');
  return v;
}
function renderChips(query) {
  get('filter-chips').innerHTML=Object.entries(query).map(([k,v])=>`<button data-clear="${k}" type="button">${t(labels[k])} ${esc(chipText(k,v))} ×</button>`).join('');
}
function fundingStatus(row) {
  if(!row.first_apply||row.first_remit===undefined) return '—';
  return t(row.first_remit?'是':'否');
}
function cell(r,k) {
  if(k==='uid') return `<button class="uid" data-uid="${esc(r.uid)}" type="button">${esc(r.uid)}</button>`;
  if(k==='group_name') return `<span class="arm ${esc(r.group_name)}">${groupText(r.group_name)}</span>`;
  if(k==='credit_status') return `<span class="credit-status ${esc(r.credit_status)}">${creditStatusText(r.credit_status)}</span>`;
  if(k==='first_remit') return fundingStatus(r);
  if(sortable.has(k)) return r[k]==null?'—':formatCount(r[k]);
  return truth(positive(r,k));
}
function tableRender() {
  const pageCount=Math.max(1,Math.ceil(state.visible.length/state.pageSize));
  state.page=Math.min(state.page,pageCount-1);
  const start=state.page*state.pageSize;
  const batch=state.visible.slice(start,start+state.pageSize);
  get('member-head').innerHTML=tableColumns.map(([k,name])=>{
    const label=t(name);
    const sort=state.sort===k?(state.desc?' ▼':' ▲'):'';
    const action=sortable.has(k)?`<button data-sort="${k}" type="button" aria-label="${t('按{0}排序',label)}">${label}${sort}</button>`:label;
    return `<th scope="col">${action}</th>`;
  }).join('');
  get('member-body').innerHTML=batch.length?batch.map((r)=>'<tr>'+tableColumns.map(([k])=>`<td>${cell(r,k)}</td>`).join('')+'</tr>').join(''):
    `<tr><td colspan="${tableColumns.length}">${t('当前条件下没有匹配的用户。')}</td></tr>`;
  get('result-count').textContent=t('符合筛选 {0} 人',formatCount(state.visible.length));
  const total=t('{0} 人',formatCount(state.visible.length));
  get('page-index').textContent=state.visible.length?`${formatCount(start+1)}–${formatCount(start+batch.length)} / ${total}`:total;
  get('prev').disabled=state.page===0;
  get('next').disabled=state.page+1>=pageCount;
}
function renderDraft() {
  const draft=conditions();
  const pending=get('batch').value!==state.applied.batch || JSON.stringify(draft)!==JSON.stringify(state.applied.query);
  get('draft-summary').textContent=pending?t('条件已修改，待确定'):'';
  get('export-note').textContent=pending?t('请先点「确定」再导出。'):'';
  get('export-note').hidden=!pending;
  get('export').disabled=pending||!state.visible.length;
  get('apply-filters').disabled=!pending;
  renderChips(draft);
  document.querySelectorAll('[data-preset]').forEach((btn)=>btn.classList.toggle('selected',btn.dataset.preset===state.preset));
}
function render() {
  const {batch,query}=state.applied;
  syncGroupOptions();
  state.visible=state.data.rows.filter((r)=>r.batch===batch&&(!state.group||r.group_name===state.group)&&matches(r,query)).sort(compare);
  get('window').textContent=t('Kaby 业务时间 {0} 00:00 起 · 数据快照 {1}',batch,stamp(state.data.cutoff));
  topMetrics(state.visible); renderAttempts(state.visible); tableRender(); renderDraft();
}
function applyFilters() {
  state.applied={batch:get('batch').value,query:conditions()};
  state.page=0;
  render();
}
function clearFilter(field) {
  const id='f-'+field;
  if(get(id)) get(id).value='';
  else {get(id+'-min').value='';get(id+'-max').value='';}
}
function reset(key='all', clearAll=false) {
  for (const [field,,kind] of filters) {
    if(clearAll||kind==='boolean'||kind==='credit') clearFilter(field);
  }
  for (const [field,value] of Object.entries(presets[key])) get('f-'+field).value=value;
  state.preset=key; renderDraft();
}
function detail(r) {
  const attributes=[
    ['实验分组', groupText(r.group_name)],['本批策略',r.strategy||'—'],['匹配触达名单',t(r.reached==null?'暂未核对':r.reached?'是':'否')],
    ['历史成功借款次数',r.loan_count??'—'],['流失天数',r.churn_days??'—'],['本批为第几次召回',r.attempt],['累计召回',r.recall_count],
    ['APP 活跃天数',r.active_days],['首次活跃',stamp(r.first_active)],
    ...Object.entries(outcomes).filter(([k])=>!['active_days','first_credit','first_apply'].includes(k)).map(([k,n])=>[n,positive(r,k)?t('是'):'—']),
    ['获额状态',creditStatusText(r.credit_status)],['末笔获额时间',stamp(r.latest_credit)],
    ['首次主动获额',stamp(r.first_credit)],['首次获额通过',stamp(r.first_pass)],['首次实际提单',stamp(r.first_apply)],
    ['是否放款',fundingStatus(r)],
    ['第几次召回后首次活跃',r.first_active_attempt??'—'],['第几次召回后首次提单',r.first_apply_attempt??'—'],
  ];
  get('detail-content').innerHTML=`<h2>${t('用户 {0}',esc(r.uid))}</h2><p>${t('批次 {0}',esc(r.batch))}</p><dl>${attributes.map(([k,v])=>`<dt>${t(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  get('detail').showModal();
}
function exportCSV() {
  const heads=['召回批次','用户ID','实验分组','本批策略','历史成功借款次数','流失天数','本批召回序号','累计召回次数','活跃天数','进提单页','切换期次','调整金额','查看还款计划','任一核心行为','点击确认','主动获额时间','获额通过时间','首提时间','是否放款','获额状态','末笔获额时间'];
  const rows=state.visible.map((r)=>[r.batch,r.uid,groupText(r.group_name),r.strategy,r.loan_count,r.churn_days,r.attempt,r.recall_count,r.active_days,
    r.entered,r.term,r.amount,r.plan,core(r),r.clicked,stamp(r.first_credit),stamp(r.first_pass),stamp(r.first_apply),fundingStatus(r),creditStatusText(r.credit_status),stamp(r.latest_credit)]);
  const q=(raw)=> {
    let v=typeof raw==='boolean'?t(raw?'是':'否'):String(raw??'');
    if(/^[=+\-@\t\r]/.test(v)) v="'"+v;
    return '"'+v.replaceAll('"','""')+'"';
  };
  const file=new Blob(['\uFEFF'+[heads.map((name)=>t(name)),...rows].map((r)=>r.map(q).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download=`${t('Kaby长流失_筛选名单')}_${state.applied.batch}.csv`;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
function bytes(text) {return Uint8Array.from(atob(text),c=>c.charCodeAt(0));}
function renderWatermarks() {
  const labels={legacy:'旧版埋点',sdk:'新版埋点',credit:'获额表',orders:'订单表'};
  get('watermarks').innerHTML=Object.entries(labels).map(([k,label])=>`<dt>${t(label)}</dt><dd>${esc(stamp(state.data.latest[k]))}</dd>`).join('');
}
function showAccessStatus() {
  get('gate-status').textContent=t(gateStatus);
  get('access-error').textContent=t(accessError);
}
async function unlock(key) {
  if(!/^[A-Za-z0-9_-]{43}$/.test(key)) throw Error('访问密钥格式无效，请核对共享链接。');
  const res=await fetch('./snapshot.sealed.json?v='+Date.now(),{cache:'no-store'});
  if(res.status===404) throw Error('数据快照正在同步，请稍后重新打开。');
  if(!res.ok) throw Error('读取快照失败，请稍后重试。');
  const packet=await res.json();
  if(packet.version!==1) throw Error('快照版本不匹配，请重新打开看板。');
  const k=await crypto.subtle.importKey('raw',bytes(key.replaceAll('-','+').replaceAll('_','/')+'='),{name:'AES-GCM'},false,['decrypt']);
  let raw;
  try {
    raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(packet.iv),additionalData:new TextEncoder().encode('kaby-long-churn-v1')},k,bytes(packet.ciphertext));
  } catch { throw Error('访问密钥无效，请核对完整共享链接。'); }
  const text=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  state.data=JSON.parse(text);state.key=key;
  if(!state.data.rows?.length) throw Error('快照暂无名单。');
  try{sessionStorage.setItem('kaby-access',key);}catch{}
  if(location.hash.startsWith('#key=')) history.replaceState(null,'',location.pathname+location.search);
  const batches=[...new Set(state.data.rows.map((r)=>r.batch))].sort().reverse();
  setOptions(get('batch'), batches.map((b)=>[b,b]));
  syncStrategy();
  renderWatermarks();
  for(const id of ['app-nav','refresh-text','share']) get(id).hidden=false;
  get('access').hidden=true;get('app').hidden=false;
  applyFilters();
}
const markupText=[...document.querySelectorAll('[data-copy]')].map((element)=>[element,element.textContent]);
const ariaLabels=[...document.querySelectorAll('[data-copy-aria]')].map((element)=>[element,element.getAttribute('aria-label')]);
const FONT_SIZE={default:14,min:10,max:24};
let fontSize=FONT_SIZE.default;
function preference(name,value) {
  try {
    if(value===undefined) return localStorage.getItem('kaby-dashboard-'+name);
    localStorage.setItem('kaby-dashboard-'+name,value);
  } catch {}
}
function setTheme(value) {
  const theme=value==='dark'?'dark':'light';
  document.documentElement.dataset.theme=theme;
  get('theme-pref').value=theme;
}
function announceFontSize() {
  get('font-status').textContent=t('字号 {0}%',fontSize/16*100);
}
function setFontSize(value) {
  fontSize=Math.min(FONT_SIZE.max,Math.max(FONT_SIZE.min,value));
  document.documentElement.style.setProperty('--font-scale',String(fontSize/16));
  get('font-decrease').disabled=fontSize===FONT_SIZE.min;
  get('font-increase').disabled=fontSize===FONT_SIZE.max;
  preference('font-size',fontSize);
  announceFontSize();
}
function setLocale(value) {
  const saved=get('f-uid')?conditions():{};
  locale=value==='en'?'en':'zh-CN';
  document.documentElement.lang=locale;
  get('language-pref').value=locale;
  preference('language',locale);
  for(const [el,key] of markupText) el.textContent=t(key);
  for(const [el,key] of ariaLabels) {
    el.setAttribute('aria-label',t(key));
    if(el.hasAttribute('title')) el.title=t(key);
  }
  announceFontSize();
  showAccessStatus();
  get('toast').hidden=true;
  get('primary-filters').replaceChildren();
  get('behavior-filters').replaceChildren();
  createFilters();
  if(!state.data) return;
  syncStrategy();
  for(const [field,value] of Object.entries(saved)) {
    const id='f-'+field;
    if(Array.isArray(value)) {
      get(id+'-min').value=value[0]??'';
      get(id+'-max').value=value[1]??'';
    } else {
      get(id).value=value;
    }
  }
  renderWatermarks();
  render();
}
setTheme(preference('theme-choice'));
setFontSize(Number(preference('font-size'))||FONT_SIZE.default);
setLocale(preference('language'));
get('theme-pref').addEventListener('change',(e)=>{
  setTheme(e.target.value);
  preference('theme-choice',e.target.value);
});
get('font-decrease').addEventListener('click',()=>setFontSize(fontSize-1));
get('font-increase').addEventListener('click',()=>setFontSize(fontSize+1));
get('language-pref').addEventListener('change',(e)=>setLocale(e.target.value));
const filterPanel=document.querySelector('.filters');
function onDraftChange(event) {
  if(!event.target.id.startsWith('f-')) return;
  state.preset=null;renderDraft();
}
filterPanel.addEventListener('input',onDraftChange);
filterPanel.addEventListener('change',onDraftChange);
get('apply-filters').addEventListener('click',applyFilters);
get('filter-chips').addEventListener('click',(e)=>{
  const item=e.target.closest('[data-clear]');
  if(item){clearFilter(item.dataset.clear);state.preset=null;renderDraft();}
});
get('batch').addEventListener('change',()=>{syncStrategy();renderDraft();});
get('reset').addEventListener('click',()=>reset('all',true));
get('group-filter').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-group]');
  if(!button) return;
  state.group=button.dataset.group;state.page=0;render();
});
document.querySelector('.segments').addEventListener('click',(e)=>{
  const button=e.target.closest('[data-preset]');if(button) reset(button.dataset.preset);
});
get('member-head').addEventListener('click',(e)=>{
  const button=e.target.closest('[data-sort]');if(!button)return;
  const key=button.dataset.sort;
  state.desc=state.sort===key?!state.desc:true;state.sort=key;state.page=0;render();
});
get('member-body').addEventListener('click',(e)=>{
  const button=e.target.closest('[data-uid]');if(button){const r=state.visible.find((item)=>item.uid===button.dataset.uid);if(r) detail(r);}
});
get('prev').addEventListener('click',()=>{state.page--;tableRender();});
get('next').addEventListener('click',()=>{state.page++;tableRender();});
get('export').addEventListener('click',exportCSV);
get('share').addEventListener('click',async()=>{
  const url=new URL(location.pathname,location.origin);
  url.hash='key='+state.key;
  try {await navigator.clipboard.writeText(url.href);feedback('共享链接已复制');}
  catch {feedback('复制失败，请使用初始共享链接');}
});
get('access-form').addEventListener('submit',(e)=>{
  e.preventDefault();accessError='正在加载…';showAccessStatus();
  unlock(get('key').value.trim()).catch((error)=>{accessError=error.message;showAccessStatus();});
});
const fragment=location.hash.startsWith('#key=')?location.hash.slice(5):null;
let key=fragment;
if(!key) try {key=sessionStorage.getItem('kaby-access');} catch {}
if(key){
  gateStatus='正在读取经营快照…';showAccessStatus();
  unlock(key).catch((error)=>{gateStatus='用经营团队分享的完整链接打开。';accessError=error.message;showAccessStatus();});
}
