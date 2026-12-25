
/* ===== SECTOR_CONFIG: metric = [key, weakEnd, strongEnd] (internal, never printed) ===== */
const FIELDS={mcap:['Market Cap (₹ Cr)'],pe:['Stock P/E','Share price divided by earnings per share'],ipe:['Industry P/E','Peer average on Screener.in'],pb:['Stock P/B','Price divided by book value per share'],ipb:['Industry P/B'],ev:['EV/EBITDA','Company value against operating earnings'],iev:['Industry EV/EBITDA'],roe:['ROE (%)','Profit earned on shareholders’ money'],roce:['ROCE (%)','Profit earned on all capital used'],nim:['Net Interest Margin (%)'],gnpa:['Gross NPA (%)','Share of loans not being repaid'],car:['Capital Adequacy (CAR %)'],hold:['Promoter Holding (%)'],de:['Debt-to-Equity'],divy:['Dividend Yield (%)'],pledge:['Pledged Shares (%)','Share of promoter stake pledged for loans'],opm:['Operating Margin (%)'],cfo:['CFO / PAT','Operating cash flow divided by net profit'],rnd:['R&D (% of Sales)'],obb:['Order Book-to-Bill','Order book divided by annual sales'],wcd:['Working Capital Days'],icr:['Interest Coverage','Operating profit divided by interest cost'],arpu:['ARPU (₹)','Average monthly revenue per user'],nd:['Net Debt-to-EBITDA']};
/* m = [metric, weight, floor, target]; x = Express Scan fields */
const SECTOR_CONFIG={
 fin:{name:'Financial Services',f:'mcap pb ipb roe nim gnpa car hold',x:'mcap pb ipb roe gnpa',m:[['pb/ipb',15,1.35,.75],['roe',15,10,18],['nim',15,2.6,4.3],['gnpa',10,3.5,1],['car',5,12,18]]},
 energy:{name:'Energy',f:'mcap pe ipe ev de divy roe hold pledge',x:'mcap pe ipe roe pledge de',maxDE:2.2,m:[['ev',15,14,5],['pe/ipe',10,1.3,.65],['roe',15,7,16],['divy',12,.5,5.5],['de',8,1.5,.3]]},
 it:{name:'Information Technology',f:'mcap pe ipe opm roe cfo de hold pledge',x:'mcap pe ipe roe pledge de',maxDE:1.2,m:[['pe/ipe',15,1.3,.75],['opm',15,16,27],['roe',15,18,40],['cfo',15,.7,1.05]]},
 health:{name:'Healthcare',f:'mcap pe ipe ev roce rnd de hold pledge',x:'mcap pe ipe roce pledge de',maxDE:1.2,m:[['ev',15,32,16],['pe/ipe',10,1.3,.8],['roce',20,12,24],['rnd',8,1,7],['de',7,.8,.05]]},
 ind:{name:'Industrials',f:'mcap pe ipe obb wcd roe de hold pledge',x:'mcap obb pe ipe roe pledge de',maxDE:1.2,m:[['obb',20,1.2,4.5],['pe/ipe',15,1.25,.75],['roe',15,12,26],['wcd',10,120,35]]},
 util:{name:'Utilities',f:'mcap pb ipb divy icr de roe hold pledge',x:'mcap pb ipb roe pledge de',maxDE:2.2,m:[['pb/ipb',15,1.4,.75],['divy',15,.8,4],['icr',15,1.8,4],['roe',15,9,17]]},
 tel:{name:'Telecommunication',f:'mcap ev iev arpu nd opm hold pledge',x:'mcap ev iev arpu pledge nd',m:[['ev/iev',15,1.3,.7],['arpu',15,170,260],['opm',15,22,54],['nd',15,3.2,1.2]]}
};
const TECH={hi:['52-Week High (₹)'],lo:['52-Week Low (₹)'],s50:['50-Day SMA (₹)','Average close of the last 50 sessions'],s200:['200-Day SMA (₹)','Average close of the last 200 sessions'],rsi:['RSI (14)','Momentum reading from 0 to 100, daily chart'],vol:['Last Session Volume'],avg:['20-Day Average Volume'],turn:['Daily Turnover (₹ Cr)','Filled automatically; type to override the liquidity figure']};

const DATA_SOURCES=[['Ratios, market cap, holding, pledge','<a href="https://www.screener.in" target="_blank">Screener.in</a> (ratio tables and peer P/E), Tickertape or Tijori Finance'],['Sector metrics (NIM, NPA, CAR, order book, ARPU)','Screener.in quarterly or annual ratios and investor presentations, or Trendlyne'],['3-day OHLC, 52-week range, volume','<a href="https://www.nseindia.com" target="_blank">nseindia.com</a> Historical Data, Groww, Zerodha Kite, or Yahoo Finance India (SYMBOL.NS)'],['SMA 50, SMA 200, RSI 14 (daily)','<a href="https://tradingview.com" target="_blank">TradingView</a>, Trendlyne or Investing.com India']];

/* ===== Engine (pure functions, ready for Node) ===== */
const clamp=x=>Math.max(0,Math.min(1,x));

