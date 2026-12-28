const get = (id) => document.getElementById(id);
const integer = new Intl.NumberFormat('zh-CN');
const formatCount = (n) => integer.format(n);
const percent = (n, total) => total ? (100 * n / total).toFixed(2) + '%' : '—';
const stamp = (value) => value ? value.replace('T', ' ').slice(0, 16) : '—';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const core = (r) => r.term || r.amount || r.plan;
const groupText = (v) => ({treatment:'实验组',control:'对照组',unassigned:'未分组'})[v] || '未分组';
const positive = (r, prop) => prop === 'core' ? core(r) : prop === 'active_days' ? r.active_days > 0 : Boolean(r[prop]);
const truth = (yes) => yes ? '<span class="check">是</span>' : '<span class="dash">—</span>';
const state = {data:null,key:null,group:'',page:0,pageSize:25,sort:'priority',desc:true,preset:'all',visible:[]};
const outcomes = {
  active_days:'APP 活跃',entered:'进入提单页',term:'切换期次',amount:'调整借款金额',plan:'查看还款计划',core:'任一核心行为',
  clicked:'点击确认提单',first_credit:'主动获额',first_pass:'获额通过',first_apply:'实际提单',
};
const tableColumns = [
  ['uid','用户 ID'],['group_name','分组'],['loan_count','历史成功借款'],['churn_days','流失天数'],['recall_count','累计召回'],['active_days','活跃天数'],
  ['entered','进提单页'],['term','切换期次'],['amount','调整金额'],['plan','查看计划'],['core','核心行为'],
  ['clicked','确认点击'],['first_credit','主动获额'],['first_pass','获额通过'],['first_apply','实际提单'],
];
const filters = [
  ['uid','用户 ID','text'],['loan_count','成功借款次数','range'],['churn_days','流失天数','range'],
  ['recall_count','累计召回次数','number'],['strategy','本批召回策略','strategy'],
  ...Object.entries(outcomes).map(([prop,label])=>[prop,label,'boolean']),
];
const presets = {
  all:{},
  active:{active_days:'yes',first_apply:'no'},
  core:{core:'yes',first_apply:'no'},
  uncertain:{clicked:'yes',first_apply:'no'},
  inactive:{active_days:'no'},
};
const labels = Object.fromEntries(filters.map(([field,name])=>[field,name]));
labels.group_name='实验分组';
const sortable = new Set(['uid','loan_count','churn_days','recall_count','active_days']);
let feedbackTimer;

