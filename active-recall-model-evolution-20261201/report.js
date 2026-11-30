(()=>{'use strict';
const D=window.REPORT,$=id=>document.getElementById(id),fmt=n=>n==null?'—':Number(n).toLocaleString('zh-CN'),pct=n=>n==null?'—':(n*100).toFixed(2)+'%',dec=n=>n==null?'—':Number(n).toFixed(3),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const C={teal:'#70dec9',blue:'#91b3fb',amber:'#f2c279',gray:'#74879b',muted:'#9eb2c8'};
function table(headers,rows){return `<div class="table-wrap"><table><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
function svg(w,h,body,label){return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;}
function bars(rows,{max=1,percent=true,label='label',value='value',note='note',color=C.teal}={}){
 const w=980,left=185,plot=555,right=225,h=rows.length*53+34;
 return svg(w,h,rows.map((r,i)=>{const y=17+i*53,v=r[value]||0,random=r.random;
 return `<text x="0" y="${y+16}" fill="#c4d5e4" font-size="13">${esc(r[label])}</text><rect x="${left}" y="${y}" width="${plot}" height="25" rx="4" fill="#1b3044"/><rect x="${left}" y="${y}" width="${Math.max(0,Math.min(plot,plot*v/max))}" height="25" rx="4" fill="${r.color||color}"><title>${esc(r[label])}：${percent?pct(v):fmt(v)}；${esc(r[note]||'')}</title></rect>${random!=null?`<line x1="${left+plot*random/max}" y1="${y-4}" x2="${left+plot*random/max}" y2="${y+29}" stroke="${C.amber}" stroke-width="2"><title>随机覆盖 ${pct(random)}</title></line>`:''}<text x="${left+plot+15}" y="${y+17}" fill="#edf5fa" font-size="14">${percent?pct(r[value]):fmt(r[value])}</text><text x="${left+plot+15}" y="${y+35}" fill="#8fa8bf" font-size="10">${esc(r[note]||'')}</text>`;
 }).join(''), '分组效果对比');
}
function gains(points){const w=960,h=340,L=65,T=24,PW=805,PH=245;let b='';
 for(let i=0;i<=5;i++){const v=i/5,y=T+PH*(1-v),x=L+PW*v;b+=`<line x1="${L}" y1="${y}" x2="${L+PW}" y2="${y}" stroke="#263c50"/><text x="${L-13}" y="${y+4}" text-anchor="end" fill="${C.muted}" font-size="11">${Math.round(v*100)}%</text><text x="${x}" y="${T+PH+25}" text-anchor="middle" fill="${C.muted}" font-size="11">${Math.round(v*100)}%</text>`;}
 b+=`<line x1="${L}" y1="${T+PH}" x2="${L+PW}" y2="${T}" stroke="${C.gray}" stroke-dasharray="6 5" stroke-width="2"/><polyline points="${points.map(p=>`${L+PW*p.x},${T+PH*(1-p.y)}`).join(' ')}" fill="none" stroke="${C.teal}" stroke-width="3"/>`;
 for(const p of points.filter(p=>[.1,.2,.33,.34,1].some(v=>Math.abs(v-p.x)<.002))){b+=`<circle cx="${L+PW*p.x}" cy="${T+PH*(1-p.y)}" r="4" fill="${C.teal}"><title>用户占比${pct(p.x)}，提单覆盖${pct(p.y)}</title></circle>`;}
 b+=`<text x="${L+PW/2}" y="${h-13}" text-anchor="middle" fill="${C.muted}" font-size="12">按分数从高到低选择的用户占比</text><text x="${L}" y="13" fill="${C.muted}" font-size="11">累计提单覆盖率</text>`;return svg(w,h,b,'累计提单覆盖曲线');}
function selectOptions(id,items){$(id).innerHTML=items.map(x=>`<option value="${esc(x.id)}">${esc(x.label)}</option>`).join('');}
function renderScope(){const s=D.scopes.find(x=>x.id===$('rankScope').value)||D.scopes[0],third=s.thresholds.find(x=>x.key==='top_third');
 $('rankSummary').innerHTML=`${esc(s.label)}：<b>${fmt(s.n)}</b>个召回事件，<b>${fmt(s.k)}</b>个3日首提。前1/3选中<b>${fmt(third.n)}</b>个事件，覆盖<b>${pct(third.coverage)}</b>首提，组内提单率<b>${pct(third.rate)}</b>，相对全体为<b>${third.lift.toFixed(2)}倍</b>。`;
 $('coverageChart').innerHTML=bars(s.thresholds.map(x=>({label:x.label,value:x.coverage,random:x.share,note:`${fmt(x.k)} / ${fmt(s.k)}首提；效率${x.lift.toFixed(2)}倍`})));
 $('gainChart').innerHTML=gains(s.gains);
 const rows=[];for(const x of s.thresholds){rows.push([x.label,fmt(x.n),pct(x.share),fmt(x.k),pct(x.rate),pct(x.coverage),x.lift.toFixed(2)+'倍']);if(x.rest)rows.push([x.label+'以外',fmt(x.rest.n),pct(x.rest.n/s.n),fmt(x.rest.k),pct(x.rest.rate),pct(x.rest.coverage),x.rest.lift.toFixed(2)+'倍']);}
 $('rankTable').innerHTML=table(['筛选范围','召回事件','占全部','3日首提','提单率','覆盖率','相对全体'],rows);
}
function renderBatch(){const b=D.batches.find(x=>x.id===$('batchScope').value)||D.batches[0];
 $('decileChart').innerHTML=bars(b.deciles.map(x=>({label:`第${x.bin}档（${x.bin===1?'最高分':'按分降序'}）`,value:x.rate,note:`${fmt(x.k)} / ${fmt(x.n)}；原始分${x.min==null?'缺失':x.min.toFixed(2)}—${x.max==null?'缺失':x.max.toFixed(2)}`})),{max:Math.max(...b.deciles.map(x=>x.rate),.01)*1.15,color:C.blue});
 $('decileTable').innerHTML=table(['批次','分数档','人数','首提人数','首提率','首提覆盖','最低原始分','最高原始分'],b.deciles.map(x=>[b.id,x.bin,fmt(x.n),fmt(x.k),pct(x.rate),pct(x.k/b.k),x.min?.toFixed(4)??'—',x.max?.toFixed(4)??'—']));
}
function init(){
 $('snapshot').textContent=D.snapshot;
 $('headline').innerHTML=`<p class="lead">${D.content.headline}</p>`;
 $('kpis').innerHTML=D.content.kpis.map(k=>`<article class="kpi"><small>${esc(k.label)}</small><strong>${esc(k.value)}</strong><p>${esc(k.note)}</p></article>`).join('');
 const cards=xs=>xs.map(x=>`<article class="finding ${esc(x.color||'')}"><h3>${x.title}</h3><p>${x.body}</p></article>`).join('');
 $('findings').innerHTML=cards(D.content.findings);$('versionCaution').innerHTML=D.content.versionCaution;
 selectOptions('rankScope',D.scopes);selectOptions('batchScope',D.batches.map(x=>({id:x.id,label:x.id+' · '+x.version+'业务分组'})));
 $('rankScope').addEventListener('change',renderScope);$('batchScope').addEventListener('change',renderBatch);renderScope();renderBatch();
 $('batchFinding').innerHTML=D.content.batchFinding;
 $('batchChart').innerHTML=bars(D.batches.map(x=>({label:x.id+' · '+x.version,value:x.third.coverage,random:x.third.share,note:`${fmt(x.third.k)} / ${fmt(x.k)}首提；AUC ${dec(x.auc)}`,color:x.version==='V1'?C.blue:C.teal})));
 $('batchTable').innerHTML=table(['批次','业务版本','召回人数','3日首提','全体提单率','前10%覆盖','前20%覆盖','前1/3覆盖','前3000覆盖','前4000覆盖','AUC','PR-AP','缺分'],D.batches.map(x=>[x.id,x.version,fmt(x.n),fmt(x.k),pct(x.rate),pct(x.top10.coverage),pct(x.top20.coverage),pct(x.third.coverage),pct(x.top3000.coverage),pct(x.top4000.coverage),dec(x.auc),dec(x.ap),fmt(x.missing)]));
 $('robustnessTable').innerHTML=table(D.robustnessTable.headers,D.robustnessTable.rows);
 $('featureLead').innerHTML=D.content.featureLead;$('featureFindings').innerHTML=cards(D.content.featureFindings);
 $('featureChart').innerHTML=bars(D.features.chart,{max:Math.max(...D.features.chart.map(x=>x.value),.01)*1.15,color:C.blue});
 $('featureChartNote').textContent=D.content.featureChartNote;$('featureBoundaries').innerHTML=D.content.featureBoundaries;
 $('featureTable').innerHTML=table(D.features.table.headers,D.features.table.rows);
 $('batchFeatureTable').innerHTML=table(D.features.batchTable.headers,D.features.batchTable.rows);
 $('familyTable').innerHTML=table(D.familyTable.headers,D.familyTable.rows);
 $('quadrants').innerHTML=D.quadrants.map(x=>`<article class="quadrant"><div class="tag">${esc(x.tag)}</div><h3>${esc(x.label)}</h3><strong>${fmt(x.n)}</strong><p>${x.note}</p></article>`).join('');
 $('errorFindings').innerHTML=cards(D.content.errorFindings);$('quadrantTable').innerHTML=table(D.quadrantTable.headers,D.quadrantTable.rows);
 $('evolutionLead').innerHTML=D.content.evolutionLead;
 $('timeline').innerHTML=D.timeline.map(x=>`<article class="time-item ${x.proposed?'proposed':''}"><small>${esc(x.date)} · ${esc(x.status)}</small><h3>${x.title}</h3><p>${x.body}</p></article>`).join('');
 $('evidenceNote').innerHTML=D.content.evidenceNote;$('evidenceTable').innerHTML=table(D.evidenceTable.headers,D.evidenceTable.rows);
 $('recommendations').innerHTML=cards(D.content.recommendations);$('validationPlan').innerHTML=D.content.validationPlan;
 $('methodology').innerHTML=D.methodology.map(x=>`<article><h3>${esc(x.title)}</h3><p>${x.body}</p></article>`).join('');
 $('qualityTable').innerHTML=table(D.quality.headers,D.quality.rows);$('methodText').textContent=D.methodText;
 const files=D.codeFiles;selectOptions('codeFile',files.map((x,i)=>({id:i,label:x.name})));const showCode=()=>{$('codeView').textContent=files[Number($('codeFile').value)].text;};showCode();$('codeFile').addEventListener('change',showCode);
 const toast=s=>{$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2300);};
 $('copyCode').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('codeView').textContent);toast('已复制代码');}catch(e){toast('请选中代码后复制');}});
 $('downloadCode').addEventListener('click',()=>{const f=files[Number($('codeFile').value)],u=URL.createObjectURL(new Blob([f.text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=f.name.split('/').at(-1);a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});
 $('footerText').textContent=D.footer;
 if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)document.querySelectorAll('aside a').forEach(a=>a.classList.toggle('active',a.hash==='#'+e.target.id));}),{rootMargin:'-10% 0px -70% 0px'});document.querySelectorAll('main section').forEach(e=>io.observe(e));}
 document.documentElement.dataset.reportReady='true';
}
init();
})();