function calculateHeikinAshi(rows){
 let po,pc;
 const candles=rows.map(([o,h,l,c],i)=>{
  const C=(o+h+l+c)/4,O=i?(po+pc)/2:(o+c)/2,H=Math.max(h,O,C),L=Math.min(l,O,C);po=O;pc=C;
  const range=H-L||1,body=Math.abs(C-O)/range,bull=C>O;
  return{O,H,L,C,body,bull,doji:body<.2,strong:bull&&(O-L)/range<=.1};
 });
 return{candles,last:candles[2],avgRange:rows.reduce((s,r)=>s+r[1]-r[2],0)/3};
}

function evaluateGatekeepers(key,d,turnover){
 const S=SECTOR_CONFIG[key],g=(n,v,pass,why)=>[n,Number.isFinite(v)?pass:null,why];
 const list=[g('Large-cap size',d.mcap,d.mcap>=20000,'the company is too small for this screen'),
  g('Liquidity',turnover,turnover>=25,'average daily turnover is too low'),
  key==='fin'?g('Asset quality',d.gnpa,d.gnpa<=4,'bad loans are too high'):g('Governance',d.pledge,d.pledge<=10,'too many promoter shares are pledged')];
 if(S.maxDE)list.push(g('Solvency',d.de,d.de>=0&&d.de<=S.maxDE,'debt is too high for this sector'));
 if(key==='tel')list.push(g('Solvency',d.nd,d.nd<=3.5,'debt is too high against earnings'));
 return list;
}

const toneOf=q=>q>=.65?'up':q>.35?'warn':'down';
const label=k=>FIELDS[k][0].replace(/ \(.*\)/,'');

function multiplier(d,[k,,floor,target]){
 const m=v=>clamp((v-floor)/(target-floor));
 if(k.includes('/')){const[x,y]=k.split('/').map(n=>d[n]);return Number.isNaN(x+y)||x===undefined||y===undefined?NaN:x>0&&y>0?m(x/y):0}
 const v=d[k];
 if(!Number.isFinite(v))return NaN;
 if((k==='ev'&&v<=0)||(k==='de'&&v<0))return 0;
 return m(v);
}

function scoreFundamentals(key,d){
 let list=SECTOR_CONFIG[key].m.map(x=>[...x]);
 if(key==='health'&&d.rnd<1.5){list=list.filter(x=>x[0]!=='rnd');list.find(x=>x[0]==='roce')[1]=28}
 const have=list.map(x=>({k:x[0],w:x[1],q:multiplier(d,x)})).filter(x=>Number.isFinite(x.q));
 const total=have.reduce((s,x)=>s+x.w,0);
 const parts=have.map(({k,w,q})=>({group:'f',name:k.includes('/')?label(k.split('/')[0])+' vs industry':label(k),tip:k.includes('/')?'Relative valuation':k,max:w*60/total,pts:q*w*60/total,q,tone:toneOf(q)}));
 return{parts,coverage:total};
}

function scoreTechnicals(t,ha,express){
 const{cmp,s50,s200,rsi}=t,ext=+(cmp/s50-1).toFixed(6),up=s50>s200;
 const ma=cmp<s200?3:up&&ext>=-.02&&ext<=.08?15:ext>.12?8:cmp<s50?10:up?11:10;
 const mom=rsi>=70||rsi<35?2:rsi<45?(cmp>s200?6:3):rsi<65?8:5;
 const list=[['Moving average alignment',ma,15],['RSI momentum',mom,8]];
 if(!express){
  const c=ha.candles,trend=ha.last.doji?6:c.every(x=>x.strong)?12:ha.last.bull?9:2;
  const r=t.vol/t.avg;
  list.push(['Heikin-Ashi 3-day trend',trend,12],['Volume confirmation',r>=1.2?(t.green?5:1):r>=.8?3:1,5]);
 }
 const total=list.reduce((s,x)=>s+x[2],0);
 return list.map(([name,p,max])=>({group:'t',name,tip:name,q:p/max,pts:p*40/total,max:max*40/total,tone:toneOf(p/max)}));
}

function shortTermSignal(t,ha){
 const n=(ha.last.bull?1:-1)+(t.rsi>55?1:t.rsi<45?-1:0)+(t.cmp>t.s50?1:-1);
 return n>=2&&!ha.last.doji?['BULLISH','up']:n<=-2?['BEARISH','down']:['NEUTRAL / CONSOLIDATING','warn'];
}

