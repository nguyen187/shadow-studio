/* Tab Hội thoại: backup of everything saved in this browser (all tabs of the app), because Safari deletes it after 7 days
   without a visit. The server on this Mac keeps the copies (serve.py /api/backup), one folder per browser, so two browsers never
   overwrite each other. Loaded last; plugs into window.Talk. Its own keys start with studio:bk and are never in a backup:
   bkid (this browser), bkask (a restore was offered, no answer yet), bkno (answered), bkbusy (a restore is running),
   bkdone (what was restored, shown after the reload). */
{
/* ---------- what only computes ---------- */
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),json=t=>{try{return JSON.parse(t)}catch(e){return undefined}};
/* studio2:<id> is a video's transcript and scores. Left out: the dictionary cache, a conversation that is not over (kept for a
   day only) and the loudness of videos, which is measured again by itself. */
const KEY=/^studio2?:[\w:.-]{1,150}$/,kept=k=>KEY.test(k)&&!/^studio:(bk|lv:|dict\d|talkopen$)/.test(k);
const SETTINGS=/^studio:talk(also|cat|hide|lv|mic|plan|rfix|retellset|voice)$/;
const len=x=>Array.isArray(x)?x.length:obj(x)?Object.keys(x).length:0,list=x=>Array.isArray(x)?x:[];
/* data = {key: text}, as in localStorage -> counts to show. Zeros are left out. */
function sum(data){
  const v=k=>json(data['studio:'+k]),n={fix:list(v('talkfix')).length,mine:list(v('talkmine')).length,words:list(v('talkwords')).length,talks:0,min:0,drills:0,scored:0,videos:0,other:0};
  const h=v('talkhist'),d=v('talkday'),b=v('talkburst'),p=v('talkpattern'),a=v('talkask'),u=v('talkround'),round=x=>obj(x)?Math.max(list(x.runs).length,len(x.items)?1:0):0;   // its chosen group is saved before any practice
  if(obj(h))for(const k in h)n.talks+=list(h[k]).length;
  if(obj(d))for(const k in d)if(obj(d[k]))for(const x of Object.values(d[k]))if(x>0&&x<=86400)n.min+=x/60;
  n.min=n.min>0?Math.max(1,Math.round(n.min)):0;n.drills=list(v('talkfast')).length+list(v('talkretell')).length+round(b)+round(p)+round(a)+round(u);
  for(const k in data){if(k.startsWith('studio2:')){const x=json(data[k]);if(!obj(x))continue;if(x.raw)n.videos++;if(len(x.d)||len(x.s))n.scored++}
    else if(/^studio:talk/.test(k)&&!SETTINGS.test(k)&&!/^studio:talk(fix|mine|words|hist|day|burst|pattern|ask|round|fast|retell)$/.test(k)&&len(json(data[k])))n.other++}
  return Object.fromEntries(Object.entries(n).filter(x=>x[1]>0))}
/* Has the learner practised? A video that was only opened does not count: the app opens one by itself. */
const practised=s=>obj(s)&&Object.keys(s).some(k=>k!=='videos'&&s[k]>0),worth=s=>practised(s)||!!s&&s.videos>0;
function describe(s){const p=[['fix','câu sai'],['talks','cuộc'],['mine','tình huống của bạn'],['words','từ đã tra'],['drills','lượt luyện phản xạ'],['scored','video đã luyện'],['min','phút luyện']].filter(x=>s&&s[x[0]]>0).map(x=>s[x[0]]+' '+x[1]);
  return p.length?p.slice(0,4).join(', '):s&&s.videos>0?s.videos+' video có lời thoại':practised(s)?'vài bài luyện':'chưa có bài luyện nào'}
const two=n=>String(n).padStart(2,'0');
function when(at,now){const d=new Date(at),t=new Date(now),h=two(d.getHours())+':'+two(d.getMinutes());if(d.toDateString()===t.toDateString())return'lúc '+h;
  return'ngày '+d.getDate()+'/'+(d.getMonth()+1)+(d.getFullYear()!==t.getFullYear()?'/'+d.getFullYear():'')+' lúc '+h}
/* A backup from the server or from a file -> {data, bad: entries that cannot be used}, or null when it is no backup. */
function clean(doc){if(!obj(doc)||doc.app!=='shadow-studio'||doc.v!==1||!obj(doc.data))return null;const data={};let bad=0;
  for(const [k,v] of Object.entries(doc.data)){if(KEY.test(k)&&!kept(k))continue;if(kept(k)&&typeof v==='string'&&json(v)!==undefined)data[k]=v;else bad++}
  return worth(sum(data))?{data,bad}:null}
