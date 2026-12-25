/* SAMPLES: [sector, data date, verified values]. Source: univest.in articles. Empty = not verified. */
const SAMPLES={
'HDFC Bank':['fin','15 Dec 2026',{cmp:874.2,mcap:1336518,s50:778.95,s200:799.1,rsi:63.3}],
'ICICI Bank':['fin'],'State Bank of India':['fin'],
'Reliance Industries':['energy','7 Dec 2026',{cmp:1334,lo:1152.2}],
'ONGC':['energy','10 Dec 2026',{cmp:221.52,mcap:278968,pe:5.64,divy:5.98,s50:225.72,s200:251.3,rsi:43.4,hi:307.5,lo:218.5}],
'Coal India':['energy'],
'TCS':['it','10–15 Dec 2026; industry P/E 17 Nov',{cmp:2676.8,mcap:974351,pe:18.88,ipe:18.79,roe:51.8,de:.1,s50:2415.18,s200:2352.39,rsi:56.4,hi:3350,lo:1976}],
'Infosys':['it','10–15 Dec 2026; industry P/E 17 Nov',{cmp:1231.5,mcap:507850,pe:16.5,ipe:18.79,roe:31.9,de:.09,s50:1125.85,s200:1146.82,rsi:57.7,hi:1691.4,lo:980.3}],
'HCLTech':['it'],
'Sun Pharma':['health'],'Cipla':['health'],"Dr Reddy's":['health'],
'Larsen & Toubro':['ind'],'Siemens':['ind'],'Bharat Electronics':['ind'],
'NTPC':['util'],'Power Grid':['util'],'Tata Power':['util'],
'Bharti Airtel':['tel'],'Indus Towers':['tel'],'Bharti Hexacom':['tel']};
const TIPS={opm:'Profit left from sales after running costs',rnd:'Share of sales spent on research',mcap:'Total market value of all the company’s shares',ipb:'Average price-to-book of similar companies',iev:'Average EV/EBITDA of similar companies',nim:'What a lender earns on loans minus what it pays for money',car:'A bank’s cushion of capital against losses',hold:'Share of the company held by its founders or main owners',de:'Borrowed money compared with owners’ money',divy:'Yearly dividend as a percentage of share price',wcd:'Days that cash stays tied up in daily operations',nd:'Debt after cash, compared with yearly operating earnings',hi:'Highest price in the past year',lo:'Lowest price in the past year',vol:'Shares traded in the latest session',avg:'Typical shares traded per day over 20 sessions',
'Relative valuation':'Whether the share is cheap or costly against similar companies','Capital efficiency':'How well the company turns money into profit','Balance sheet and margin health':'Debt, asset quality and profit margins','Sector-specific edge':'Measures that matter most in this industry','Moving average alignment':'Price compared with its recent and long-term averages','RSI momentum':'Whether buying or selling pressure looks stretched','Volume confirmation':'Whether trading activity supports the price move','Heikin-Ashi 3-day trend':'Smoothed candles that make short-term direction easier to read',
tranche:'One part of your total purchase, bought at its own price',stop:'A price at which you exit to limit loss'};
let mode='snap',fresh=true;
const info=k=>{const t=TIPS[k]||(FIELDS[k]||TECH[k]||[])[1];return t?`<button type="button" class="i" data-tip="${t}" aria-label="${t}">i</button>`:''};
const inp=(k,l)=>`<div><label for="${k}">${l}</label>${info(k)}<input id="${k}" type="number" step="any"></div>`;
function snapKeys(){return SECTOR_CONFIG[$('sector').value].x.split(' ')}
function buildFields(){
 const S=SECTOR_CONFIG[$('sector').value];
 $('funds').innerHTML=S.f.split(' ').map(k=>`<div class="${snapKeys().includes(k)?'':'fullOnly'}">${inp(k,FIELDS[k][0])}</div>`).join('');
 $('sample').innerHTML='<option value="">Sample stocks in this sector</option>'+Object.entries(SAMPLES).filter(([,s])=>s[0]===$('sector').value).map(([n,s])=>`<option value="${n}">${n} (${s[1]?'data: '+s[1]:'no verified data yet'})</option>`).join('');
}
function setMode(m){mode=m;document.body.className=m;document.querySelectorAll('[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
 if(m==='full'&&!$('o23').value)$('o23').value=$('cmp').value;if(m==='snap'&&$('o23').value)$('cmp').value=$('o23').value;renderDashboard()}
function renderDashboard(){
 const key=$('sector').value,S=SECTOR_CONFIG[key],snap=mode==='snap',num=id=>!$(id)||$(id).value===''?NaN:+$(id).value;
 const cmp=num(snap?'cmp':'o23');
 if(!manualTurn)$('turn').value=cmp>0&&num('vol')>0?(cmp*num('vol')/1e7).toFixed(2):'';
 const d=Object.fromEntries(S.f.split(' ').map(k=>[k,num(k)]));
 const t=Object.fromEntries(Object.keys(TECH).map(k=>[k,num(k)]));
 const rows=[0,1,2].map(r=>[0,1,2,3].map(c=>num('o'+r+c)));
 const msg=m=>{fresh=true;$('out').innerHTML=`<div class="card"><h2>Your brief and buy-price tranches appear here</h2><p>${m}</p></div>`};
 const need=snap?[cmp,t.s50,t.s200,t.rsi]:[...Object.values(d),...rows.flat(),...Object.keys(TECH).filter(k=>k!=='turn').map(k=>t[k])];
 const miss=need.filter(Number.isNaN).length;
 if(miss)return msg(`Fill ${miss} more field${miss>1?'s':''} (price${snap?', 50-day and 200-day average, RSI':' table and every metric'}), or pick a sample stock.`);
 if(!(cmp>0&&t.s50>0&&t.s200>0&&t.rsi>=0&&t.rsi<=100)||(!snap&&(!(t.avg>0)||rows.some(([o,h,l,c])=>l<=0||h<Math.max(o,c)||l>Math.min(o,c)))))return msg('<span class="fail">Check your prices, averages and RSI. Each day’s High must be its highest price and Low its lowest.</span>');
 Object.assign(t,{cmp,prev:snap?cmp:rows[1][3]});
 const{score,verdict,c,parts,gates,failed,open,sig:[sig,sc],z,strengths,limits}=evaluateStock(key,d,t,rows,snap,manualTurn),buy=c==='up';
 const tr=z.tranches.map((x,i)=>[['First','Second','Third'][i],...x]);
 const li=a=>a.length?`<ul>${a.map(f=>`<li>${f[1]}${info(f[2])}</li>`).join('')}</ul>`:'<p class="note">Nothing stands out.</p>';
 const was=$('out').querySelector('details')?.open;
 $('out').className=fresh?'in':'';fresh=false;
 $('out').innerHTML=`<div class="card verdict" style="--c:var(--${c})"><div class="row"><div class="ring" style="--p:${score??0}"><b>${score??'–'}</b></div><div><span class="pill">${verdict}</span><p>Short term: <b>${sig}</b></p><p class="note">Score out of 100, ${open.length||snap?'provisional, ':''}from ${parts.length} factors. ${gates.length-failed.length-open.length}/${gates.length} mandatory checks passed.</p></div></div>
 ${failed.map(g=>`<p class="fail">✗ ${g[0]}: ${g[2]}.</p>`).join('')}${open.length?`<p class="note">Not checked yet: ${open.map(g=>g[0]).join(', ')}.</p>`:''}</div>
 <div class="card"><h2>${buy?'Buy-price tranches':'Price tranches to watch (not rated a buy now)'}${info('tranche')}</h2><div class="tr">${tr.map(x=>`<div>${x[0]} tranche, ${x[1]}%<b>${rs(x[2])}</b></div>`).join('')}<div>Stop-loss${info('stop')}<b style="color:#B91C1C">${rs(z.stop)}</b></div></div><p>Current price ${rs(cmp)}. ${z.why}</p></div>
 <div class="two"><div class="card"><h2 style="color:#047857">Strengths</h2>${li(strengths)}</div><div class="card"><h2 style="color:#B91C1C">Limitations</h2>${li([...failed.map(g=>[0,g[0]+' check failed']),...limits])}</div></div>
 <details ${was?'open':''}><summary>See the metric-by-metric breakdown</summary><div>${parts.map(p=>`<div class="row"><span>${p.name}${info(p.tip)}</span><span class="num">${p.pts.toFixed(1)} / ${p.max.toFixed(1)}</span></div><div class="bar"><i style="width:${p.q*100}%;background:var(--${p.tone})"></i></div>`).join('')}</div></details>
 <p class="note">Educational tool, not investment advice. Figures are not live. Verify before acting.</p>`;
}
$('tech').innerHTML=Object.entries(TECH).map(([k,v])=>`<div class="${['s50','s200','rsi'].includes(k)?'':'fullOnly'}">${inp(k,v[0])}</div>`).join('');
document.body.insertAdjacentHTML('beforeend','<div id="tip" role="tooltip"></div>');
const tipOn=e=>{const b=e.target.closest?.('.i'),p=$('tip');if(!b)return p.classList.remove('on');e.preventDefault();p.textContent=b.dataset.tip;const r=b.getBoundingClientRect();p.style.left=Math.max(8,Math.min(r.left,innerWidth-250))+'px';p.style.top=Math.min(r.bottom+6,innerHeight-80)+'px';p.classList.add('on')};
['mouseover','focusin','click'].forEach(n=>document.addEventListener(n,tipOn));
addEventListener('scroll',()=>$('tip').classList.remove('on'));
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{fresh=true;setMode(b.dataset.m)});
$('sector').addEventListener('change',()=>{clearAll();$('stamp').hidden=true;renderDashboard()});
$('clear').onclick=()=>{clearAll();$('sample').value='';$('stamp').hidden=true;renderDashboard()};
$('sample').onchange=e=>{
 const n=e.target.value,s=SAMPLES[n];if(!s)return;
 clearAll();Object.entries(s[2]||{}).forEach(([k,v])=>{if($(k))$(k).value=v});
 $('stamp').hidden=false;
 $('stamp').innerHTML=s[1]?`<b>${n}: figures as of ${s[1]}, not live.</b> Taken from univest.in articles; blank fields were not verified. Check current values before any decision.`:`<b>${n}: no verified December data yet.</b> Type the figures from <a href="https://www.screener.in" target="_blank">Screener.in</a>.`;
 fresh=true;setMode('snap');
};
buildFields();setMode('snap');
