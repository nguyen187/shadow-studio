/* Tab Hội thoại: "Hôm nay" on the first screen (practice time, days in a row, three things to do) and the progress page.
   Practice time is counted here, while the app listens or speaks, so the exercises need not report anything.
   Plugs into window.Talk. Key: studio:talkday = {day number: {kind: seconds}}. */
{
/* ---------- what only computes ---------- */
const DAY=864e5,dayOf=t=>{const d=new Date(t);return Math.floor((t-d.getTimezoneOffset()*6e4)/DAY)},num=x=>typeof x==='number'&&isFinite(x);
const KINDS=['talk','fast','burst','retell','pattern','ask','book','words'];
/* Whatever was saved -> {day: {kind: seconds}}, the newest 400 days. */
function readDays(v){const o={};if(!v||typeof v!=='object'||Array.isArray(v))return o;
  for(const d of Object.keys(v).filter(d=>/^\d{5}$/.test(d)).sort().slice(-400)){const x=v[d],y={};if(x&&typeof x==='object')for(const k of KINDS)if(num(x[k])&&x[k]>0)y[k]=Math.min(86400,x[k]);if(Object.keys(y).length)o[d]=y}return o}
const total=x=>x?Object.values(x).reduce((a,b)=>a+b,0):0,MIN_DAY=60;   // seconds that make a day count
/* Days in a row up to today; a day not practised yet today does not break it. */
function streak(days,today){let n=0,d=total(days[today])>=MIN_DAY?today:today-1;while(total(days[d])>=MIN_DAY){n++;d--}return n}
const mean=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:null;
/* The last 7 days against the 7 before: runs = saved conversations. null = nothing measured then. */
function weeks(runs,now){const f=(a,b)=>{const l=runs.filter(x=>x.at>now-a*DAY&&x.at<=now-b*DAY),turns=l.reduce((a,x)=>a+(num(x.turns)?x.turns:0),0),bad=l.reduce((a,x)=>a+(num(x.bad)?x.bad:0),0);
    return{n:l.length,turns,react:mean(l.map(x=>x.react).filter(num)),wpm:mean(l.map(x=>x.wpm).filter(num)),bad:turns?bad/turns:null}};
  return{now:f(7,0),old:f(14,7)}}
/* Which situation to talk about next. hist: {id: runs}. One left unreached comes back (not on the same day), then one never
   tried, then the one longest ago. */
function nextTalk(list,hist,today){const last=s=>(hist[s.id]||[]).slice(-1)[0];
  const open=list.filter(s=>{const l=last(s);return l&&num(l.done)&&l.done<s.goals.length&&dayOf(l.at)<today}).sort((a,b)=>last(b).at-last(a).at)[0];if(open)return{s:open,why:'open'};
  const fresh=list.find(s=>!last(s));if(fresh)return{s:fresh,why:'new'};
  const old=[...list].sort((a,b)=>last(a).at-last(b).at)[0];return old?{s:old,why:'old'}:null}
/* The reflex exercise of the day: the one practised longest ago; day number decides between equals. */
function nextReflex(kinds,days,today){const l=k=>Math.max(0,...Object.keys(days).filter(d=>days[d][k]>=MIN_DAY&&+d<today).map(Number));
  return kinds.map((k,i)=>({k,at:l(k),i:(i+today)%kinds.length})).sort((a,b)=>a.at-b.at||a.i-b.i).map(x=>x.k)[0]}
const L={readDays,streak,weeks,nextTalk,nextReflex,dayOf,total};
if(typeof module!=='undefined'&&module.exports)module.exports=L;

/* ---------- page ---------- */
if(typeof window!=='undefined'&&window.Talk){
const {$,esc,LS,isTalk}=window.Studio,X=window.Talk,{T,s1}=X,{readHist}=window.TalkLogic;
const KEY='studio:talkday',days=()=>readDays(LS.get(KEY,{})),today=()=>dayOf(Date.now());
const PANE={tRun:'talk',tPrep:'talk',tDone:'talk',tReplay:'talk',tRedo:'talk',tFast:'fast',tBurst:'burst',tRetell:'retell',tPattern:'pattern',tAsk:'ask',tBook:'book',tWords:'words'};
const NAME={talk:'Hội thoại',fast:'Hỏi nhanh đáp nhanh',burst:'Bật câu',retell:'Kể 3 lần',pattern:'Đổi câu và số',ask:'Bạn hỏi',book:'Sổ câu sai',words:'Từ đã tra'};
/* One second of practice for every second in which the app listens, speaks or gets the next line. */
let typed=0;$('talk').addEventListener('input',()=>typed=Date.now());   // answering by typing is practice too
let left=0,kind='',seen=0,drawn=0;   // drawn: the day of the list on the first screen
const flush=()=>{if(!left)return;const d=days(),t=today(),x=d[t]||(d[t]={});x[kind]=(x[kind]||0)+left;left=0;LS.set(KEY,d)};
setInterval(()=>{const n=Date.now(),gap=n-seen;seen=n;if(drawn&&drawn!==today()&&isTalk()&&!$('tPick').hidden)X.onPick();   // left open overnight: a new day, a new list
  if(!isTalk()||!(T.hear||T.hush||Date.now()-typed<5000||/^(speak|listen|wait)$/.test(T.state)))return flush();
  const p=(X.panes||[]).find(p=>$(p)&&!$(p).hidden),k=PANE[p];if(!k)return flush();if(k!==kind){flush();kind=k}
  left+=Math.min(gap,2000)/1000;if(left>=10)flush()},1000);
window.addEventListener('pagehide',flush);
const mins=s=>s<60?(s?'dưới 1 phút':'0 phút'):Math.round(s/60)+' phút',runs=()=>Object.values(readHist(LS.get('studio:talkhist',{}))).flat().sort((a,b)=>a.at-b.at);

/* The three things for today: {done, label, sub, open}. */
function plan(){
  const d=days()[today()]||{},did=k=>(d[k]||0)>=MIN_DAY,tool=id=>X.tools.find(t=>t.id===id),out=[];
  const due=[['book','câu sai',X.bookDue?X.bookDue():0,()=>X.openBook()],...['burst','pattern','words'].map(id=>{const t=tool(id);return t?[id,{burst:'câu bật',pattern:'mẫu câu',words:'từ'}[id],t.count?t.count():0,t.open]:null})].filter(x=>x&&x[2]>0).sort((a,b)=>b[2]-a[2]);
  if(due.length)out.push({done:false,label:'Ôn lại',sub:due.map(x=>`${x[2]} ${x[1]}`).join(', ')+' đến hạn',open:due[0][3]});
  else if(did('book')||did('words'))out.push({done:true,label:'Ôn lại',sub:'đã ôn hết phần đến hạn'});
  const kinds=['burst','fast','pattern','ask','retell'].filter(tool),was=kinds.filter(did),k=was[0]||nextReflex(kinds,days(),today());
  if(k)out.push({done:!!was.length,label:'Phản xạ',sub:was.length?was.map(x=>NAME[x]).join(', '):NAME[k],open:tool(k).open});
  const all=window.TALK_SCENARIOS||[],cat=X.cat(),mine=X.mine?X.mine():[],pool=cat==='mine'?mine:cat?all.filter(s=>s.cat===cat):all,n=nextTalk(pool.length?pool:all,readHist(LS.get('studio:talkhist',{})),today());
  if(n)out.push({done:did('talk'),label:'Hội thoại',sub:esc(n.s.vi)+(n.why==='open'?' (lần trước chưa đủ mục tiêu)':''),open:()=>X.prep(n.s.id)});
  return out}
let P=[];
function box(){
  drawn=today();let b=$('tToday');if(!b){b=document.createElement('div');b.id='tToday';$('tOpen').after(b)}
  const d=days(),t=today(),s=streak(d,t),any=Object.keys(d).length>0;P=plan();const next=P.findIndex(x=>!x.done);
  b.innerHTML=`<div class="stH"><b>Hôm nay</b> <span class="hint">${any?`${mins(total(d[t]))}${s>1?` · ${s} ngày liền`:''}`:'Mỗi việc khoảng 3 đến 5 phút'}</span>${any||runs().length?'<button class="btn sm" data-st="page">Xem tiến bộ</button>':''}</div>
   <ol class="stP">${P.map((x,i)=>`<li><button class="btn${i===next?' hot':''}" data-st="${i}"${x.open?'':' disabled'}><span>${x.done?'✓ ':''}<b>${x.label}</b></span><small>${x.sub}</small></button></li>`).join('')}</ol>`}
const pick=X.onPick;X.onPick=()=>{if(pick)pick();flush();box()};
$('tPick').addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(!b)return;b.dataset.st==='page'?page():P[b.dataset.st].open()});

