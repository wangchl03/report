'use strict';
const D=window.REPORT_DATA,S=D.statistics;
const $=id=>document.getElementById(id),fmt=n=>Number(n||0).toLocaleString('zh-CN'),pct=v=>v==null?'—':(100*v).toFixed(2)+'%';
const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rate=(k,n)=>n?k/n:null,colors={long:'#6ce1ca',short:'#ffbe78',middle:'#8ca8ed',other:'#64758b'};
const sum=(a,k)=>a.reduce((n,x)=>n+(x[k]||0),0),day=v=>v==null?'未知账期':v+'天';
function bucket(rows,key){const m=new Map();for(const x of rows){const k=key(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x);}return m;}
function metric(rows){return {n:sum(rows,'n'),k:sum(rows,'k'),long:sum(rows.filter(x=>x.selection==='长账期'),'k'),short:sum(rows.filter(x=>x.selection==='短账期'),'k'),middle:sum(rows.filter(x=>x.selection==='中间账期'),'k'),same:sum(rows.filter(x=>x.selection==='同账期多产品'),'k'),other:sum(rows.filter(x=>x.selection.includes('缺失')||x.selection.includes('不在')),'k')};}
function table(headers,rows){return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
function svg(w,h,body,label){return `<svg role="img" aria-label="${esc(label)}" viewBox="0 0 ${w} ${h}">${body}</svg>`;}
function bars(rows,{label='label',value='value',annotation='note',color='#6ce1ca',percent=true}={}){
 if(!rows.length)return '<p class="note">该范围没有可展示的记录。</p>';
 const w=940,h=rows.length*53+30,left=175,right=200,plot=w-left-right,max=Math.max(...rows.map(x=>x[value]||0),percent?0.05:1)*1.1;
 return svg(w,h,rows.map((r,i)=>{let y=i*53+13,raw=r[value],v=raw||0;return `<text x="0" y="${y+17}" fill="#bfd0df" font-size="13">${esc(r[label])}</text><rect x="${left}" y="${y}" width="${plot}" height="27" rx="4" fill="#1a293a"/><rect x="${left}" y="${y}" width="${plot*v/max}" height="27" rx="4" fill="${color}"><title>${esc(r[label])}：${percent?pct(raw):fmt(v)}，${esc(r[annotation]||'')}</title></rect><text x="${left+plot+15}" y="${y+18}" fill="#e7edf5" font-size="14">${percent?pct(raw):fmt(v)}</text><text x="${left+plot+15}" y="${y+36}" fill="#8da4bb" font-size="10">${esc(r[annotation]||'')}</text>`;}).join(''),'分组横向比较');
}
function stack(rows){
 if(!rows.length)return '<p class="note">该范围没有多产品提单记录。</p>';
 const w=940,left=200,plot=570,h=rows.length*64+42;
 return svg(w,h,rows.map((r,i)=>{let x=left,y=i*64+14;let out=`<text x="0" y="${y+13}" fill="#d4e0eb" font-size="12">${esc(r.label)}</text><text x="0" y="${y+31}" fill="#819bb4" font-size="10">${esc(r.note)}</text>`;
 for(const [k,c] of [['long',colors.long],['short',colors.short],['middle',colors.middle],['other',colors.other]]){const width=r.k?plot*r[k]/r.k:0;out+=`<rect x="${x}" y="${y}" width="${width}" height="29" fill="${c}"><title>${esc(r.label)} ${esc(k)}：${fmt(r[k])} / ${fmt(r.k)}（${pct(rate(r[k],r.k))}）</title></rect>`;if(width>65)out+=`<text x="${x+width/2}" y="${y+19}" text-anchor="middle" fill="#10202c" font-size="11">${pct(rate(r[k],r.k))}</text>`;x+=width;}
 return out+`<text x="${left+plot+14}" y="${y+20}" fill="#c4d4e3" font-size="12">${fmt(r.k)}笔提单</text>`;}).join(''),'多产品提单长短账期构成');
}
function trend(rows){
 const months=[...new Set(rows.map(x=>x.month))].sort(),w=940,h=280,left=70,top=25,ph=185,pw=780;
 let out='';for(let i=0;i<=4;i++){let y=top+ph-i*ph/4;out+=`<line x1="${left}" y1="${y}" x2="${left+pw}" y2="${y}" stroke="#24364a"/><text x="${left-12}" y="${y+4}" text-anchor="end" fill="#8aa1b8" font-size="11">${i*25}%</text>`;}
 months.forEach((m,i)=>{let x=left+(months.length>1?i*pw/(months.length-1):pw/2);out+=`<text x="${x}" y="${top+ph+27}" text-anchor="middle" fill="#9cb2c6" font-size="12">${esc(m)}</text>`;});
 const monthLabels=new Map(months.map(m=>[m,[]]));
 for(const [group,c] of [['单产品',colors.long],['多产品',colors.short]]){
  const points=[];
  months.forEach((m,i)=>{
   const z=metric(rows.filter(x=>x.month===m&&x.group===group));if(!z.n)return;
   const x=left+(months.length>1?i*pw/(months.length-1):pw/2),y=top+ph*(1-z.k/z.n),value=pct(z.k/z.n),tip=`${m} ${group} ${fmt(z.k)}/${fmt(z.n)}，${value}`;
   points.push(`${x},${y}`);monthLabels.get(m).push({x,y,value,group,color:c,tip});
   out+=`<circle cx="${x}" cy="${y}" r="5" fill="${c}"><title>${tip}</title></circle>`;
  });
  out+=`<polyline points="${points.join(' ')}" fill="none" stroke="${c}" stroke-width="2" opacity=".7"/>`;
 }
 for(const [month,labels] of monthLabels){
  labels.sort((a,b)=>a.y-b.y);
  if(labels.length===2&&labels[0].value===labels[1].value){
   labels.splice(0,2,{...labels[0],group:'单产品、多产品',color:'#dce6ef',tip:labels.map(p=>p.tip).join('；')});
  }
  labels.forEach(p=>{p.labelY=p.y-11;});
  if(labels.length===2&&labels[1].y-labels[0].y<24){
   labels[1].labelY=labels[1].y+20;
   if(labels[1].labelY>top+ph+9){
    labels[1].labelY=labels[1].y-11;
    labels[0].labelY=Math.min(labels[0].labelY,labels[1].labelY-18);
   }
  }
  for(const p of labels)out+=`<text class="trend-label" data-month="${esc(month)}" data-value="${p.value}" x="${p.x}" y="${p.labelY}" text-anchor="middle" fill="${p.color}" font-size="12" stroke="#121d2b" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${p.value}<title>${esc(p.tip)}</title></text>`;
 }
 return svg(w,h,out,'按获额月份的累计提单率');
}
function heatmap(rows){
 const dual=rows.filter(x=>x.group==='多产品'&&x.products.length===2);const volume=new Map();for(const r of dual)for(const p of r.products)volume.set(p,(volume.get(p)||0)+r.n);
 const ids=[...volume].sort((a,b)=>b[1]-a[1]).slice(0,7).map(x=>x[0]);if(!ids.length)return '<p class="note">该范围没有双产品组合。</p>';
 const size=74,left=132,top=42,w=left+ids.length*size+20,h=top+ids.length*size+27;let out='';
 ids.forEach((p,i)=>{out+=`<text x="${left+i*size+size/2}" y="25" text-anchor="middle" fill="#b7cadb" font-size="11">${esc(p)}</text><text x="120" y="${top+i*size+size/2+5}" text-anchor="end" fill="#b7cadb" font-size="11">选择${esc(p)}</text>`;
 ids.forEach((q,j)=>{const z=dual.filter(r=>r.products.includes(p)&&r.products.includes(q)),n=i===j?0:sum(z,'k'),k=sum(z.filter(r=>r.chosen===p),'k'),v=rate(k,n),x=left+j*size,y=top+i*size;out+=`<rect x="${x+2}" y="${y+2}" width="${size-4}" height="${size-4}" rx="5" fill="${v==null?'#142236':`hsl(167 36% ${16+v*28}%)`}"><title>${p} + ${q}：选择${p} ${fmt(k)}/${fmt(n)}，${pct(v)}</title></rect><text x="${x+size/2}" y="${y+size/2+4}" text-anchor="middle" fill="#e7f6f1" font-size="12">${pct(v)}</text>`;});});
 return svg(w,h,out,'双产品组合内的实际选择占比热力图');
}
function chooseRows(rows){const out=[];for(const [combo,xs] of bucket(rows.filter(x=>x.group==='多产品'),x=>x.combo)){const z=metric(xs),first=xs[0];out.push({combo,days:first.days,products:first.products,...z});}return out.sort((a,b)=>b.n-a.n);}
function selectedRows(rows){const out=[];for(const z of chooseRows(rows)){const xs=rows.filter(x=>x.combo===z.combo&&x.group==='多产品');for(let i=0;i<z.products.length;i++){const p=z.products[i],k=sum(xs.filter(x=>x.chosen===p),'k');out.push([z.products.join(' + '),z.days.map(day).join(' + '),p,day(z.days[i]),fmt(z.n),fmt(z.k),fmt(k),pct(rate(k,z.k)),pct(rate(k,z.n))]);}}return out;}
function render(){
 const scope=$('scope').value,month=$('month').value,mature=$('mature').checked;
 const rows=D.cube.filter(x=>(scope!=='after_loss'||!x.before)&&(month==='all'||x.month===month)&&(!mature||x.mature3));
 const single=metric(rows.filter(x=>x.group==='单产品')),multi=metric(rows.filter(x=>x.group==='多产品')),all=metric(rows),sr=rate(single.k,single.n),mr=rate(multi.k,multi.n),diff=sr==null||mr==null?null:100*(mr-sr);
 $('scopeNote').textContent=(scope==='after_loss'?'只保留获额时已发生过合格二次流失的订单。':'保留这些流失事件涉及用户从最早召回日起的全部获额，包含流失认定前的回看订单。')+(mature?' 仅展示已观察至少72小时的获额。':' 展示截至共同观测截止的累计转化。');
 $('kpiSingle').textContent=pct(sr);$('kpiSingleN').textContent=`${fmt(single.k)} / ${fmt(single.n)}笔`;
 $('kpiMulti').textContent=pct(mr);$('kpiMultiN').textContent=`${fmt(multi.k)} / ${fmt(multi.n)}笔`;
 $('kpiLong').textContent=pct(rate(multi.long,multi.k));$('kpiLongN').textContent=`${fmt(multi.long)} / ${fmt(multi.k)}笔多产品提单`;
 $('kpiShort').textContent=pct(rate(multi.short,multi.k));$('kpiShortN').textContent=`${fmt(multi.short)} / ${fmt(multi.k)}笔多产品提单`;
 $('compareFinding').textContent=diff==null?'当前筛选范围缺少可比较订单。':`多产品累计提单率${diff>=0?'高于':'低于'}单产品${Math.abs(diff).toFixed(2)}个百分点；两组产品和获额时间构成不同。`;
 const terms=[...bucket(rows.filter(x=>x.group==='单产品'),x=>x.days[0]??'未知')].map(([d,xs])=>({days:d,...metric(xs)})).sort((a,b)=>(a.days==='未知'?999:+a.days)-(b.days==='未知'?999:+b.days));
 const substantial=terms.filter(x=>x.n>=100).sort((a,b)=>b.k/b.n-a.k/a.n),best=substantial[0],worst=substantial.at(-1);
 $('termFinding').textContent=best?`在获额数不少于100笔的单产品账期中，${day(best.days)}提单率最高，为${pct(best.k/best.n)}；${day(worst.days)}为${pct(worst.k/worst.n)}。`:'当前筛选范围的单产品账期样本不足100笔，先看实际分子、分母。';
 $('choiceFinding').textContent=`多产品提单中，长账期占${pct(rate(multi.long,multi.k))}，短账期占${pct(rate(multi.short,multi.k))}；同账期、中间档及无法归类共${fmt(multi.middle+multi.same+multi.other)}笔。`;
 $('findingCompare').textContent=$('compareFinding').textContent;$('findingTerm').textContent=$('termFinding').textContent;$('findingChoice').textContent=$('choiceFinding').textContent;
 const comparable=D.cube.filter(x=>(month==='all'||x.month===month)&&(!mature||x.mature3));
 const compareRate=(xs,g)=>{const z=metric(xs.filter(x=>x.group===g));return pct(rate(z.k,z.n));};
 const post=comparable.filter(x=>!x.before);
 $('findingScope').textContent=`召回后全程：单产品${compareRate(comparable,'单产品')}、多产品${compareRate(comparable,'多产品')}；流失认定后：单产品${compareRate(post,'单产品')}、多产品${compareRate(post,'多产品')}。两个范围分别计算。`;
 $('conversionChart').innerHTML=bars([{label:'单产品',value:sr,note:`${fmt(single.k)} / ${fmt(single.n)}笔`},{label:'多产品',value:mr,note:`${fmt(multi.k)} / ${fmt(multi.n)}笔`}]);
 $('termChart').innerHTML=bars(terms.map(x=>({label:day(x.days),value:rate(x.k,x.n),note:`${fmt(x.k)} / ${fmt(x.n)}笔`})),{color:'#8ca8ed'});
 const combos=chooseRows(rows);$('comboChart').innerHTML=stack(combos.slice(0,8).map(x=>({...x,label:x.days.map(day).join(' + '),note:x.products.join(' + '),other:x.same+x.other})));
 $('heatmap').innerHTML=heatmap(rows);$('trendChart').innerHTML=trend(rows);
 $('conversionTable').innerHTML=table(['产品类型','获额订单数','提单订单数','累计提单率','长账期提单','短账期提单'],[['单产品',fmt(single.n),fmt(single.k),pct(sr),'—','—'],['多产品',fmt(multi.n),fmt(multi.k),pct(mr),fmt(multi.long),fmt(multi.short)]]);
 $('termTable').innerHTML=table(['账期','获额订单数','提单订单数','提单率'],terms.map(x=>[day(x.days),fmt(x.n),fmt(x.k),pct(rate(x.k,x.n))]));
 const byProduct=[...bucket(rows.filter(x=>x.group==='单产品'),x=>x.products[0])].map(([p,xs])=>({p,days:xs[0].days[0],...metric(xs)})).sort((a,b)=>b.n-a.n);
 $('productTable').innerHTML=table(['单产品编号','账期','获额订单数','提单订单数','提单率'],byProduct.map(x=>[x.p,day(x.days),fmt(x.n),fmt(x.k),pct(rate(x.k,x.n))]));
 $('choiceTable').innerHTML=table(['获额产品组合','账期组合','选择产品','选择账期','获额订单数','提单订单数','选择笔数','提单选择占比','获额到选择转化率'],selectedRows(rows));
 $('monthlyTable').innerHTML=table(['获额月份','产品类型','获额订单数','提单订单数','提单率'],[...bucket(rows,x=>x.month+'|'+x.group)].sort().map(([k,xs])=>{let z=metric(xs);return [...k.split('|'),fmt(z.n),fmt(z.k),pct(rate(z.k,z.n))];}));
 const unknown=all.n-single.n-multi.n;
 $('activeCount').textContent=`当前展示 ${fmt(all.n)}笔获额 / ${fmt(all.k)}笔提单`+(unknown?`；其中产品信息缺失${fmt(unknown)}笔，未归入单、多产品比较。`:'');
 window.CURRENT_SUMMARY={scope,month,mature,single,multi,all};
}
function init(){
 const l=S.lifecycle,events=l.overall.qualified_churn_events_all_history,users=l.overall.qualified_churn_users_all_history;
 $('eventCount').textContent=fmt(events);$('eventUsers').textContent=fmt(users);$('repeatFinding').textContent=`${fmt(users)}位用户发生${fmt(events)}轮合格流失，其中${fmt(events-users)}轮是同一用户的再次流失，全部保留。`;
 $('funnel').innerHTML=bars([['召回用户',l.funnel.cohort_distinct_users],['召回后成功放款',l.funnel.post_recall_funded_users],['放款后全部结清',l.funnel.post_funded_canonical_clean_users],['拥有成熟结清轮',l.funnel.mature_clear_users],['发生过合格二次流失',users]].map(([label,value])=>({label,value,note:'去重用户'})),{percent:false,color:'#6ce1ca'});
 $('recurrence').innerHTML=bars(S.recurrence.map(x=>({label:x.rounds+'轮流失',value:x.users,note:fmt(x.events)+'次事件'})),{percent:false,color:'#8ca8ed'});
 $('eventTable').innerHTML=table(['认定月份','二次流失事件数','涉及去重用户数'],S.event_months.map(x=>[x.month,fmt(x.events),fmt(x.users)]));
 $('batchCoverageTable').innerHTML=table(['召回批次','回流提单观察窗口','召回用户数','窗口内提单用户','成功放款用户','全部结清用户','成熟清轮用户','合格流失用户','合格流失事件'],l.batch_summary.map(x=>[x.batch,x.batch==='0818'?'7天':'3天',fmt(x.recall_users),fmt(x.post_recall_applied_users),fmt(x.post_recall_funded_users),fmt(x.post_funded_canonical_clean_users),fmt(x.mature_clear_users),fmt(x.qualified_churn_users_all_history),fmt(x.qualified_churn_events_all_history)]));
 for(const m of [...new Set(D.cube.map(x=>x.month))].sort())$('month').add(new Option(m,m));
 for(const id of ['scope','month','mature'])$(id).addEventListener('change',render);
 $('print').addEventListener('click',()=>window.print());
 $('reset').addEventListener('click',()=>{$('scope').value='all_post_recall';$('month').value='all';$('mature').checked=false;render();});
 render();
 if('IntersectionObserver' in window){const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){document.querySelectorAll('.sidebar a').forEach(a=>a.classList.toggle('active',a.hash==='#'+e.target.id));}}),{rootMargin:'-15% 0px -65% 0px'});document.querySelectorAll('main section[id]').forEach(s=>io.observe(s));}
}
init();