/* What to do when the page opens. s: counts of what this browser has; browsers: the server's list. fork: use a new id, because
   what this id had is gone here (or a restore stopped half-way), and it must not be overwritten. offer: backups to offer. */
function decide({s,id,asked,answered,busy,browsers}){
  const mine=browsers.find(b=>b.id===id),lost=!!mine&&(worth(mine.sum)&&!worth(s)||practised(mine.sum)&&!practised(s)),fork=!id||lost||!!busy;
  const rich=browsers.filter(b=>(fork||b.id!==id)&&practised(b.sum));
  return{fork,offer:busy||asked||lost&&practised(mine.sum)||!practised(s)&&!answered?rich:[]}}
/* [characters kept at the start, characters kept at the end, the new text between them] */
function diff(a,b){const m=Math.min(a.length,b.length);let i=0,j=0;while(i<m&&a[i]===b[i])i++;while(j<m-i&&a[a.length-1-j]===b[b.length-1-j])j++;return[i,j,b.slice(i,b.length-j)]}
const same=(a,b)=>{const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>a[x]===b[x])};
/* What changed from a to b, for a page that is closing and may send only 64 KB. */
function changes(a,b){const keys={};let size=0;for(const k in a)if(!(k in b))keys[k]=null;for(const k in b){size+=b[k].length;if(a[k]!==b[k])keys[k]=diff(a[k]||'',b[k])}return{keys,size}}
const browser=ua=>/Edg\//.test(ua)?'Edge':/OPR\//.test(ua)?'Opera':/Firefox\//.test(ua)?'Firefox':/Chrom(e|ium)\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'Trình duyệt khác';
/* Puts data in the place of everything a backup covers; puts the old values back when the browser refuses (storage full).
   Works on localStorage, or in tests on something with the same methods. */
function swap(store,data){
  const names=f=>Array.from({length:store.length},(_,i)=>store.key(i)).filter(f),old={};for(const k of names(kept))old[k]=store.getItem(k);
  const put=d=>{for(const k of names(kept))store.removeItem(k);for(const k in d)store.setItem(k,d[k])};
  const cache=k=>/^studio:(dict\d|lv:)/.test(k);
  try{put(data);return true}catch(e){}
  try{for(const k of names(kept))store.removeItem(k);for(const k of names(cache))store.removeItem(k);put(data);return true}catch(e){}   // caches only: they fill again
  put(old);return false}
const L={kept,sum,practised,worth,describe,when,clean,decide,diff,changes,same,browser,swap};
if(typeof module!=='undefined'&&module.exports)module.exports=L;

/* ---------- page ---------- */
if(typeof window!=='undefined'&&window.Talk){
const {$,esc,toast,isTalk}=window.Studio,X=window.Talk,S=localStorage,API='/api/backup',local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const get=k=>{try{return S.getItem('studio:bk'+k)}catch(e){return null}},put=(k,v)=>{try{v==null?S.removeItem('studio:bk'+k):S.setItem('studio:bk'+k,v);return true}catch(e){return false}};
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>x.toString(16).padStart(2,'0')).join('');
const all=()=>{const o={};try{for(let i=0;i<S.length;i++){const k=S.key(i);if(kept(k))o[k]=S.getItem(k)}}catch(e){}return o};
/* mode: '' not known yet, 'on', 'off' (no server that keeps backups). last: what the server has, {rev, data}. */
let mode='',last=null,savedAt=0,failed=0,why='',seq=0,done=-1,sending=false,timer=0,sentAt=0,frozen=false,offer=[],downloaded=null;   // downloaded: the data of the last file

/* ---------- saving ---------- */
/* Every change of a saved value passes here. frozen: a restore just replaced everything, and what this page still has in memory must not
   be written over it before the reload. */
const P=Storage.prototype;for(const f of ['setItem','removeItem']){const real=P[f];P[f]=function(k,...v){if(this===S){if(frozen)return;if(kept(String(k)))touch()}return real.call(this,k,...v)}}
function touch(){seq++;plan()}
const plan=(ms=Math.max(3000,sentAt+20000-Date.now()))=>{if(mode!=='off'&&!timer)timer=setTimeout(()=>{timer=0;mode==='on'?save():boot()},ms)};
async function call(body,keepalive){const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:!!keepalive});
  if(r.status===404||r.status===501){mode='off';throw new Error('off')}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'server '+r.status);return j}