/* ---------- progress ---------- */
const LAST=28;
function bars(d,t){
  const v=Array.from({length:LAST},(_,i)=>total(d[t-LAST+1+i])/60),most=Math.max(...v),at=v.lastIndexOf(most),top=Math.max(5,most),W=420,H=96,bw=W/LAST,date=i=>new Date((t-LAST+1+i)*DAY+DAY/2).toLocaleDateString('vi-VN',{day:'numeric',month:'numeric',timeZone:'UTC'});
  return`<figure class="tchart stB"><figcaption>Phút luyện mỗi ngày, ${LAST} ngày gần nhất</figcaption><svg viewBox="0 0 ${W} ${H+16}" role="img" aria-label="Tổng ${Math.round(v.reduce((a,b)=>a+b,0))} phút trong ${LAST} ngày, ngày nhiều nhất ${Math.round(Math.max(...v))} phút"><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="ax"/>${v.map((m,i)=>`<g>${m?`<rect x="${(i*bw+1.5).toFixed(1)}" width="${(bw-3).toFixed(1)}" y="${(H-Math.max(3,m/top*(H-14))).toFixed(1)}" height="${Math.max(3,m/top*(H-14)).toFixed(1)}" rx="2"/>`:''}<rect class="hit" x="${(i*bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}"><title>${date(i)}: ${mins(v[i]*60)}</title></rect></g>`).join('')}${most>0?`<text x="${Math.min(W-14,Math.max(8,(at+0.5)*bw)).toFixed(1)}" y="${(H-most/top*(H-14)-4).toFixed(1)}" text-anchor="middle">${most<1?'<1':Math.round(most)}</text>`:''}<text x="0" y="${H+13}">${date(0)}</text><text x="${W}" y="${H+13}" text-anchor="end">hôm nay</text></svg></figure>`}
