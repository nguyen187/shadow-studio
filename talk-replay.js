/* Tab Hội thoại: listening to a whole conversation again. The learner's turns are recorded (X.record, used by tHear in talk.js)
   and kept in this browser only; the partner's lines are read again by the same voice. Loaded after talk-review.js. */
{
const {$,esc,LS,toast,rec}=window.Studio,X=window.Talk,{T,s1}=X,{talkLines,clipRange}=window.TalkLogic;
const KEEP=20,DAY=864e5,now=()=>performance.now();

/* ---------- storage: clips (id -> Blob) and talks (time -> conversation) ---------- */
const mem=new Map();let last=null;   // what this page made, so that it still plays when the browser refuses to store it
const DB=(()=>{let p=null;
  const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open('shadow-talk',1);r.onupgradeneeded=()=>{r.result.createObjectStore('clips');r.result.createObjectStore('talks')};r.onsuccess=()=>res(r.result);r.onerror=()=>{p=null;rej(r.error)}}));
  return(store,mode,f)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction(store,mode),q=f(t.objectStore(store));t.oncomplete=()=>res(q&&q.result);t.onerror=t.onabort=()=>rej(t.error)}))})();
const isLine=x=>x&&typeof x==='object'&&typeof x.text==='string';
const talks=async()=>{let l=[];try{l=await DB('talks','readonly',s=>s.getAll())}catch(e){}if(last&&!l.some(x=>x.at===last.at))l.push(last);return l.filter(x=>x&&x.at&&Array.isArray(x.lines)&&x.lines.every(isLine)).sort((a,b)=>b.at-a.at)};
const clipOf=async id=>mem.get(id)||DB('clips','readonly',s=>s.get(id)).catch(()=>null);
const dropClips=ids=>{ids.forEach(id=>mem.delete(id));return ids.length?DB('clips','readwrite',s=>{ids.forEach(id=>s.delete(id))}):null};
const clipIds=t=>t.lines.filter(x=>x.clip).map(x=>x.clip.id);
/* Keeps the newest conversations. Clips that belong to none are left from conversations nobody finished: those can be continued for a day. */
async function tidy(){const l=await talks(),old=l.slice(KEEP),used=new Set(l.slice(0,KEEP).flatMap(clipIds)),ids=await DB('clips','readonly',s=>s.getAllKeys());
  if(old.length)await DB('talks','readwrite',s=>{old.forEach(t=>s.delete(t.at))});
  await dropClips(ids.filter(id=>!used.has(id)&&!(Date.now()-parseInt(id,36)<2*DAY)))}

/* ---------- recording one turn ---------- */
X.record=()=>{
  try{const mr=new MediaRecorder(rec.stream,{audioBitsPerSecond:64000}),ch=[],at=now(),id=Date.now().toString(36);let kept=false,blob=null;
    const store=()=>{if(!kept||!blob||!blob.size)return;mem.set(id,blob);DB('clips','readwrite',s=>s.put(blob,id)).catch(()=>{})};
    mr.ondataavailable=e=>{if(e.data.size)ch.push(e.data)};mr.onstop=()=>{blob=new Blob(ch,{type:mr.mimeType||'audio/webm'});store()};mr.start();
    return{keep(sound,firstAt,lastAt){kept=true;store();return{id,...clipRange(at,sound,firstAt,lastAt)}},stop(){if(mr.state!=='inactive')try{mr.stop()}catch(e){}}}}
  catch(e){return null}};
/* Called when a conversation ends. */
X.keepTalk=t=>{last={at:t.at,vi:t.sc.vi,rate:t.rate,lines:talkLines(t.msgs,t.turns)};DB('talks','readwrite',s=>s.put(last,last.at)).then(tidy).catch(()=>{})};

/* ---------- playing ---------- */
/* Plays one clip between its first and last sound. Resolves true when it was played, false when it cannot be. */
async function playClip(c,k){
  const b=await clipOf(c.id);if(!b||k!==T.tok)return false;
  try{const ac=rec.ac||(rec.ac=new AudioContext());if(ac.state!=='running')await Promise.race([ac.resume(),wait(1000)]);if(ac.state!=='running')return false;
    const a=await ac.decodeAudioData(await b.arrayBuffer());if(k!==T.tok)return false;
    const from=Math.min(c.from/1000,Math.max(0,a.duration-0.5)),len=(c.to?Math.min(c.to/1000,a.duration):a.duration)-from;
    return await new Promise(res=>{const n=ac.createBufferSource();let over=false;n.buffer=a;n.connect(ac.destination);
      const end=()=>{if(over)return;over=true;clearTimeout(t);if(T.hush===hush)T.hush=null;try{n.stop()}catch(e){}n.disconnect();res(true)},hush=T.hush=end,t=setTimeout(end,len*1000+1500);
      n.onended=end;n.start(0,from,Math.max(0.2,len))})}
  catch(e){return false}}
X.playClip=(c,k=T.tok)=>playClip(c,k);X.dropClips=dropClips;X.talks=talks;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let R=null;   // the open conversation: {t, i: line to go on from, on}
const pane=()=>$('tReplay');
function draw(){const b=pane().querySelector('[data-r=play]');if(!b)return;b.innerHTML=(R.on?'■ Dừng':R.i?'▶ Nghe tiếp':'▶ Nghe cả cuộc')+' <kbd>Space</kbd>';b.classList.toggle('hot',!R.on);pane().querySelector('[data-r=top]').hidden=R.on||!R.i;
  pane().querySelectorAll('[data-l]').forEach((x,i)=>{const cur=i===R.i&&(R.on||R.i>0);x.classList.toggle('now',cur);if(cur&&R.on){const c=x.parentElement;c.scrollTop=x.offsetTop-c.offsetTop-c.clientHeight/3}})}