const envelope=(data,s)=>({id:get('id'),rev:newId(),label:browser(navigator.userAgent),at:Date.now(),sum:s});
function trouble(e){last=null;if(mode==='off')return line();failed++;why=e instanceof TypeError?'server đã tắt':String(e.message);line();plan(30000)}
/* keep: the server also keeps this version as an older copy. Resolves with true when the server has everything. */
async function save(keep){
  if(mode!=='on'||frozen||sending)return false;
  if(!get('id'))return boot(),false;   // everything was deleted while the page is open
  const n=seq,data=all(),s=sum(data);if(!worth(s))return false;
  if(!keep&&last&&same(last.data,data)){done=n;return true}
  sending=true;sentAt=Date.now();
  try{const j=await call(JSON.stringify({...envelope(data,s),data,...(keep?{keep:true}:{})}));
    if(j.stale){plan(5000);return false}
    if(!j.ok)throw new Error('?');
    last={rev:j.rev,data};savedAt=Date.now();failed=0;done=n;line();if(seq!==n)plan();return true}
  catch(e){trouble(e);return false}finally{sending=false}}
/* The page is hidden or closes: only what changed, in a request that outlives the page. Too much for that: the normal way, which works
   as long as the page lives; otherwise it is sent when the app opens again. */
function leave(closing){
  if(mode!=='on'||frozen||done===seq||sending&&!closing||!get('id'))return;
  const n=seq,data=all(),s=sum(data);if(!worth(s))return;if(last&&same(last.data,data)){done=n;return}
  if(!last)return void save();
  const head=envelope(data,s),body=JSON.stringify({...head,base:last.rev,...changes(last.data,data)});
  if(new Blob([body]).size>60000)return void save();
  last={rev:head.rev,data};done=n;sentAt=Date.now();
  call(body,true).then(j=>{if(!j.ok)throw 0;savedAt=Date.now();failed=0;line()}).catch(()=>{done=-1;last=null;if(mode==='on')plan(1000)})}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')leave()});
window.addEventListener('pagehide',()=>leave(true));
window.addEventListener('storage',e=>{if(e.key==='studio:bkdone'&&e.newValue){frozen=true;location.reload()}});   // restored in another tab: this one still has the old values in memory

/* ---------- opening the app ---------- */
let booting=false;
async function browsers(){const r=await fetch(API);if(r.status===404||r.status===501)return null;const j=await r.json().catch(()=>null);if(!r.ok)throw new Error(j&&j.error||'server '+r.status);return j&&Array.isArray(j.browsers)?j.browsers:null}
async function boot(){
  if(booting||frozen||mode==='off')return;booting=true;
  try{const l=local?await browsers():null;if(!l){mode='off';return line()}
    const d=decide({s:sum(all()),id:get('id'),asked:!!get('ask'),answered:!!get('no'),busy:get('busy'),browsers:l});
    if(d.fork&&(!put('id',newId())||!get('id')))throw new Error('Bộ nhớ trình duyệt đầy');
    put('busy',null);if(d.offer.length)put('ask','1');offer=d.offer;mode='on';ask();line();save()}
  catch(e){trouble(e)}finally{booting=false}}
const answered=()=>{put('ask',null);put('no','1');offer=[];ask()};
const box=document.createElement('div');box.id='bkAsk';box.className='bk-ask';box.hidden=true;box.setAttribute('role','region');box.setAttribute('aria-label','Bản sao lưu');$('talk').parentNode.prepend(box);
const NOREC='Bản ghi âm giọng bạn không nằm trong bản sao lưu.',from=b=>b.label?` (${esc(b.label)})`:'';
function ask(){
  const l=offer.slice(0,3);box.hidden=!l.length;if(!l.length)return box.innerHTML='';
  const has=practised(sum(all()));
  box.innerHTML=(l.length===1?`<p><b>Tìm thấy bản sao lưu ${when(l[0].at,Date.now())}${from(l[0])}: ${describe(l[0].sum)}.</b> Khôi phục?</p>`
    :`<p><b>Tìm thấy ${offer.length} bản sao lưu.</b> Khôi phục bản nào?</p>`)+
   `<p class="hint">${has?'Phần vừa luyện ở đây sẽ được thay bằng bản này, và được giữ lại một bản. ':''}${NOREC}</p>`+
   (l.length>1?`<ul class="tbk">${l.map((b,i)=>`<li><div><b>${esc(b.label||'Trình duyệt khác')}, ${when(b.at,Date.now())}</b><br><span class="hint">${describe(b.sum)}</span></div><button class="btn sm" data-bk="${i}">Khôi phục</button></li>`).join('')}</ul>`:'')+
   `<div class="row">${l.length===1?'<button class="btn hot" data-bk="0">Khôi phục</button>':''}<button class="btn" data-bk="no">Không, bắt đầu mới</button><button class="btn" data-bk="all">Xem mọi bản</button></div>`}
