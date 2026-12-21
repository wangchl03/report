(() => {
'use strict';

const D = window.REPORT_DATA || {};
const dimLabels = new Map((D.dimensions || []).map(d => [d.id, d.label || d.id]));
const colors = { blue:'#64a5ff', teal:'#35d0c2', coral:'#fa927f', gold:'#f2bf71', purple:'#b5a1fb', muted:'#91a2ba' };
const seriesColors = [colors.blue, colors.teal, colors.gold, colors.purple, colors.coral];
const nfmt = new Intl.NumberFormat('zh-CN', {maximumFractionDigits:0});
const preferences = new Map();
const present = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
const number = v => present(v) ? Number(v) : null;
const percent = v => present(v) ? `${(Number(v)*100).toFixed(2)}%` : '—';
const points = v => present(v) ? `${Number(v)>0?'+':''}${(Number(v)*100).toFixed(2)} pp` : '—';
const count = v => present(v) ? nfmt.format(Number(v)) : '—';
const fixed = v => present(v) ? Number(v).toFixed(2) : '—';
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const values = (rows,key) => [...new Set(rows.map(r => r[key]).filter(v => v !== null && v !== undefined))];
const total = v => ['合计','全部','整体','总计'].includes(String(v));
const goodRows = (rows, key) => rows.filter(r => present(r[key]));
const sortBy = (rows,key,desc=true) => [...rows].sort((a,b) => ((number(a[key]) ?? -Infinity)-(number(b[key]) ?? -Infinity))*(desc?-1:1));
const level = r => [r.level1,r.level2,r.level3].filter(Boolean).join(' × ') || '合计';
const dimension = k => dimLabels.get(k) || ({landmark24_days_band:'活跃日期',landmark24_core_band:'任一核心行为',landmark24_page_band:'进入提单页',landmark24_amount_band:'更改金额',landmark24_term_band:'切换期次',landmark24_plan_band:'查看还款计划'})[k] || k;
const rowSample = r => `${r.recall_n!=null?`召回 ${count(r.recall_n)}`:`提单 ${count(r.submit_n)}`} · 到期 ${count(r.due_orders)}`;
const keyLabel = {family:'客群',strat:'策略',scope:'分析范围',tier:'组合维度',period:'统计期',batch:'批次',cohort:'观察客群',baseline_window:'前窗天数',metric:'指标',dim1:'特征一',dim2:'特征二',level3:'第三维分组',direction:'方向',validation_status:'验证结果'};
const scopeLabel = {pre_recall:'召回前特征',pre_submit:'提单前特征',post_recall_change:'召回行为变化',post_recall_order_change:'提单行为变化'};
const showVal = (key,v) => key.startsWith('dim') ? (v ? dimension(v) : '不交叉') : key==='scope' ? (scopeLabel[v] || v) : String(v || '合计');
const empty = (message='当前筛选没有可绘制的数据。') => `<div class="viz-empty">${esc(message)}</div>`;
const note = content => `<p class="viz-note">${esc(content)}</p>`;
const legend = items => `<div class="viz-legend">${items.map(([k,c]) => `<span><i style="--legend:${c}"></i>${esc(k)}</span>`).join('')}</div>`;
const box = (title,body,help='') => `<article class="viz-box"><h4>${esc(title)}</h4>${help?note(help):''}${body}</article>`;
const grid = (items,extra='') => `<div class="viz-grid ${extra}">${items.join('')}</div>`;
const kpis = items => `<div class="viz-kpis">${items.map(([label,value,hint='']) => `<article><p>${esc(label)}</p><strong>${esc(value)}</strong>${hint?`<small>${esc(hint)}</small>`:''}</article>`).join('')}</div>`;

// A small local chart filter preserves the table's exact input rows, while allowing unambiguous comparisons inside one stratum.
function sliced(host, rows, specs, key, render) {
  const state = preferences.get(key) || {};
  preferences.set(key, state);
  const controls = document.createElement('div');
  controls.className = 'viz-controls';
  const body = document.createElement('div');
  host.replaceChildren(controls,body);
  const update = () => {
    controls.replaceChildren();
    let subset = rows;
    for (const spec of specs) {
      const [field, preferred, caption] = typeof spec === 'string' ? [spec] : spec;
      const opts = values(subset,field);
      if (!opts.length) continue;
      const candidates = preferred === undefined ? [] : (Array.isArray(preferred) ? preferred : [preferred]);
      const choice = opts.find(v=>String(v)===String(state[field])) ?? candidates.map(c=>opts.find(v=>String(v)===String(c))).find(v=>v!==undefined) ?? opts.find(total) ?? opts[0];
      state[field] = choice;
      if (opts.length>1) {
        const label = document.createElement('label');
        label.textContent = caption || keyLabel[field] || field;
        const select = document.createElement('select');
        opts.forEach(v=>select.add(new Option(showVal(field,v),String(v))));
        select.value=String(choice);
        select.onchange=()=>{state[field]=select.value;update();};
        label.append(select);controls.append(label);
      }
      subset = subset.filter(r => String(r[field]) === String(choice));
    }
    controls.hidden = controls.childElementCount===0;
    if(!controls.hidden){const caption=document.createElement('span');caption.className='viz-scope-label';caption.textContent='图表展示范围（仅影响下方图形，明细和下载沿用外层筛选）';controls.prepend(caption);}
    body.innerHTML = subset.length ? render(subset,state) : empty();
  };
  update();
}

function bars(rows, key, labelFn, opts={}) {
  const {format=percent, sample=rowSample, color=colors.blue, signed=false, min=null, max=null, limit=16} = opts;
  const data = rows.filter(r=>present(r[key])).slice(0,limit);
  if (!data.length) return empty('该指标在当前分组无有效值。');
  const vals=data.map(r=>Number(r[key]));
  const lo=min??(signed||Math.min(...vals)<0?Math.min(0,...vals):0);
  const hi=max??Math.max(0,...vals);
  const range=hi-lo||1;
  const position=v=>Math.min(100,Math.max(0,(v-lo)/range*100));
  const zero=position(0);
  const content=data.map(r=>{
    const v=Number(r[key]),p=position(v),left=Math.min(zero,p),width=Math.abs(p-zero);
    const c=typeof color==='function'?color(r):v<0&&signed?colors.coral:color;
    const label=labelFn(r),sub=sample(r);
    return `<div class="viz-bar-row" title="${esc(`${label} · ${format(v)}${sub?' · '+sub:''}`)}"><div class="viz-bar-label"><b>${esc(label)}</b>${sub?`<small>${esc(sub)}</small>`:''}</div><div class="viz-track" ${lo<0?`style="--zero:${zero}%"`:''}><i style="left:${left}%;width:${width}%;--bar:${c}"></i></div><strong class="viz-value">${esc(format(v))}</strong></div>`;
  }).join('');
  return `<div class="viz-bars">${content}<div class="viz-axis"><span>${esc(format(lo))}</span><span>${esc(format(hi))}</span></div></div>`;
}

function pairBars(rows, key1, key2, labelFn, opts={}) {
  const {format=percent, sample=rowSample, names=['参考','对比'], colorsPair=[colors.muted,colors.teal], limit=14, max=null} = opts;
  const data=rows.filter(r=>present(r[key1])||present(r[key2])).slice(0,limit);
  if (!data.length) return empty('当前分组无可比较的数值。');
  const vals=data.flatMap(r=>[number(r[key1]),number(r[key2])]).filter(x=>x!==null);
  const lo=Math.min(0,...vals),hi=max??Math.max(0,...vals),range=hi-lo||1;
  const pos=v=>Math.max(0,Math.min(100,(v-lo)/range*100));
  const zero=pos(0);
  const lane=(r,k,i)=>{
    const v=number(r[k]), p=pos(v??0);
    return `<div class="viz-pair-lane"><div class="viz-track" ${lo<0?`style="--zero:${zero}%"`:''}>${v===null?'':`<i style="left:${Math.min(zero,p)}%;width:${Math.abs(p-zero)}%;--bar:${colorsPair[i]}"></i>`}</div><strong>${esc(format(v))}</strong></div>`;
  };
  return legend(names.map((n,i)=>[n,colorsPair[i]]))+`<div class="viz-pairs">${data.map(r=>`<div class="viz-pair-row" title="${esc(`${labelFn(r)} · ${names[0]} ${format(r[key1])} · ${names[1]} ${format(r[key2])}`)}"><div class="viz-bar-label"><b>${esc(labelFn(r))}</b><small>${esc(sample(r))}</small></div><div>${lane(r,key1,0)}${lane(r,key2,1)}</div></div>`).join('')}<div class="viz-axis"><span>${esc(format(lo))}</span><span>${esc(format(hi))}</span></div></div>`;
}

function forest(rows, valueKey, loKey, hiKey, labelFn, opts={}) {
  const {format=points, sample=rowSample, limit=16, color=colors.teal}=opts;
  const data=rows.filter(r=>present(r[valueKey])).slice(0,limit);
  if (!data.length) return empty('暂无可以绘制的点估计。');
  let vals=data.flatMap(r=>[number(r[valueKey]),number(r[loKey]),number(r[hiKey])]).filter(v=>v!==null);
  const abs=Math.max(0.01,...vals.map(Math.abs))*1.06;
  const W=850, L=255, R=155, top=15, rowH=43, bottom=27, H=top+data.length*rowH+bottom;
  const x=v=>L+(Number(v)+abs)/(2*abs)*(W-L-R), x0=x(0);
  const tickList=[-abs,-abs/2,0,abs/2,abs];
  const lines=tickList.map(t=>`<line x1="${x(t)}" x2="${x(t)}" y1="${top-5}" y2="${H-bottom}" class="${t===0?'viz-zero':'viz-gridline'}"/><text x="${x(t)}" y="${H-7}" text-anchor="middle" class="viz-tick">${esc(format(t))}</text>`).join('');
  const plotted=data.map((r,i)=>{
    const p=Number(r[valueKey]), lo=number(r[loKey]), hi=number(r[hiKey]), y=top+i*rowH+15, lab=labelFn(r), sub=sample(r);
    const clipped=lab.length>21?lab.slice(0,20)+'…':lab;
    const c=typeof color==='function'?color(r):color;
    return `<g><title>${esc(`${lab} · ${format(p)} · 95% CI ${format(lo)} 至 ${format(hi)} · ${sub}`)}</title><text x="5" y="${y-2}" class="viz-lab">${esc(clipped)}</text><text x="5" y="${y+13}" class="viz-small">${esc(sub.length>34?sub.slice(0,33)+'…':sub)}</text>${lo!==null&&hi!==null?`<path d="M ${x(lo)} ${y} H ${x(hi)} M ${x(lo)} ${y-4} V ${y+4} M ${x(hi)} ${y-4} V ${y+4}" stroke="${c}" stroke-width="2" fill="none" opacity=".8"/>`:''}<circle cx="${x(p)}" cy="${y}" r="4.8" fill="${c}" stroke="#132334" stroke-width="1.1"/><text x="${W-8}" y="${y-2}" text-anchor="end" class="viz-lab">${esc(format(p))}</text><text x="${W-8}" y="${y+11}" text-anchor="end" class="viz-small">${lo!==null&&hi!==null?esc(`${format(lo)} ~ ${format(hi)}`):'区间缺失'}</text></g>`;
  }).join('');
  return `<div class="viz-scroll"><svg class="viz-svg viz-forest" viewBox="0 0 ${W} ${H}" role="img" aria-label="差异点估计及置信区间">${lines}${plotted}</svg></div>`;
}

function trend(rows, key, domain, groupField, xField, opts={}) {
  const {format=percent, sample=rowSample, min=null, max=null, groups=null, incomplete=null, labelX=v=>v, tickStep=1}=opts;
  const vals=rows.filter(r=>present(r[key])).map(r=>Number(r[key]));
  if (!vals.length) return empty('暂无该指标的数据。');
  const W=820,L=78,R=24,top=15,bottom=41,H=255;
  let lo=min??Math.min(0,...vals),hi=max??Math.max(...vals);
  if (hi===lo) hi=lo+1;
  if (min===null) lo-=Math.abs(hi-lo)*.05;
  if (max===null) hi+=Math.abs(hi-lo)*.1;
  const x=i=>domain.length===1?W/2:L+i/(domain.length-1)*(W-L-R), y=v=>top+(hi-v)/(hi-lo)*(H-top-bottom);
  const series=groups||values(rows,groupField);
  const yvalues=Array.from({length:5},(_,i)=>lo+i*(hi-lo)/4);
  const axes=yvalues.map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="viz-gridline"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" class="viz-tick">${esc(format(v))}</text>`).join('');
  const labels=domain.map((t,i)=>{if(i%tickStep!==0&&i!==domain.length-1)return '';if(tickStep>1&&i>=domain.length-2&&i!==domain.length-1)return '';const isLast=incomplete&&String(t)===String(incomplete);return `<text x="${x(i)}" y="${H-16}" text-anchor="middle" class="${isLast?'viz-incomplete':'viz-tick'}">${esc(labelX(t))}</text>`;}).join('');
  const mark=incomplete&&domain.includes(incomplete)?`<rect x="${x(domain.indexOf(incomplete))-10}" y="${top}" width="20" height="${H-top-bottom}" fill="${colors.gold}" opacity=".13"/>`:'';
  const plots=series.map((g,idx)=>{
    const c=seriesColors[idx%seriesColors.length];
    const map=new Map(rows.filter(r=>r[groupField]===g).map(r=>[r[xField],r]));
    let path='',last=false,marks='';
    for(let i=0;i<domain.length;i++){
      const r=map.get(domain[i]);
      if(!r||!present(r[key])){last=false;continue;}
      const px=x(i),py=y(Number(r[key]));path+=`${last?' L':' M'}${px},${py}`;last=true;
      marks+=`<circle cx="${px}" cy="${py}" r="3.6" stroke="#101c29" stroke-width="1" fill="${c}"><title>${esc(`${g} · ${domain[i]}：${format(r[key])} · ${sample(r)}`)}</title></circle>`;
    }
    return `<path d="${path}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>${marks}`;
  }).join('');
  return legend(series.map((g,i)=>[g,seriesColors[i%seriesColors.length]]))+`<div class="viz-scroll"><svg class="viz-svg viz-trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="分组趋势图">${mark}${axes}${plots}${labels}</svg></div>`;
}

function heatmap(rows,key,opts={}) {
  const {format=percent}=opts;
  const data=rows.filter(r=>r.level1&&r.level2);
  const x=values(data,'level2'),y=values(data,'level1');
  if (!data.length||x.length*y.length>240) return empty('分组过多或不足以形成热力图，请缩小维度筛选范围。');
  const vs=data.filter(r=>present(r[key])).map(r=>Number(r[key]));
  if(!vs.length)return empty('该分组没有有效指标。');
  const max=Math.max(.01,...vs.map(Math.abs)), matrix=new Map(data.map(r=>[JSON.stringify([r.level1,r.level2]),r]));
  const cell=(r,key)=>{
    if(!r||!present(r[key]))return `<span class="viz-heat-missing" title="数据未披露或无结果">—</span>`;
    const v=Number(r[key]), red=key==='overdue_rate'||(key==='profit_rate'&&v<0);
    const c=red?'246,135,115':'53,208,194',strength=.12+.55*Math.abs(v)/max;
    return `<span class="viz-heat-cell" style="background:rgba(${c},${strength.toFixed(2)})" title="${esc(`${r.level1} × ${r.level2} · ${format(v)} · ${rowSample(r)}`)}">${esc(format(v))}<small>${esc(key==='submit_rate'?`召回 ${count(r.recall_n)}`:`到期 ${count(r.due_orders)}`)}</small></span>`;
  };
  return note(`列：${dimension(data[0].dim2)} · 行：${dimension(data[0].dim1)} · 颜色深浅表示指标绝对值（面板内标尺）`)+`<div class="viz-scroll"><div class="viz-heatmap" style="--cols:${x.length}"><span></span>${x.map(v=>`<b>${esc(v)}</b>`).join('')}${y.map(v=>`<b>${esc(v)}</b>${x.map(k=>cell(matrix.get(JSON.stringify([v,k])),key)).join('')}`).join('')}</div></div>`;
}

function scatter(rows,xKey,yKey,labelFn,opts={}) {
  const {sizeKey='due_orders',limit=80,xLabel='提单率差',yLabel='盈利率差',colorFn=r=>!present(r.overdue_delta)?colors.muted:Number(r.overdue_delta)>0?colors.coral:colors.teal}=opts;
  const data=rows.filter(r=>present(r[xKey])&&present(r[yKey])).slice(0,limit);
  if (!data.length) return empty('当前筛选无两个指标都有效的匹配样本。');
  const W=640,H=320,L=83,R=23,T=13,B=49;
  const maxX=Math.max(.012,...data.map(r=>Math.abs(Number(r[xKey]))))*1.08;
  const maxY=Math.max(.012,...data.map(r=>Math.abs(Number(r[yKey]))))*1.08;
  const x=v=>L+(v+maxX)/(2*maxX)*(W-L-R),y=v=>T+(maxY-v)/(2*maxY)*(H-T-B);
  const maxSize=Math.max(1,...data.map(r=>Math.max(0,number(r[sizeKey])??0)));
  const axes=[-1,-.5,0,.5,1].map(a=>`<line x1="${x(maxX*a)}" y1="${T}" x2="${x(maxX*a)}" y2="${H-B}" class="${a===0?'viz-zero':'viz-gridline'}"/><text x="${x(maxX*a)}" y="${H-B+15}" text-anchor="middle" class="viz-tick">${esc(points(maxX*a))}</text><line x1="${L}" y1="${y(maxY*a)}" x2="${W-R}" y2="${y(maxY*a)}" class="${a===0?'viz-zero':'viz-gridline'}"/><text x="${L-8}" y="${y(maxY*a)+4}" text-anchor="end" class="viz-tick">${esc(points(maxY*a))}</text>`).join('');
  const circles=[...data].sort((a,b)=>(number(b[sizeKey])??0)-(number(a[sizeKey])??0)).map(r=>`<circle cx="${x(Number(r[xKey]))}" cy="${y(Number(r[yKey]))}" r="${3+Math.sqrt(Math.max(0,number(r[sizeKey])??0)/maxSize)*7}" fill="${colorFn(r)}" fill-opacity=".8" stroke="#0d1826" stroke-width=".8"><title>${esc(`${labelFn(r)} · ${xLabel} ${points(r[xKey])} · ${yLabel} ${points(r[yKey])} · 样本 ${count(r[sizeKey])}`)}</title></circle>`).join('');
  return `<div class="viz-scroll"><svg class="viz-svg viz-scatter" viewBox="0 0 ${W} ${H}" role="img" aria-label="差异象限散点图">${axes}${circles}<text x="${(L+W-R)/2}" y="${H-4}" text-anchor="middle" class="viz-axislabel">${esc(xLabel)}</text><text x="15" y="${(H-B+T)/2}" transform="rotate(-90 15 ${(H-B+T)/2})" text-anchor="middle" class="viz-axislabel">${esc(yLabel)}</text></svg></div>`;
}

function overview(host,rows){
  const r=rows.find(r=>total(r.strat));if(!r){host.innerHTML=empty();return;}
  const stages=keys=>keys.map(([k,label])=>({label,value:r[k]}));
  host.innerHTML=grid([
    box('召回人次与首提人次',bars(stages([['recall_n','召回人次'],['submit_n','三日首提人次']]),'value',x=>x.label,{format:count,sample:()=>'',color:colors.blue}),`首提率 ${percent(r.submit_rate)} · 含最新未成熟批次`),
    box('订单转化及到期进度',bars(stages([['apply_orders','提单订单'],['funded_orders','成功放款'],['due_orders','已到期']]),'value',x=>x.label,{format:count,sample:()=>'',color:colors.teal}),`到期成熟率 ${percent(r.maturity_rate)} · 分母为放款订单`)
  ]);
}
function batch(host,rows){
  sliced(host,rows,[['strat','合计']],'batch',by=>{
  const domain=values(by,'batch').sort(),groups=values(by,'family').sort((a,b)=>total(a)?-1:total(b)?1:String(a).localeCompare(String(b)));
  return note('每条线以当前策略及对应客群的该日期聚合数据为准；1219 标记为未完成三日观察，风险缺失以断点表示。')+grid([
    box('批次三日首提率',trend(by,'submit_rate',domain,'family','batch',{min:0,groups,incomplete:'1219',sample:r=>`首提 ${count(r.submit_n)} / 召回 ${count(r.recall_n)}`})),
    box('批次本金加权盈利率',trend(by,'profit_rate',domain,'family','batch',{groups,incomplete:'1219',sample:r=>`到期 ${count(r.due_orders)} · 本金 ${count(r.due_principal)}`})),
    box('批次到期逾期率',trend(by,'overdue_rate',domain,'family','batch',{min:0,groups,incomplete:'1219',sample:r=>`逾期 ${count(r.overdue_n)} / 到期 ${count(r.due_orders)}`})),
    box('批次订单到期成熟率',trend(by,'maturity_rate',domain,'family','batch',{min:0,max:1,groups,incomplete:'1219',sample:r=>`到期 ${count(r.due_orders)} / 放款 ${count(r.funded_orders)}`}))
  ]);
  });
}
function sensitivity(host,rows){
  sliced(host,rows,[['family','全部']],'sensitivity',(subset)=>{
    const grouped=new Map();for(const r of subset){const x=grouped.get(r.strat)||{strat:r.strat};const s=r.period==='原统一口径'?'a':'b';for(const key of ['profit_rate','overdue_rate','due_orders','zero_principal_rate']) x[`${s}_${key}`]=r[key];grouped.set(r.strat,x);}
    const data=[...grouped.values()].sort((a,b)=>total(a.strat)?-1:total(b.strat)?1:(b.a_due_orders||0)-(a.a_due_orders||0));
    const opt={names:['原统一口径','剔除12/20到期订单'],sample:r=>`到期 ${count(r.a_due_orders)} → ${count(r.b_due_orders)}`};
    return note('仅绘制外层筛选中的口径；某一侧缺失以 — 表示。两套口径分别使用对应到期订单和本金分母。')+grid([box('盈利率敏感性',pairBars(data,'a_profit_rate','b_profit_rate',r=>r.strat,opt)),box('逾期率敏感性',pairBars(data,'a_overdue_rate','b_overdue_rate',r=>r.strat,opt))]);
  });
}
function explore(host,rows){
  sliced(host,rows,[['family','全部'],['strat','合计'],['dim1'],['dim2'],['dim3'],['level3']],'explore',(data)=>{
    const group=data[0],by=sortBy(data,'due_orders');
    const hasRecall=data.some(r=>present(r.submit_rate));
    const title=`可视化分组：${group.family} · ${group.strat} · ${[group.dim1,group.dim2,group.dim3].filter(Boolean).map(dimension).join(' × ')}${group.dim3?`（${group.level3}）`:''}`;
    const keys=hasRecall?[["submit_rate","三日提单率"],["profit_rate","到期盈利率"],["overdue_rate","到期逾期率"]]:[["profit_rate","到期盈利率"],["overdue_rate","到期逾期率"],["zero_principal_rate","零回款本金占比"]];
    const panels=keys.map(([k,t])=>box(t,group.dim2?heatmap(data,k):bars(by,k,level,{color:k==='overdue_rate'?colors.coral:k==='submit_rate'?colors.blue:colors.teal,limit:18,sample:rowSample}),group.dim2?'':`按到期单量降序选取前 ${Math.min(by.length,18)} 个分组`));
    return note(title+'。所有面板使用上方筛选后的原始聚合行；图形按单一客群及策略展示。')+grid(panels,'viz-three');
  });
}
function dimensionHighlights(host,rows){
  sliced(host,rows,[['scope','pre_recall'],['family','全部']],'dimensions',(data)=>{
    const top=sortBy(data,'profit_gap').slice(0,12);
    const sample=r=>`${r.low_level1} (${count(r.low_due_orders)}笔) → ${r.high_level1} (${count(r.high_due_orders)}笔)`;
    return grid([box('低/高盈利分箱对比',pairBars(top,'low_profit_rate','high_profit_rate',r=>r.dimension_label||dimension(r.dimension),{names:['低盈利分箱','高盈利分箱'],sample})),box('相同分箱下的逾期率差',bars(top,'overdue_gap',r=>r.dimension_label||dimension(r.dimension),{format:points,signed:true,sample,color:r=>Number(r.overdue_gap)>0?colors.coral:colors.teal}))])+note(`按盈利率差排序，展示 ${top.length} 个维度；分箱名与到期单量随图显示。`);
  });
}
function cross(host,rows){
  sliced(host,rows,[['family','活跃'],['tier','双维']],'cross',(data)=>{
    const top=sortBy(data,'support_score');
    const label=r=>`${r.strat} · ${r.condition}`;
    const sample=r=>`对比两组到期 ${count(r.due_orders)} / ${count(r.rest_due_orders)}`;
    return grid([box('盈利—逾期差异象限',scatter(top,'overdue_delta','profit_delta',label,{xLabel:'逾期率差',yLabel:'盈利率差'}), '正盈利差、负逾期差位于左上象限；点大小代表到期单量。珊瑚色代表逾期率上升，青色代表逾期率未上升。'),box('重点组合盈利差',bars(top,'profit_delta',label,{format:points,signed:true,sample,limit:9,color:r=>Number(r.profit_delta)<0?colors.coral:colors.teal}),`当前共 ${data.length} 个组合，按探索支持值展示前9个。`)]);
  });
}
function behavior(host,rows){
  sliced(host,rows,[['family','全部'],['strat','合计'],['cohort','已提单'],['period','完整三日批次'],['baseline_window','3']],'behavior',(data)=>{
    const frequency=data.filter(r=>r.rate_basis==='每24小时次数'),days=data.filter(r=>r.rate_basis?.includes('比例'));
    const opt={names:['前置窗口','后续窗口'],sample:r=>`观察 ${count(r.n)} 人次`};
    const cards=[];
    if(frequency.length)cards.push(box('行为频次 · 每24小时次数',pairBars(frequency,'pre_rate','post_rate',r=>r.metric,{...opt,format:fixed})));
    if(days.length)cards.push(box('活跃日期占比 · 每观察自然日',pairBars(days,'pre_rate','post_rate',r=>r.metric,opt)));
    if(data.some(r=>present(r.pre_active_rate)))cards.push(box('发生该行为的人次占比',pairBars(data,'pre_active_rate','post_active_rate',r=>r.metric,opt)));
    return grid(cards)+note('前后实际观察时长已由原统计标准化；前后发生率面板使用观察人次为分母。');
  });
}
function landmark(host,rows){
  const single=rows.filter(r=>r.dim1&&!r.dim2&&!r.dim3);
  const chartData=single.length?single:rows;
  const filters=[['family','全部'],['strat','合计']];
  if(!single.length&&rows.some(r=>r.dim2)) filters.push(['dim1'],['dim2'],['level2']);
  sliced(host,chartData,filters,'landmark',(data)=>{
    const grouped=new Map();for(const r of data){if(!r.dim1||!['有','无'].includes(r.level1))continue;const z=grouped.get(r.dim1)||{dim1:r.dim1};const p=r.level1==='有'?'a':'b';z[p]=r.submit_rate;z[`${p}_n`]=r.recall_n;z[`${p}_lo`]=r.submit_ci_lo;z[`${p}_hi`]=r.submit_ci_hi;grouped.set(r.dim1,z);}
    const rr=[...grouped.values()];
    if(!rr.length)return box('24小时地标后续转化率',bars(sortBy(data,'recall_n'),'submit_rate',r=>`${dimension(r.dim1)} · ${level(r)}`,{limit:20}));
    return box('D0是否发生行为 × D1–D2提单率',pairBars(rr,'b','a',r=>dimension(r.dim1),{names:['D0无行为','D0有行为'],sample:r=>`召回 ${count(r.b_n)} / ${count(r.a_n)} 人次`}), '地标人群仅纳入首日满24小时且未提单者；观察后续两日转化。');
  });
}
function standardized(host,rows){
  sliced(host,rows,[['family','全部'],['baseline_window','3'],['metric','核心行为']],'standardized',(data)=>{
    const rr=sortBy(data,'common_n');const sample=r=>`共同支持 ${count(r.common_n)} · 覆盖 ${percent(r.common_coverage)}`;
    return grid([box('本策略与base的前后频次变化',pairBars(rr,'base_delta','raw_delta',r=>r.strat,{format:fixed,names:['base变化','本策略变化'],sample})),box('共同支持调整后变化差',bars(rr,'adjusted_delta',r=>r.strat,{format:fixed,signed:true,sample,color:r=>Number(r.adjusted_delta)>=0?colors.teal:colors.coral}))])+note('各图仅显示当前行为指标，每24小时次数；覆盖较低的策略据此保守解读。');
  });
}
function experiment(host,rows){
  sliced(host,rows,[['family','活跃'],['batch','1130']],'experiment',(data)=>{
    const groups=new Map();for(const r of data){const z=groups.get(r.test_id)||{test_id:r.test_id,test_label:r.test_label};const p=String(r.arm).includes('对照')?'a':String(r.arm).includes('实验')?'b':null;if(!p)continue;for(const k of ['submit_rate','profit_rate','overdue_rate','recall_n','due_orders'])z[`${p}_${k}`]=r[k];groups.set(r.test_id,z);}
    const rr=[...groups.values()];const label=r=>`${r.test_id} ${r.test_label||''}`;const conversion={names:['对照标签','实验标签'],sample:r=>`召回 ${count(r.a_recall_n)} / ${count(r.b_recall_n)} 人次`};const quality={...conversion,sample:r=>`到期 ${count(r.a_due_orders)} / ${count(r.b_due_orders)} 单`};
    return grid([box('实验组与对照组首提率',pairBars(rr,'a_submit_rate','b_submit_rate',label,conversion)),box('实验组与对照组盈利率',pairBars(rr,'a_profit_rate','b_profit_rate',label,quality)),box('实验组与对照组逾期率',pairBars(rr,'a_overdue_rate','b_overdue_rate',label,quality))],'viz-three')+note('仅展示来源名单中的真实组标签；标签随机性及业务一致性仍需核验。缺失一侧的数值以 — 表示；仅有空值的实验在对应面板不绘制。');
  });
}
function expComparison(host,rows){
  sliced(host,rows,[['family','活跃']],'experimentComparison',(data)=>{
    const rr=[...data].sort((a,b)=>String(a.batch).localeCompare(String(b.batch))||String(a.test_id).localeCompare(String(b.test_id)));
    const label=r=>`${r.batch} ${r.test_id}${String(r.full_d3).toLowerCase()==='false'?' · 未满D3':''}`;
    const opt={sample:r=>`参考/对比 ${count(r.reference_n)}/${count(r.compare_n)} 人`,limit:24,color:r=>String(r.full_d3).toLowerCase()==='false'?colors.gold:colors.blue};
    return box('实际实验组首提率差及95%区间',forest(rr,'rate_delta','rate_delta_ci_lo','rate_delta_ci_hi',label,opt),'差值＝对比实验组－参考实验组；零线表示两组无差异，金色点表示三日观察未完整。')+grid([box('到期盈利率差及95%区间',forest(rr,'profit_delta','profit_delta_ci_lo','profit_delta_ci_hi',label,{...opt,sample:r=>`到期 ${count(r.reference_due)}/${count(r.compare_due)} 单`})),box('到期逾期率差及95%区间',forest(rr,'overdue_delta','overdue_delta_ci_lo','overdue_delta_ci_hi',label,{...opt,sample:r=>`到期 ${count(r.reference_due)}/${count(r.compare_due)} 单`}))],'viz-single');
  });
}
function period(host,rows){
  sliced(host,rows,[['family','全部'],['strat','合计']],'period',(data)=>{
    const order=['发现期','留出验证期','最新观察期'];const rr=[...data].sort((a,b)=>order.indexOf(a.period)-order.indexOf(b.period));
    return grid([box('各期三日首提率',bars(rr,'submit_rate',r=>r.period,{sample:r=>`首提 ${count(r.submit_n)} / ${count(r.recall_n)} 人`,color:r=>r.period==='最新观察期'?colors.gold:colors.blue})),box('各期到期成熟率',bars(rr,'maturity_rate',r=>r.period,{max:1,sample:r=>`到期 ${count(r.due_orders)} / 放款 ${count(r.funded_orders)} 单`,color:r=>r.period==='最新观察期'?colors.gold:colors.blue})),box('各期本金加权盈利率',bars(rr,'profit_rate',r=>r.period)),box('各期到期逾期率',bars(rr,'overdue_rate',r=>r.period,{color:colors.coral}))])+note('最新观察期为1219批次，三日首提率仍在观察中；到期指标缺失处不绘制。');
  });
}
function stratCompare(host,rows){
  sliced(host,rows,[['family','全部'],['strat','20d+10r'],['dim1','funded_before'],['dim2','']],'strategyCompare',(data)=>{
    const supported=data.filter(r=>present(r.profit_delta)&&present(r.submit_delta));
    const rr=sortBy(supported,'matched_n').slice(0,30),sample=r=>`共同支持 ${count(r.matched_n)}人 · ${percent(r.common_coverage)} · 到期 ${count(r.matched_due)}单`;
    const label=r=>`${level(r)}`;
    return note(`当前 ${data.length} 个特征分箱；图表展示同时具备提单与财务差异的 ${rr.length} 个匹配分箱，按共同支持样本排序。相对 base 的差值为百分点。`)+grid([box('共同支持后转化—盈利差异',scatter(rr,'submit_delta','profit_delta',label,{sizeKey:'matched_due'}), '圆点颜色：珊瑚色为逾期率上升，青色为未上升，灰色为缺失。圆点大小为匹配到期单量。'),box('匹配后的盈利率差',bars(rr,'profit_delta',label,{format:points,signed:true,sample,limit:15,color:r=>Number(r.profit_delta)<0?colors.coral:colors.teal})),box('匹配后的逾期率差',bars(rr,'overdue_delta',label,{format:points,signed:true,sample,limit:15,color:r=>Number(r.overdue_delta)>0?colors.coral:colors.teal})),box('相同已观测特征的共同支持覆盖率',bars(sortBy(data,'matched_n'),'common_coverage',label,{sample,limit:15,max:1,color:colors.blue}))]);
  });
}
function validation(host,rows,recs=false){
  const statuses=values(rows,'validation_status'),statusData=statuses.map(s=>({label:s,n:rows.filter(r=>r.validation_status===s).length}));
  const statusBox=box(recs?'进入复测的候选规则':'时间外验证结果分布',bars(statusData,'n',r=>r.label,{format:count,sample:()=>'',color:r=>r.label.includes('同向')?colors.gold:r.label.includes('未复现')?colors.coral:colors.muted,max:rows.length}));
  const chartArea=document.createElement('div');host.innerHTML=statusBox;host.append(chartArea);
  const specs=recs?[]:[['validation_status','同向、区间仍含零']];
  sliced(chartArea,rows,specs,recs?'recommendation':'validation',(data)=>{
    const rr=sortBy(data,'validation_segment_due').slice(0,12);const label=r=>`${r.rule_id} ${r.family} ${r.strat} · ${r.condition}`;
    const sample=r=>`留出到期 ${count(r.validation_segment_due)} / ${count(r.validation_rest_due)}`;
    return note(`显示 ${rr.length}/${data.length} 条规则，按留出到期单量排序，所有差异均与同策略其余人群比较。验证状态为原报告的综合判定，单项区间可能不含零。`)+box('留出盈利率差及95%区间',forest(rr,'validation_profit_delta','validation_profit_ci_lo','validation_profit_ci_hi',label,{sample,limit:12,color:r=>Number(r.validation_profit_delta)>=0?colors.teal:colors.coral})) +grid([box('发现期与留出期盈利差',pairBars(rr,'train_profit_delta','validation_profit_delta',label,{format:points,names:['发现期差异','留出期差异'],sample})),box('留出逾期率差及95%区间',forest(rr,'validation_overdue_delta','validation_overdue_ci_lo','validation_overdue_ci_hi',label,{sample,limit:12,color:r=>Number(r.validation_overdue_delta)>0?colors.coral:colors.teal}))],'viz-single');
  });
}
function recommendations(host,rows){
  const actions=values(rows,'action').map(action=>({action,n:rows.filter(r=>r.action===action).length}));
  const label=r=>`${r.rule_id} ${r.family} ${r.strat} · ${r.condition}`;
  const rr=sortBy(rows,'validation_segment_due');
  host.innerHTML=note('候选规则仅用于下一轮对照复测，其具体动作与相邻策略见下面的策略卡片。')+grid([
    box('候选动作分布',bars(actions,'n',r=>r.action,{format:count,max:rows.length,sample:()=>'',color:r=>r.action.includes('增加')?colors.teal:r.action.includes('减少')?colors.coral:colors.gold})),
    box('各候选规则留出样本量',bars(rr,'validation_segment_due',r=>`${r.rule_id} · ${r.family} ${r.strat}`,{format:count,sample:r=>`${r.action} · 其他分组 ${count(r.validation_rest_due)} 到期单`,color:colors.blue,limit:16})),
    box('留出期逾期—盈利差异',scatter(rr,'validation_overdue_delta','validation_profit_delta',label,{xLabel:'逾期率差',yLabel:'盈利率差',sizeKey:'validation_segment_due',colorFn:r=>r.direction==='价值优良'?colors.teal:colors.coral}),'青色代表价值优良候选，珊瑚色代表风险抬升候选。点大小为留出规则段到期单量。')
  ]);
}
function quality(host,rows){
  const map=new Map(rows.map(r=>[r.item,r.value]));const v=k=>map.get(k);
  const keys=['D3已完整观察的召回人次','D3观察未满的召回人次'];
  const counts=keys.filter(k=>present(v(k))).map(k=>({name:k,value:v(k)}));
  const label=['名单中已有实际T/C标签的召回人次','名单实验标签空字符串人数','名单实验字段缺失人次'].filter(k=>present(v(k))).map(k=>({name:k,value:v(k)}));
  host.innerHTML=kpis([['实际召回人次',count(v('实际纳入召回人次'))],['独立去重UID',count(v('全期去重UID数量（仅说明重复召回规模）'))],['实际纳入批次',count(v('纳入实际批次'))],['数据独立核验',v('抽取端独立聚合财务底数')||'—']])+grid([box('三日观察完整性',bars(counts,'value',r=>r.name,{format:count,sample:()=>'',color:r=>r.name.includes('未满')?colors.gold:colors.teal,max:Number(v('实际纳入召回人次'))||null})),box('名单实际实验字段覆盖',bars(label,'value',r=>r.name,{format:count,sample:()=>'',color:colors.blue,max:Number(v('实际纳入召回人次'))||null}))]);
}
function roster(host,rows){
  const domain=values(rows,'batch').sort();
  host.innerHTML=kpis([['来源批次',`${rows.length} 个客群×日期`],['无效ID行',count(rows.reduce((a,r)=>a+(number(r.invalid_rows)||0),0))],['日期不符行',count(rows.reduce((a,r)=>a+(number(r.date_mismatches)||0),0))],['源日期字段缺失',count(rows.reduce((a,r)=>a+(number(r.missing_source_date_rows)||0),0)),'缺失者采用批次日期']])+box('分客群的实际批内召回人次',trend(rows,'within_batch_users',domain,'family','batch',{format:count,min:0,sample:r=>`源行 ${count(r.source_rows)} · 日期缺失 ${count(r.missing_source_date_rows)}`}));
}
function behaviorSource(host,rows){
  const data=rows.map(r=>({...r,series:'全源日志'}));
  const dates=values(data,'day').sort();const step=Math.ceil(dates.length/14);
    const total=rows.filter(r=>Number(r.source_logs)>0).length;const latest=[...rows].filter(r=>Number(r.source_logs)>0).sort((a,b)=>String(b.day).localeCompare(String(a.day)))[0];
  host.innerHTML=kpis([['统计自然日',count(rows.length)],['有有效日志日期',count(total)],['最新日志日',latest?.day||'—']])+box('全源每日有效日志量',trend(data,'source_logs',dates,'series','day',{format:count,min:0,tickStep:step,labelX:v=>String(v).slice(5),sample:r=>`有效 ${count(r.source_logs)} · 原始 ${count(r.raw_logs)} · ${r.available}`}),'图线覆盖全部业务日，横轴日期每隔约一周标注。');
}
function behaviorCoverage(host,rows){
  const rr=rows.map(r=>({...r,complete_rate:number(r.n)>0&&present(r.complete)?Number(r.complete)/Number(r.n):null,hour_rate:number(r.requested_hours)>0&&present(r.observed_hours)?Number(r.observed_hours)/Number(r.requested_hours):null}));
  const label=r=>`${r.scope} · ${r.window}`,sample=r=>`完整 ${count(r.complete)}/${count(r.n)} · 缺失日志 ${count(r.null_logs)}`;
  host.innerHTML=grid([box('行为窗口完整人次占比',bars(rr,'complete_rate',label,{sample,max:1,color:colors.teal})),box('实际观察小时覆盖',bars(rr,'hour_rate',label,{sample:r=>`实际 ${count(r.observed_hours)} / 请求 ${count(r.requested_hours)} 小时`,max:1,color:colors.blue}))]);
}
function dimensions(host,rows){
  const groups=values(rows,'类型').map(type=>({type,n:rows.filter(r=>r['类型']===type).length}));
  const data=groups.map(r=>({...r,name:r.type||'其他'}));
  host.innerHTML=box('可探索特征按类型分布',bars(data,'n',r=>r.name,{format:count,sample:()=>'',color:colors.blue,limit:groups.length}),`共 ${rows.length} 项统计维度，每项的具体分箱定义见明细。`);
}
const renderers={overviewTable:overview,batchTable:batch,maturitySensitivityTable:sensitivity,exploreTable:explore,dimensionHighlightsTable:dimensionHighlights,crossFindingsTable:cross,behaviorTable:behavior,landmarkTable:landmark,behaviorStandardizedTable:standardized,experimentTable:experiment,experimentComparisonTable:expComparison,periodTable:period,strategyCompareTable:stratCompare,validationTable:(h,r)=>validation(h,r),recommendationTable:recommendations,qualityTable:quality,rosterAuditTable:roster,behaviorSourceCoverageTable:behaviorSource,behaviorWindowCoverageTable:behaviorCoverage,dimensionInventory:dimensions};
window.RecallVisuals={render(id,rows){
  const name=id.replace(/-inner$/,'');
  const host=document.getElementById(`${name}Visual`)||document.getElementById(`${id}Visual`);
  if(!host||!renderers[name])return;
  if(!Array.isArray(rows)||!rows.length){host.innerHTML=empty();return;}
  try{renderers[name](host,rows);}catch(error){console.error('图表渲染失败',name,error);host.innerHTML=empty('可视化加载失败，请查看下方完整数据。');}
}};
})();