function calculateEntryZone(t,ha){
 const{cmp,s50,s200}=t,R=ha.avgRange,ext=cmp/s50-1,c=ha.last;
 let lo,hi,why;
 if(ext>.12||c.doji||!c.bull){
  const x=Math.min(cmp,cmp>s50?Math.max(s50,cmp-1.25*R):cmp-1.25*R);
  lo=x-.25*R;hi=Math.min(cmp,x+.25*R);
  why='Wait for a pullback. '+(ext>.12?'The price has run well ahead of its 50-day average, so buying now risks paying a short-term peak.':'The latest smoothed candle shows hesitation or selling, so a lower price with steadier action is preferable.');
 }else if(c.strong&&ext>=0&&ext<=.08){
  lo=cmp-.5*R;hi=cmp;why='Momentum is firm and the price is still close to its 50-day average. Buying in small parts near today’s price is reasonable.';
 }else{
  lo=cmp-R;hi=cmp-.25*R;why='The trend is positive but not decisive, or the price is away from its usual base. Aim slightly below today’s price.';
 }
 const sup=[s50,s200].filter(s=>s<lo&&s>lo*.93);
 const stop=Math.min(sup.length?Math.max(...sup)*.99:lo-1.5*R,lo-.75*R);
 if(cmp<s200)why+=' Caution: the price is below its 200-day average, which points to a weak long-term trend.';
 return{lo,hi,ideal:(lo+hi)/2,stop,why};
}

function evaluateStock(key,d,t,rows,express,manualTurn){
 const cmp=t.cmp;
 t.green=!express&&rows[2][3]>rows[2][0];
 const ha=express?{candles:[],last:{bull:cmp>=t.s50,doji:false,strong:false},avgRange:cmp*.02}:calculateHeikinAshi(rows);
 const fund=scoreFundamentals(key,d),parts=[...fund.parts,...scoreTechnicals(t,ha,express)];
 const gates=evaluateGatekeepers(key,d,express?NaN:manualTurn?t.turn:cmp*t.avg/1e7);
 const failed=gates.filter(g=>g[1]===false),open=gates.filter(g=>g[1]===null),thin=fund.coverage<25;
 let score=Math.round(parts.reduce((s,p)=>s+p.pts,0));
 let[verdict,c]=score>=76?['STRONG BUY','up']:score>=62?['ACCUMULATE ON DIPS','up']:score>=48?['HOLD / WATCH','warn']:['AVOID','down'];
 if(verdict==='STRONG BUY'&&open.length)verdict='ACCUMULATE ON DIPS';
 if(thin){score=null;[verdict,c]=['ADD FUNDAMENTALS','warn']}
 if(failed.length){if(score!==null)score=Math.min(score,35);[verdict,c]=['AVOID','down']}
 const z=calculateEntryZone(t,ha),split=cmp/t.s50-1>.12?[15,40,45]:[30,40,30];
 if(express)z.why='Estimated from the current price, the two averages and an assumed daily price swing. Use Full Research for candle-based timing.';
 z.tranches=[z.hi,z.lo,(z.lo+z.stop)/2].map((p,i)=>[split[i],p]);
 const facts=parts.map(p=>[p.q,p.name,p.tip]);
 if(Number.isFinite(d.hold))facts.push([d.hold>=50?1:.5,`Key owners hold ${d.hold}%`,'hold']);
 if(t.hi>t.lo)facts.push([(cmp-t.lo)/(t.hi-t.lo),'Position in the 52-week range','hi']);
 return{score,verdict,c,parts,gates,failed,open,ha,z,sig:shortTermSignal(t,ha),strengths:facts.filter(f=>f[0]>=.65),limits:facts.filter(f=>f[0]<=.35)};
}

/* ===== UI ===== */
const $=id=>document.getElementById(id);
const rs=x=>'₹'+x.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const ROWS=['2 days ago (T-2)','Yesterday (T-1)','Latest (T)'];
let manualTurn=false;
const field=(k,[label,tip])=>`<div><label for="${k}">${label}${tip?`<span class="q" tabindex="0" title="${tip}" aria-label="${tip}">?</span>`:''}</label><input id="${k}" type="number" step="any"></div>`;

function buildFields(){
 const key=$('sector').value;
 $('funds').innerHTML=SECTOR_CONFIG[key].f.split(' ').map(k=>field(k,k==='hold'&&key==='fin'?['Promoter / Institutional Holding (%)']:FIELDS[k])).join('');
}

/* ===== Wiring ===== */
$('guide').innerHTML=DATA_SOURCES.map(([a,b])=>`<li><b>${a}:</b> ${b}</li>`).join('');
$('sector').innerHTML=Object.entries(SECTOR_CONFIG).map(([k,s])=>`<option value="${k}">${s.name}</option>`).join('');
$('ohlc').innerHTML='<tr><th></th><th>Open</th><th>High</th><th>Low</th><th>Close</th></tr>'+ROWS.map((n,r)=>`<tr><td>${n}</td>${['Open','High','Low','Close'].map((h,c)=>`<td><input id="o${r}${c}" type="number" step="any" aria-label="${n} ${h}"></td>`).join('')}</tr>`).join('');
$('tech').innerHTML=Object.entries(TECH).map(([k,v])=>field(k,v)).join('');
buildFields();

function clearAll(){document.querySelectorAll('input').forEach(i=>i.value='');manualTurn=false}
document.querySelector('main').addEventListener('input',e=>{
 if(e.target.id==='sector')return;
 if(e.target.id==='turn')manualTurn=e.target.value!=='';
 $('sample').value='';renderDashboard();
});
$('sector').addEventListener('change',()=>{buildFields();$('sample').value='';renderDashboard()});
$('clear').onclick=()=>{clearAll();$('sample').value='';renderDashboard()};