box.onclick=e=>{const b=e.target.closest('[data-bk]');if(!b)return;const a=b.dataset.bk;
  if(a==='no'){answered();toast('Bản sao lưu vẫn còn. Mở lại ở mục Sao lưu trong tab Hội thoại.')}else if(a==='all')open();else fetchCopy(offer[a].id,offer[a].name||'current',b)};
async function fetchCopy(id,copy,b,then=restore){
  if(b)b.disabled=true;
  try{const r=await fetch(API+'?'+new URLSearchParams({id,copy})),j=await r.json();if(!r.ok)throw new Error(j.error);await then(j)}
  catch(e){toast('Không đọc được bản sao này. Thử bản khác.')}finally{if(b)b.disabled=false}}

/* ---------- restoring ---------- */
/* The versions a restore replaced, the last 5, also where there is no server. */
const old=(()=>{const run=(m,f)=>new Promise((res,rej)=>{const r=indexedDB.open('shadow-backup',1);r.onupgradeneeded=()=>r.result.createObjectStore('old',{keyPath:'at'});r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'));
    r.onsuccess=()=>{const t=r.result.transaction('old',m),q=f(t.objectStore('old'));t.oncomplete=()=>{r.result.close();res(q.result)};t.onerror=t.onabort=()=>{r.result.close();rej(t.error)}}});
  return{list:()=>run('readonly',s=>s.getAll()).then(l=>l.reverse(),()=>[]),
    add:async d=>{await run('readwrite',s=>s.put(d));for(const x of (await old.list()).slice(5))await run('readwrite',s=>s.delete(x.at))}}})();
const pack=data=>({app:'shadow-studio',v:1,at:Date.now(),label:browser(navigator.userAgent),sum:sum(data),data});
let restoring=false;
async function restore(doc){
  const c=clean(doc);if(!c)return toast('Đây không phải bản sao lưu của app này, hoặc file đã hỏng.');
  if(restoring)return;restoring=true;
  try{X.stop();const now=all();let safe=!worth(sum(now))||!!downloaded&&same(downloaded,now);   // what was practised after the download is in no file
    if(worth(sum(now))){try{await old.add(pack(now));safe=true}catch(e){}
      for(let i=0;i<50&&sending;i++)await new Promise(r=>setTimeout(r,100));if(await save(true))safe=true}
    if(!safe)return toast('Chưa giữ được phần đang có nên chưa khôi phục. Bấm “Tải bản sao” trước, rồi thử lại.');
    if(!same(now,all()))return toast('Dữ liệu vừa thay đổi. Bấm Khôi phục lần nữa.');   // practised in another tab just now
    put('busy','1');
    if(!swap(S,c.data)){put('busy',null);return toast('Bộ nhớ trình duyệt không đủ chỗ. Chưa thay đổi gì.')}
    put('ask',null);put('no','1');put('busy',null);put('done',`Đã khôi phục: ${describe(sum(c.data))}.${c.bad?` Bỏ qua ${c.bad} mục hỏng.`:''}`);
    frozen=true;location.reload()}
  finally{restoring=false}}