function halt(){X.stop();R.on=false;draw()}
async function play(i){
  X.unlock();X.stop();const k=T.tok,r=R,gone=()=>k!==T.tok||R!==r;r.on=true;let lost=false;
  for(r.i=i;r.i<r.t.lines.length;r.i++){const x=r.t.lines[r.i];draw();
    if(!x.me)await X.speak(x.text,r.t.rate);
    else{const ok=x.clip&&await playClip(x.clip,k);if(gone())return;if(!ok){lost=lost||!!x.clip;await X.speak(x.text,r.t.rate)}
      if(gone())return;if(x.better&&$('rFix')&&$('rFix').checked){await wait(250);if(gone())return;await X.speak(x.better,r.t.rate)}}
    if(gone())return;await wait(300);if(gone())return}
  r.i=0;r.on=false;draw();if(lost)toast('Có lượt không mở được bản ghi, máy đọc thay.')}
const when=t=>new Date(t).toLocaleString('vi-VN',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
X.replay=async(at,back)=>{
  const t=(last&&last.at===at?last:null)||(await talks()).find(x=>x.at===at);if(!t)return toast('Không tìm thấy bản ghi của cuộc này.');
  X.stop();R={t,i:0,on:false,back};const fixes=t.lines.some(x=>x.better),mine=t.lines.filter(x=>x.me);
  pane().innerHTML=`<h2>Nghe lại: ${esc(t.vi)}</h2><p class="hint" style="margin:6px 0">${when(t.at)} · ${mine.length} lượt nói. Lời bạn là giọng thật đã thu${mine.some(x=>!x.clip)?' (lượt gõ chữ do máy đọc)':''}, lời máy được đọc lại. Bấm ▶ ở một câu để nghe từ câu đó.</p>
   <div class="row"><button class="btn hot" data-r="play"></button><button class="btn" data-r="top" hidden>Từ đầu</button>${fixes?`<label class="hint"><input type="checkbox" id="rFix"${LS.get('studio:talkrfix',false)?' checked':''}> Đọc thêm câu đúng sau câu sai</label>`:''}${X.canRedo&&X.canRedo(t)?'<button class="btn" data-r="redo">🔄 Diễn lại</button>':''}<button class="btn" data-r="back">Quay lại</button></div>
   <div class="chat">${t.lines.map((x,i)=>`<div class="msg ${x.me?'me':'ai'}" data-l="${i}"><span lang="en">${esc(x.text)}</span> <button class="btn say" data-from="${i}" aria-label="Nghe từ câu này">▶</button>${x.me&&(x.react!=null||!x.clip)?`<small>${x.clip?'':'không có bản ghi'}${x.react!=null?`${x.clip?'':' · '}mở miệng sau ${s1(x.react)}`:''}</small>`:''}${x.better?`<small>→ <span lang="en">${esc(x.better)}</span></small>`:''}</div>`).join('')}</div>`;
  X.show('tReplay');draw()};

/* ---------- list ---------- */
async function list(){
  X.stop();R=null;const l=await talks();
  pane().innerHTML=`<h2>Các cuộc đã nói</h2><p class="hint" style="margin:6px 0">Giữ ${KEEP} cuộc gần nhất, chỉ lưu trong trình duyệt này.</p><div class="row"><button class="btn" data-r="back">Quay lại</button></div>`+
   (l.length?`<ul class="tbk">${l.map(t=>`<li><div><b>${esc(t.vi)}</b><br><span class="hint">${when(t.at)} · ${t.lines.filter(x=>x.me).length} lượt nói</span></div><button class="btn sm" data-open="${t.at}">▶ Nghe lại</button><button class="btn sm" data-del="${t.at}">Xoá</button></li>`).join('')}</ul>`:'<p><b>Chưa có cuộc nào.</b> Nói xong một tình huống là nghe lại được ở đây.</p>');
  X.show('tReplay')}
pane().addEventListener('change',e=>{if(e.target.id==='rFix')LS.set('studio:talkrfix',e.target.checked)});
pane().addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.r==='play')R.on?halt():play(R.i);else if(d.r==='top')play(0);else if(d.r==='redo'){const {t,back}=R;X.redo(t.at,()=>X.replay(t.at,back))}else if(d.from)play(+d.from);
  else if(d.r==='back'){const back=R&&R.back;X.stop();const o=!!R;R=null;back?back():o?list():X.pick()}
  else if(d.open)X.replay(+d.open);
  else if(d.del){if(!d.sure){d.sure=1;b.textContent='Xoá hẳn?';return}
    const t=(await talks()).find(x=>x.at===+d.del);if(!t)return list();if(last&&last.at===t.at)last=null;
    try{await DB('talks','readwrite',s=>s.delete(t.at));await dropClips(clipIds(t))}catch(x){toast('Không xoá được.')}list()}});
X.spaces.push(()=>{if(pane().hidden||!R)return false;R.on?halt():play(R.i);return true});
/* The button on the first screen, once there is something to hear. */
const pick=X.onPick;X.onPick=()=>{if(pick)pick();talks().then(l=>{const m=$('tMore');if(!l.length||m.querySelector('[data-talks]'))return;const b=document.createElement('button');b.className='btn';b.dataset.talks='';b.textContent=`🔁 Nghe lại cuộc đã nói (${l.length})`;b.onclick=e=>{e.stopPropagation();list()};(m.querySelector('[data-g=review] .row')||m).append(b)})};
}