function feedback(message) {
  clearTimeout(feedbackTimer);
  get('toast').textContent=message; get('toast').hidden=false;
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
    const label=document.createElement('label'); label.append(name);
    const id='f-'+prop;
    if(kind==='range') {
      const group=document.createElement('span'); group.className='range-pair';
      group.append(control('input',id+'-min',{placeholder:'最小',type:'number',min:'0','aria-label':name+'最小值'}),
        control('input',id+'-max',{placeholder:'最大',type:'number',min:'0','aria-label':name+'最大值'}));
      label.append(group);
    } else if(kind==='text'||kind==='number') {
      label.append(control('input',id,{type:kind,placeholder:kind==='text'?'输入用户 ID':'任意次数',min:'1',inputmode:'numeric'}));
    } else {
      const choose=control('select',id);
      if(kind==='boolean') setOptions(choose,[['','不限'],['yes','是'],['no','否']]);
      label.append(choose);
    }
    get(kind==='boolean'?'behavior-filters':'primary-filters').append(label);
  }
}
function syncStrategy() {
  const previous=get('f-strategy').value;
  const visible=state.data.rows.filter((r)=>r.batch===get('batch').value);
  const strats=[...new Set(visible.map((r)=>r.strategy).filter(Boolean))].sort();
  setOptions(get('f-strategy'),[['','全部策略'], ...strats.map((v)=>[v,v])]);
  if(strats.includes(previous)) get('f-strategy').value=previous;
  const unassigned=get('group-filter').querySelector('[data-group="unassigned"]');
  unassigned.hidden=!visible.some((r)=>r.group_name==='unassigned');
  if(unassigned.hidden&&state.group==='unassigned') state.group='';
}
function conditions() {
  const active=state.group?{group_name:state.group}:{};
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
    if(k==='group_name'||k==='strategy') return row[k]===v;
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
  const top=[['名单用户',n,hasReach?'触达名单 '+formatCount(reach)+' 人':'触达名单待核对'],['APP 活跃',count(rows,'active_days')],['任一核心行为',count(rows,'core')],
    ['主动获额',count(rows,'first_credit')],['获额通过',count(rows,'first_pass')],['实际首提',count(rows,'first_apply')]];
  get('metrics').innerHTML=top.map(([label,value,note],i)=>`<article class="metric ${i===5?'impact':''}"><span>${label}</span><strong>${formatCount(value)}</strong><small>${note||percent(value,n)+' 占名单'}</small></article>`).join('');
  const bars=[['APP 活跃','active_days'],['进入提单页','entered'],['任一核心','core'],['点击确认','clicked'],['实际提单','first_apply']]
    .map(([name,k])=>[name,count(rows,k)]);
  const scale=Math.max(1,...bars.map(([,v])=>v));
  get('behavior-bars').innerHTML=bars.map(([name,v])=>`<div class="bar-row"><span>${name}</span><div class="bar-track" aria-hidden="true"><i style="width:${v/scale*100}%"></i></div><strong>${formatCount(v)}</strong></div>`).join('');
}
function renderAttempts(rows) {
  const subset=new Set(rows.map((r)=>r.uid));
  const counts=Array.from({length:3},()=>({all:new Set(),active:new Set(),applied:new Set()}));
  for(const r of state.data.rows) {
    if(!subset.has(r.uid) || r.batch>get('batch').value) continue;
    const cursor=counts[Math.min(r.attempt,3)-1];
    cursor.all.add(r.uid);
    if(r.first_active && r.first_active_attempt===r.attempt) cursor.active.add(r.uid);
    if(r.first_apply && r.first_apply_attempt===r.attempt) cursor.applied.add(r.uid);
  }
  get('attempts').innerHTML=counts.map((c,i)=>`<tr><td>${['第 1 次','第 2 次','第 3 次及以上'][i]}</td><td>${formatCount(c.all.size)}</td><td>${formatCount(c.active.size)}</td><td>${formatCount(c.applied.size)}</td></tr>`).join('');
}
function chipText(k,v) {
  if(Array.isArray(v)) return (v[0]??'不限')+' 至 '+(v[1]??'不限');
  if(k==='group_name') return groupText(v);
  if(v==='yes'||v==='no') return v==='yes'?'是':'否';
  return v;
}
function renderChips(query) {
  get('filter-chips').innerHTML=Object.entries(query).map(([k,v])=>`<button data-clear="${k}" type="button">${labels[k]} ${esc(chipText(k,v))} ×</button>`).join('');
}
function cell(r,k) {
  if(k==='uid') return `<button class="uid" data-uid="${esc(r.uid)}" type="button">${esc(r.uid)}</button>`;
  if(k==='group_name') return `<span class="arm ${esc(r.group_name)}">${groupText(r.group_name)}</span>`;
  if(sortable.has(k)) return r[k]==null?'—':formatCount(r[k]);
  return truth(positive(r,k));
}
function tableRender() {
  const pageCount=Math.max(1,Math.ceil(state.visible.length/state.pageSize));
  state.page=Math.min(state.page,pageCount-1);
  const start=state.page*state.pageSize;
  const batch=state.visible.slice(start,start+state.pageSize);
  get('member-head').innerHTML=tableColumns.map(([k,label])=>{
    const sort=state.sort===k?(state.desc?' ▼':' ▲'):'';
    const action=sortable.has(k)?`<button data-sort="${k}" type="button" aria-label="按${label}排序">${label}${sort}</button>`:label;
    return `<th scope="col">${action}</th>`;
  }).join('');
  get('member-body').innerHTML=batch.length?batch.map((r)=>'<tr>'+tableColumns.map(([k])=>`<td>${cell(r,k)}</td>`).join('')+'</tr>').join(''):
    '<tr><td colspan="15">当前条件下没有匹配的用户。</td></tr>';
  get('result-count').textContent=`符合筛选 ${formatCount(state.visible.length)} 人`;
  get('page-index').textContent=state.visible.length?`${formatCount(start+1)}–${formatCount(start+batch.length)} / ${formatCount(state.visible.length)} 人`:'0 人';
  get('prev').disabled=state.page===0;
  get('next').disabled=state.page+1>=pageCount;
  get('export').disabled=!state.visible.length;
}
function render() {
  const batch=get('batch').value;
  const query=conditions();
  state.visible=state.data.rows.filter((r)=>r.batch===batch&&matches(r,query)).sort(compare);
  get('window').textContent=`Kaby 业务时间 ${batch} 00:00 起 · 数据快照 ${stamp(state.data.cutoff)}`;
  topMetrics(state.visible); renderAttempts(state.visible); renderChips(query); tableRender();
  get('group-filter').querySelectorAll('[data-group]').forEach((button)=>{
    button.setAttribute('aria-pressed',String(button.dataset.group===state.group));
  });
  document.querySelectorAll('[data-preset]').forEach((btn)=>btn.classList.toggle('selected',btn.dataset.preset===state.preset));
}
function clearFilter(field) {
  if(field==='group_name') {state.group='';return;}
  const id='f-'+field;
  if(get(id)) get(id).value='';
  else {get(id+'-min').value='';get(id+'-max').value='';}
}
function reset(key='all') {
  for (const [field] of filters) clearFilter(field);
  for (const [field,value] of Object.entries(presets[key])) get('f-'+field).value=value;
  state.preset=key; state.page=0; render();
}
function detail(r) {
  const attributes=[
    ['实验分组', groupText(r.group_name)],['本批策略',r.strategy||'—'],['匹配触达名单',r.reached==null?'暂未核对':r.reached?'是':'否'],
    ['历史成功借款次数',r.loan_count??'—'],['流失天数',r.churn_days??'—'],['本批为第几次召回',r.attempt],['累计召回',r.recall_count],
    ['APP 活跃天数',r.active_days],['首次活跃',stamp(r.first_active)],
    ...Object.entries(outcomes).filter(([k])=>!['active_days','first_credit','first_pass','first_apply'].includes(k)).map(([k,n])=>[n,positive(r,k)?'是':'—']),
    ['首次主动获额',stamp(r.first_credit)],['首次获额通过',stamp(r.first_pass)],['首次实际提单',stamp(r.first_apply)],
    ['第几次召回后首次活跃',r.first_active_attempt??'—'],['第几次召回后首次提单',r.first_apply_attempt??'—'],
  ];
  get('detail-content').innerHTML=`<h2>用户 ${esc(r.uid)}</h2><p>批次 ${esc(r.batch)}</p><dl>${attributes.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  get('detail').showModal();
}
function exportCSV() {
  const heads=['召回批次','用户ID','实验分组','本批策略','历史成功借款次数','流失天数','本批召回序号','累计召回次数','活跃天数','进提单页','切换期次','调整金额','查看还款计划','任一核心行为','点击确认','主动获额时间','获额通过时间','首提时间'];
  const rows=state.visible.map((r)=>[r.batch,r.uid,groupText(r.group_name),r.strategy,r.loan_count,r.churn_days,r.attempt,r.recall_count,r.active_days,
    r.entered,r.term,r.amount,r.plan,core(r),r.clicked,stamp(r.first_credit),stamp(r.first_pass),stamp(r.first_apply)]);
  const q=(raw)=> {
    let v=typeof raw==='boolean'?(raw?'是':'否'):String(raw??'');
    if(/^[=+\-@\t\r]/.test(v)) v="'"+v;
    return '"'+v.replaceAll('"','""')+'"';
  };
  const file=new Blob(['\uFEFF'+[heads,...rows].map((r)=>r.map(q).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download=`Kaby长流失_筛选名单_${get('batch').value}.csv`;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
function bytes(text) {return Uint8Array.from(atob(text),c=>c.charCodeAt(0));}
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
  get('refresh-text').textContent='每日 17:30 北京时间';
  const sourceLabels={legacy:'旧版埋点',sdk:'新版埋点',credit:'获额表',orders:'订单表'};
  get('watermarks').innerHTML=Object.entries(state.data.latest).map(([k,v])=>`<dt>${sourceLabels[k]}</dt><dd>${esc(stamp(v))}</dd>`).join('');
  get('access').hidden=true;get('app').hidden=false;
  render();
}
createFilters();
document.querySelector('.filters').addEventListener('change',(e)=>{
  if(!e.target.id.startsWith('f-')) return;
  state.preset=null;state.page=0;render();
});
get('f-uid').addEventListener('input',()=>{state.preset=null;state.page=0;render();});
get('filter-chips').addEventListener('click',(e)=>{
  const item=e.target.closest('[data-clear]');
  if(item){clearFilter(item.dataset.clear);state.preset=null;state.page=0;render();}
});
get('batch').addEventListener('change',()=>{state.page=0;syncStrategy();render();});
get('reset').addEventListener('click',()=>{state.group='';reset();});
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
  e.preventDefault();get('access-error').textContent='正在加载…';
  unlock(get('key').value.trim()).catch((error)=>{get('access-error').textContent=error.message;});
});
const fragment=location.hash.startsWith('#key=')?location.hash.slice(5):null;
let key=fragment;
if(!key) try {key=sessionStorage.getItem('kaby-access');} catch {}
if(key){
  get('gate-status').textContent='正在读取经营快照…';
  unlock(key).catch((error)=>{get('gate-status').textContent='用经营团队分享的完整链接打开。';get('access-error').textContent=error.message;});
}