/* ---------- the pane ---------- */
const pane=document.createElement('div');pane.id='tBackup';pane.hidden=true;$('talk').append(pane);if(X.panes)X.panes.push('tBackup');
let shown={};   // what the buttons of the pane restore: {n: {id, copy} or {doc}}
const status=()=>mode!=='off'?(failed>1?`Chưa sao lưu được (${esc(why)}). Bấm “Tải bản sao” để giữ một bản.`:savedAt?`Đã sao lưu ${when(savedAt,Date.now())}.`:''):'';
async function open(){
  if(!isTalk())$('mT').click();X.pick();
  pane.innerHTML=`<h2>Sao lưu</h2><p class="hint" id="bkSt" role="status"></p><p>${local&&mode!=='off'?'App tự lưu một bản của mọi bài luyện trên máy này. Trình duyệt có xoá dữ liệu thì vẫn lấy lại được.':'Ở đây app không tự sao lưu được. Hãy tải bản sao về máy, nhất là khi dùng Safari: Safari xoá dữ liệu của trang không mở trong 7 ngày.'}</p>
   <p class="hint">${NOREC}</p>
   <div class="row"><button class="btn" data-bk="file">Tải bản sao</button><button class="btn" data-bk="pick">Khôi phục từ file</button><button class="btn" data-bk="back">Quay lại</button></div><input type="file" id="bkFile" accept=".json,application/json" hidden aria-label="Chọn file sao lưu"><div id="bkSure" aria-live="polite"></div><div id="bkList"></div>`;
  X.show('tBackup');line();
  let l=[];if(mode==='on'){await save();try{l=await browsers()||[]}catch(e){}}
  const before=await old.list(),id=get('id');shown={};let n=0;if(!$('bkList'))return;
  const row=(name,x,src)=>{shown[++n]={...src,at:x.at,sum:x.sum};return`<li><div><b>${name}</b><br><span class="hint">${describe(x.sum)}</span></div><button class="btn sm" data-n="${n}" aria-label="Khôi phục ${name}">Khôi phục</button></li>`};
  const day=x=>when(x.at,Date.now()).replace(/^./,c=>c.toUpperCase());
  $('bkList').innerHTML=l.map(b=>`<p class="tcap">${b.id===id?'Trình duyệt này':esc(b.label||'Trình duyệt khác')}</p><ul class="tbk">${row(day(b),b,{id:b.id,copy:b.name||'current'})}</ul>`+
     (b.copies.length?`<details class="bk-old"><summary>${b.copies.length} bản cũ hơn</summary><ul class="tbk">${b.copies.map(c=>row(day(c),c,{id:b.id,copy:c.name})).join('')}</ul></details>`:'')).join('')+
   (before.length?`<details class="bk-old"><summary>Trước các lần khôi phục (${before.length})</summary><ul class="tbk">${before.map(d=>row(day(d),d,{doc:d})).join('')}</ul></details>`:'')}
function sure(doc){
  const c=clean(doc);if(!c)return toast('Đây không phải bản sao lưu của app này, hoặc file đã hỏng.');const now=sum(all()),el=$('bkSure');if(!el)return;
  el.innerHTML=`<div class="bk-ask"><p><b>Khôi phục bản ${Number.isFinite(doc.at)?when(doc.at,Date.now()):'này'}: ${describe(sum(c.data))}?</b></p><p class="hint">${worth(now)?`Đang có ở đây: ${describe(now)}. Phần này sẽ được thay, và được giữ lại một bản. `:''}${c.bad?`${c.bad} mục hỏng sẽ bị bỏ qua. `:''}${NOREC}</p><div class="row"><button class="btn hot" data-bk="yes">Khôi phục</button><button class="btn" data-bk="stop">Thôi</button></div></div>`;
  const b=el.querySelector('button');b.focus();b.onclick=()=>{b.disabled=true;restore(doc).finally(()=>b.disabled=false)};el.scrollIntoView({block:'nearest'})}
pane.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.n){const x=shown[b.dataset.n];return x.doc?sure(x.doc):fetchCopy(x.id,x.copy,b,sure)}
  const a=b.dataset.bk;if(a==='back')X.pick();else if(a==='stop')$('bkSure').innerHTML='';else if(a==='pick')$('bkFile').click();
  else if(a==='file'){const data=all();if(!worth(sum(data)))return toast('Chưa có gì để sao lưu. Hãy luyện một bài trước.');
    const d=new Date(),u=URL.createObjectURL(new Blob([JSON.stringify(pack(data))],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download=`shadow-studio-${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}.json`;l.click();setTimeout(()=>URL.revokeObjectURL(u),60000);downloaded=data}});
pane.addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;e.target.value='';if(f.size>4e7)return toast('File quá lớn, không phải bản sao lưu của app này.');
  let t='';try{t=await f.text()}catch(x){}sure(json(t))});
/* One small line at the end of the first screen. */
function line(){let p=$('bkLine');if(!p){p=document.createElement('p');p.id='bkLine';p.className='hint bk-line';p.innerHTML='<span></span> <button type="button">Sao lưu</button>';p.lastChild.onclick=open;$('tPick').append(p)}
  p.firstChild.innerHTML=status();if($('bkSt'))$('bkSt').innerHTML=status()}

line();boot();
{const m=get('done');if(m){put('done',null);toast(m)}}
}
}