/* One line of the comparison. better: 'low' or 'high' says which direction is good; within 5% counts as the same. */
function row(name,now,old,show,better){
  const same=now!=null&&old!=null&&Math.abs(now-old)<=Math.max(Math.abs(old),0.01)*0.05,up=now!=null&&old!=null&&!same&&(better==='low'?now<old:now>old);
  return`<tr><th scope="row">${name}</th><td>${now==null?'–':show(now)}</td><td>${old==null?'–':show(old)}</td><td>${now==null||old==null?'<span class="hint">chưa so được</span>':same?'như cũ':up?'<b class="stUp">tốt hơn</b>':'<b class="stDn">kém hơn</b>'}</td></tr>`}
function page(){
  X.stop();flush();const d=days(),t=today(),w=weeks(runs(),Date.now()),s=streak(d,t),sum=n=>{let a=0;for(let i=0;i<n;i++)a+=total(d[t-i]);return a},by={};for(const x of Object.values(d))for(const k in x)by[k]=(by[k]||0)+x[k];
  const pc=x=>Math.round(x*100)+'%',few=Math.min(w.now.turns,w.old.turns)<20;
  $('tStat').innerHTML=`<h2>Tiến bộ</h2><div class="tsum"><div><b>${mins(sum(1))}</b>hôm nay</div><div><b>${mins(sum(7))}</b>7 ngày qua</div><div><b>${s}</b>ngày liền (ít nhất 1 phút)</div></div>`+
   (Object.keys(d).length?bars(d,t):'<p class="hint">Chưa có thời gian luyện nào. App đếm lúc máy đang nói hoặc đang nghe bạn.</p>')+
   `<p class="tcap">Hội thoại: 7 ngày qua so với 7 ngày trước đó</p>`+(w.now.n||w.old.n?`<div class="stT"><table><thead><tr><th></th><th scope="col">7 ngày qua</th><th scope="col">Trước đó</th><th></th></tr></thead><tbody>${row('Mở miệng sau',w.now.react,w.old.react,s1,'low')}${row('Tốc độ nói',w.now.wpm,w.old.wpm,x=>Math.round(x)+' từ/phút','high')}${row('Lượt có câu cần sửa',w.now.bad,w.old.bad,pc,'low')}<tr><th scope="row">Lượt nói</th><td>${w.now.turns}</td><td>${w.old.turns}</td><td></td></tr></tbody></table></div>${few&&w.now.n&&w.old.n?'<p class="hint">Mới có ít lượt nói nên chênh lệch có thể chỉ là ngẫu nhiên.</p>':''}`:'<p class="hint">Chưa có cuộc nào trong 14 ngày qua.</p>')+
   (X.chart?X.chart(runs(),'Phản xạ, mọi tình huống'):'')+
   (Object.keys(by).length?`<p class="tcap">Đã luyện tổng cộng</p><ul class="stK">${KINDS.filter(k=>by[k]).sort((a,b)=>by[b]-by[a]).map(k=>`<li>${NAME[k]}: <b>${mins(by[k])}</b></li>`).join('')}</ul>`:'')+
   '<div class="row"><button class="btn hot" data-st="back">Quay lại</button></div>';
  X.show('tStat')}
$('tStat').addEventListener('click',e=>{if(e.target.closest('[data-st=back]'))X.pick()});
}
}
