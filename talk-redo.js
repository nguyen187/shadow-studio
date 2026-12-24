/* Tab Hội thoại: "Diễn lại", the same conversation once more (task repetition). The partner says exactly the old lines, so no
   model is needed; the learner answers again, faster and with the corrected sentences. Plugs into window.Talk.
   Key: studio:talkredo = {time of the conversation: [one entry per round]}.
   What is right cannot be judged without a model, so only this is said: whether the places that were corrected are right now,
   and only when the answer is clearly the same sentence. Nothing goes into Sổ câu sai: the corrected sentences were on the
   screen just before, so saying them here is not remembering them after days.
   The first block only computes, so tests/talk/redo.test.js can run it in node. */
{
const num=x=>typeof x==='number'&&isFinite(x)&&x>=0,obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),str=x=>typeof x==='string'?x.trim():'',list=x=>Array.isArray(x)?x:[];
const isFl=f=>obj(f)&&num(f.ms)&&f.ms>0&&num(f.words)&&f.words>0&&Array.isArray(f.pauses)&&f.pauses.every(num);
const isClip=c=>obj(c)&&!!str(c.id)&&num(c.from)&&num(c.to);
/* A saved conversation -> {turns: [{ask: the partner's lines before it, text, better, react, fl, clip}], tail: the partner's last
   lines}; null when there is nothing to answer. */
/* Until then the reaction was measured from the end the browser reports, 0.17 s after the voice (TAIL in talk.js): those times are too short. */
const TAILED=Date.parse('2026-12-25T02:00:00+07:00'),reactOf=(x,at)=>!num(x)?null:num(at)&&at<TAILED?Math.round((x+0.17)*100)/100:x;
function script(talk){const turns=[];let ask=[];
  for(const x of list(talk&&talk.lines)){if(!obj(x)||!str(x.text))continue;
    if(!x.me){ask.push(str(x.text));continue}
    turns.push({ask,text:str(x.text),better:str(x.better),react:reactOf(x.react,talk.at),fl:isFl(x.fl)?x.fl:null,clip:isClip(x.clip)?x.clip:null});ask=[]}
  return turns.length?{turns,tail:ask}:null}

/* ---------- history ---------- */
const TALKS=20,ROUNDS=6;   // conversations kept, rounds kept of each
/* A round: {at, no: its number, r: [reaction or null], h: [hint used: 0 no, 1 words, 2 whole sentence], f: [speech or null]}, one entry per answer. */
function readRedo(v){const o={};if(!obj(v))return o;
  for(const k of Object.keys(v).filter(k=>/^\d{1,15}$/.test(k)).sort((a,b)=>a-b).slice(-TALKS)){
    const l=list(v[k]).filter(x=>obj(x)&&num(x.at)&&Array.isArray(x.r)).slice(-ROUNDS).map((x,i)=>({at:x.at,no:num(x.no)&&x.no>0?Math.round(x.no):i+1,r:x.r.map(y=>num(y)?y:null),h:x.r.map((_,j)=>[1,2].includes(list(x.h)[j])?x.h[j]:0),f:x.r.map((_,j)=>{const y=list(x.f)[j];return isFl(y)?y:null})}));
    if(l.length)o[k]=l}return o}
function addRound(v,at,round){const o=readRedo(v);o[at]=[...(o[at]||[]),round].slice(-ROUNDS);
  for(const k of Object.keys(o).sort((a,b)=>a-b)){if(Object.keys(o).length<=TALKS)break;if(k!==String(at))delete o[k]}return o}
/* Per answer, the newest earlier measurement: of the last round that has one without a hint, else of the conversation itself. */
const before=(turns,rounds)=>turns.map((t,i)=>{const r=rounds.findLast(x=>x.r[i]!=null&&!x.h[i]),f=rounds.findLast(x=>x.f[i]&&!x.h[i]);return{r:r?r.r[i]:t.react,f:f?f.f[i]:t.fl}});

/* ---------- comparing ---------- */
/* -1 faster, 1 slower, 0 too close to tell apart, null not measured. The measurement itself is no better than about 0.2 s. */
const change=(a,b)=>a==null||b==null?null:Math.abs(b-a)<Math.max(0.2,a*0.1)?0:b<a?-1:1;
const mean=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:null;
/* Averages over the same answers only: those measured both times and said without a hint. log: [{said, react, hint, fl}]. */
function sumUp(old,log){
  const ok=i=>log[i]&&log[i].said&&!log[i].hint,p=old.map((o,i)=>[o.r,ok(i)?log[i].react??null:null]).filter(x=>x[0]!=null&&x[1]!=null),a=mean(p.map(x=>x[0])),b=mean(p.map(x=>x[1]));
  const q=old.map((o,i)=>[o.f,ok(i)?log[i].fl||null:null]).filter(x=>x[0]&&x[1]),add=k=>{const ms=q.reduce((s,x)=>s+x[k].ms,0),w=q.reduce((s,x)=>s+x[k].words,0);return{wpm:ms>=4000?Math.round(w/ms*6e4):null,pauses:q.reduce((s,x)=>s+x[k].pauses.length,0)}},A=add(0),B=add(1);
  return{n:p.length,old:a,now:b,change:change(a,b),only:mean(log.filter(x=>x&&x.said&&!x.hint&&x.react!=null).map(x=>x.react)),
    speech:q.length?{n:q.length,old:A.wpm,now:B.wpm,change:A.wpm==null||B.wpm==null?null:Math.abs(B.wpm-A.wpm)<A.wpm*0.1?0:B.wpm>A.wpm?1:-1,pauses:[A.pauses,B.pauses]}:null}}

/* ---------- the corrected places ---------- */
const bare=w=>w.replace(/^[^A-Za-z0-9$]+|[^A-Za-z0-9%]+$/g,''),okAt=r=>r.st.map((s,i)=>s==='ok'?i:-1).filter(i=>i>=0);
/* What the correction changed, place by place: {add: [index in better], gone: [index in wrong], at: index in wrong it stands before}. compare: index.html */
function places(compare,better,wrong){
  const A=compare(better,wrong),B=compare(wrong,better),a=okAt(A),b=okAt(B),n=A.rw.length,m=B.rw.length,range=(x,y)=>Array.from({length:Math.max(0,y-x)},(_,i)=>x+i);
  const out=a.length===b.length?[...a,n].map((_,i)=>({add:range(i?a[i-1]+1:0,i<a.length?a[i]:n),gone:range(i?b[i-1]+1:0,i<b.length?b[i]:m),at:i<b.length?b[i]:m}))
    :[{add:range(0,n).filter(i=>!a.includes(i)),gone:range(0,m).filter(i=>!b.includes(i)),at:-1}];   // the unchanged words do not pair up: one place
  return{kept:a,list:out.filter(p=>p.add.length||p.gone.length)}}
/* Were the corrected places right this time? null when the answer is not clearly the same sentence. Per place: ok true; false
   only when the old mistake itself was heard again; null when neither can be told. */
function judge(compare,better,wrong,said){
  if(!better||!said)return null;const {kept,list:L}=places(compare,better,wrong);if(!L.length)return null;
  const r=compare(better,said),old=compare(wrong,said),n=r.rw.length,len=said.split(/\s+/).filter(Boolean).length,share=kept.length?kept.filter(i=>r.st[i]==='ok').length/kept.length:0;
  const close=x=>x.score>=90&&x.extra<=1;if(!(close(r)||close(old)||kept.length>=2&&share>=0.75&&len<=n*1.6+2))return null;
  const words=(x,l)=>l.map(i=>bare(x.rw[i])).join(' ').trim();
  const parts=L.map(({add,gone,at})=>{
    const right=add.every(i=>r.st[i]==='ok'),still=gone.length>0&&gone.every(i=>old.st[i]==='ok');
    /* A missing word is missing again when the words around its place follow each other directly. */
    const gap=!gone.length&&at>=0&&(at===0||old.st[at-1]==='ok')&&(at===old.rw.length||old.st[at]==='ok')&&!(at<old.rw.length?old.ins[at]:old.tail).length;
    return{add:words(r,add),gone:words(old,gone),ok:add.length?right&&!still?true:!right&&(still||gap)?false:null:!still}});
  if(parts.every(p=>p.ok==null))return null;
  return{parts,ok:parts.some(p=>p.ok===false)?false:parts.every(p=>p.ok)?true:null}}

/* ---------- hints ---------- */
const SMALL=new Set("a an the i i'm i'd i'll i've you you're he she it it's we we're they they're me my your his her its our us them their this that that's these those there there's here is are was were am be been being do does did don't doesn't didn't have has had can can't could will would won't should must may might to of in on at for with from by about as and or but so if then than not no yes yeah oh ok okay well um uh just very really please some any what where when who how why which let's".split(' '));
/* The first hint: up to four words that carry the meaning, never a corrected one; without such words, the beginning of the
   sentence before its first corrected word. '' = too short for a first hint, show the sentence. */
function keyWords(better,text,compare){
  const target=better||text,w=target.split(/\s+/).filter(Boolean);if(w.length<3)return'';
  const fixed=new Set(better?places(compare,better,text).list.flatMap(p=>p.add):[]),key=w.map((x,i)=>[bare(x),i]).filter(([x,i])=>x&&!fixed.has(i)&&!SMALL.has(x.toLowerCase().replace(/[’‘]/g,"'"))).map(x=>x[0]).slice(0,4);
  if(key.length)return key.join(' … ');
  const first=w.findIndex((_,i)=>fixed.has(i)),k=Math.min(2,first<0?2:first);return k?w.slice(0,k).join(' ')+' …':''}

const L={script,readRedo,addRound,before,change,sumUp,places,judge,keyWords,TALKS,ROUNDS};
if(typeof window==='undefined')module.exports=L;
else if(window.Talk){
/* ==================== the page ==================== */
const {$,esc,LS,toast,compare}=window.Studio,X=window.Talk,{T,s1,say}=X,{nextTarget,startTarget}=window.TalkLogic,KEY='studio:talkredo';
const box=document.createElement('div');box.id='tRedo';box.hidden=true;$('talk').append(box);X.panes.push('tRedo');
/* R, what is open: {talk, turns, tail, back, stage: intro|run|end, no, old, i, log: [{said, react, hint, fl, clip, typed}], hint, typing: no microphone, playing} */
let R=null;
const SPC=' <kbd>Space</kbd>',btns=l=>`<div class="row">${l.map(([t,a,c])=>`<button class="btn${c?' '+c:''}" data-d="${a}">${t}</button>`).join('')}</div>`,en=t=>`<span lang="en">${esc(t)}</span>`;
const rounds=at=>readRedo(LS.get(KEY,{}))[at]||[],answered=r=>r.log.some(x=>x&&x.said);

/* The recordings are only for the end screen. A recorder that is just stopping can still store its clip: drop it twice. */
function drop(r){const ids=(r.log||[]).filter(x=>x&&x.clip).map(x=>x.clip.id);if(!ids.length||!X.dropClips)return;const f=()=>Promise.resolve(X.dropClips(ids)).catch(()=>{});f();setTimeout(f,1500)}
function save(r){if(r.saved||!answered(r))return;r.saved=true;
  LS.set(KEY,addRound(LS.get(KEY,{}),r.talk.at,{at:Date.now(),no:r.no,r:r.turns.map((_,i)=>r.log[i]&&r.log[i].react!=null?Math.round(r.log[i].react*100)/100:null),h:r.turns.map((_,i)=>r.log[i]&&r.log[i].hint||0),f:r.turns.map((_,i)=>r.log[i]&&r.log[i].fl||null)}))}
/* Whatever was measured counts, also when the learner leaves in the middle. */
function leave(){const r=R;if(!r)return;R=null;if(r.stage==='run')save(r);drop(r)}

/* ---------- start ---------- */
X.canRedo=t=>!!script(t);X.readRedo=readRedo;
X.redo=async(at,back)=>{
  const k=T.tok,talk=(await X.talks()).find(x=>x.at===at),s=talk&&script(talk);if(k!==T.tok)return;
  if(!s)return toast(talk?'Cuộc này không có câu nào của bạn để diễn lại.':'Không tìm thấy cuộc này.');
  X.stop();leave();open({talk,...s,back})};
function open(o){
  const h=rounds(o.talk.at),r=R={...o,stage:'intro',old:before(o.turns,h),no:h.length?h[h.length-1].no+1:1,log:[],i:0,hint:0,typing:false,playing:null,saved:false};
  const n=r.turns.length,fix=r.turns.filter(t=>places(compare,t.better||t.text,t.text).list.length).length,was=mean(r.old.map(x=>x.r).filter(x=>x!=null));
  box.innerHTML=`<h2>Diễn lại: ${esc(r.talk.vi||'cuộc đã nói')}</h2><p>Máy nói lại đúng các câu cũ, bạn đáp lại ${n===1?'câu của mình':`cả ${n} câu của mình`}, lần này nhanh hơn${fix?` và dùng câu đã sửa (${fix} câu)`:''}.</p>
   <p class="hint">Không cần đáp y như cũ. Nếu bạn đáp khác hẳn, câu kế tiếp của máy có thể không khớp: cứ nói tiếp.</p>
   ${was!=null?`<p>${r.no>1?'Lần gần nhất':'Lần đó'} bạn mở miệng sau trung bình <b>${s1(was)}</b>. Mỗi câu có mục tiêu riêng, ngắn hơn lần trước một chút (không dưới 1 giây).</p>`:'<p class="hint">Cuộc này chưa đo được phản xạ, nên lần này chưa có số để so.</p>'}
   ${btns([['Bắt đầu'+SPC,'go','hot'],['Quay lại','back']])}`;
  X.show('tRedo')}

/* ---------- one round ---------- */
const known=r=>r.old.map(x=>x.r).filter(x=>x!=null),goal=(r,i)=>{const o=r.old[i].r;return o!=null?nextTarget(o,o):startTarget(known(r))};   // about 8% under last time, between 1 and 6 s
const KEYS={listen:['■ Nói xong'+SPC,'rec'],speak:['Ngắt lời'+SPC,''],idle:['● Nói'+SPC,'pri']};
function st(state,text){T.state=state;const b=$('rdMic');if(!b)return;const [h,c]=KEYS[state]||['● Nói'+SPC,'pri'];if(b.dataset.s!==state){b.dataset.s=state;b.innerHTML=state==='speak'&&R&&R.i>=R.turns.length?'Xem kết quả'+SPC:h;b.className='btn '+c;b.disabled=state==='wait'}
  if(state!=='listen')$('rdBar').hidden=true;if(text!=null)$('rdSt').textContent=text}
async function go(){
  X.unlock();X.stop();const r=R,k=T.tok;r.stage='run';
  box.innerHTML=`<div class="hd"><b data-focus id="rdN"></b><span id="rdT"></span></div><div class="chat" id="rdC" role="log" aria-label="Cuộc trò chuyện"></div><div class="rdh" id="rdH" aria-live="polite"></div><div class="tbar" id="rdBar" aria-hidden="true" hidden><i></i></div><div class="tst" id="rdSt"></div>
   <div class="row"><button class="btn pri" id="rdMic" data-d="mic"></button><button class="btn" id="rdHint" data-d="hint">Xem gợi ý</button><button class="btn" id="rdSkip" data-d="skip">Bỏ qua câu này</button><button class="btn" data-d="stop">Dừng</button>
   <form class="tin" id="rdForm"><input id="rdTxt" autocomplete="off" placeholder="Hoặc gõ câu trả lời…" aria-label="Gõ câu trả lời"><button class="btn" type="submit">Gửi</button></form></div>`;
  $('rdTxt').onfocus=()=>{if(T.state==='listen'){X.stop();st('idle','Gõ câu trả lời, hoặc bấm Nói.')}};$('rdTxt').oninput=()=>{if($('rdTxt').value.trim())$('rdTxt').onfocus()};   // focus can stay in the box
  $('rdForm').onsubmit=e=>{e.preventDefault();const x=$('rdTxt').value.trim();if(!x||R!==r||r.stage!=='run'||r.i>=r.turns.length||T.state==='wait')return;X.stop();$('rdTxt').value='';answer({said:x,react:null,typed:true})};
  head();X.show('tRedo');st('wait','Cho phép micro nếu trình duyệt hỏi…');const ok=await X.mic();if(k!==T.tok||R!==r)return;   // asked now, so the question never counts as reaction time
  r.typing=!ok;turn()}
function head(){const r=R,i=r.i,n=r.turns.length,o=i<n?r.old[i].r:null;$('rdN').textContent=i<n?`Câu ${i+1}/${n}`:'Câu cuối của máy';$('rdT').textContent=i<n?`Mục tiêu: ${s1(goal(r,i))}${o!=null?` (lần trước ${s1(o)})`:''}`:'';
  $('rdH').innerHTML='';$('rdHint').hidden=$('rdSkip').hidden=$('rdForm').hidden=i>=n;$('rdHint').disabled=false;$('rdHint').textContent='Xem gợi ý'}
const scroll=()=>{const c=$('rdC');c.scrollTop=c.scrollHeight};
function bubble(cls,html){const m=document.createElement('div');m.className='msg '+cls;m.innerHTML=html;$('rdC').append(m);scroll();return m}
function partner(t){const hide=$('tHide').checked;bubble('ai'+(hide?' blur':''),`<span class="tx" lang="en"${hide?' tabindex="0" title="Bấm để hiện chữ"':''}>${esc(t)}</span>${say(t,'Nghe lại')}`)}
const rate=()=>num(R.talk.rate)&&R.talk.rate>=0.5&&R.talk.rate<=1.5?R.talk.rate:0.95;
/* The partner's lines before answer r.i (or the last ones), then the learner's turn. */
async function turn(){
  const r=R,k=T.tok,last=r.i>=r.turns.length,L=last?r.tail:r.turns[r.i].ask;r.hint=0;r.cut=false;let end=0;
  if(last&&!L.length)return finish();head();
  for(const t of L){partner(t);if(r.cut)continue;st('speak','🔊 Đang nói…');end=await X.speak(t,rate());if(k!==T.tok||R!==r)return}
  if(last)return finish();if(r.cut)end=0;
  if($('rdTxt').value.trim()&&document.activeElement===$('rdTxt'))return st('idle','Gõ xong bấm Gửi, hoặc bấm Nói.');
  if(r.typing)return st('idle','Không có micro: gõ câu trả lời, hoặc bấm Nói để thử lại. Gõ chữ thì không đo phản xạ.');
  listen(end)}
function listen(from){
  const r=R,g=goal(r,r.i),bar=$('rdBar');st('listen','🎙 …');bar.hidden=true;
  X.hear(from,{voice:true,
    live(x,ms,loud,left){if(R!==r)return;const w=ms/1000;if(!X.ending(bar,left)){bar.hidden=!!x||loud||!from;if(!bar.hidden){bar.firstElementChild.style.width=Math.min(100,w/g*100)+'%';bar.classList.toggle('late',w>g)}}
      $('rdSt').textContent=x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':from&&w<Math.max(5,g+2)?`🎙 Đáp đi! ${s1(w)} / ${s1(g)}`:`🎙 ${from?s1(w)+'… ':''}Nói đi. Bí thì bấm Xem gợi ý.`},
    closing(){st('wait')},
    done(said,react,fl,h){if(R!==r)return;r.typing=false;if(said)answer({said,react,fl,clip:h&&h.clip||null});else st('idle','Chưa nghe ra chữ nào. Bấm Nói để thử lại.')},
    fail(m){if(R!==r)return;r.typing=true;st('idle',m)}})}
function answer(a){
  const r=R,g=goal(r,r.i),x=r.log[r.i]={said:a.said||'',react:a.said?a.react??null:null,fl:a.fl||null,clip:a.clip||null,hint:r.hint,typed:!!a.typed};
  if(x.said)bubble('me',en(x.said)+(x.react==null?'':`<small>mở miệng sau ${s1(x.react)}${x.hint?' · có xem gợi ý':x.react<=g?' ✓ kịp':' · chậm hơn mục tiêu'}</small>`));else bubble('me rds','<i>bỏ qua</i>');
  r.i++;turn()}
/* First the words that carry the meaning, then the sentence. The microphone stays open meanwhile. */
function hint(){
  const r=R;if(!r||r.stage!=='run'||r.i>=r.turns.length)return;const t=r.turns[r.i],kw=r.hint?'':keyWords(t.better,t.text,compare);r.hint=kw?1:2;
  $('rdH').innerHTML=kw?`<p>💡 <b lang="en">${esc(kw)}</b></p>`:`<p>💡 ${t.better?'Câu đã sửa':'Câu bạn đã nói'}: <b lang="en">${esc(t.better||t.text)}</b></p>`;
  if(kw)$('rdHint').textContent='Xem cả câu';else $('rdHint').disabled=true}
function press(){const r=R;if(!r||r.stage!=='run')return;
  if(T.state==='listen'){if(T.hear)T.hear.finish()}else if(T.state==='speak'){r.cut=true;X.hush()}else if(T.state==='idle'){X.unlock();X.hush();listen(0)}}
function stop(){const r=R,p=T.state==='listen'&&T.hear&&T.hear.peek();X.stop();
  if(p&&r.i<r.turns.length)r.log[r.i]={said:p.said,react:p.react??null,fl:p.fl||null,clip:p.clip||null,hint:r.hint,typed:false};   // the sentence being said counts
  answered(r)?finish():back()}
function back(){const r=R;X.stop();leave();r&&r.back?r.back():X.pick()}

/* ---------- the end ---------- */
const q=t=>`“${en(t)}”`;
/* What can be said about the corrected places of one answer. */
function verdict(t,x){
  if(!t.better||!x.said||!places(compare,t.better,t.text).list.length)return'';if(x.hint===2)return'<span class="hint">Đã xem cả câu gợi ý nên không tính chỗ sửa.</span>';
  const j=x.judge;if(!j)return'<span class="hint">Lần này bạn nói khác câu cũ nên không so chỗ sửa.</span>';
  return j.parts.filter(p=>p.ok!=null).map(p=>p.ok?`<span class="ok">✓ ${p.add?q(p.add):`đã bỏ ${q(p.gone)}`}</span>`:`<span class="rdn">${!p.gone?`máy vẫn chưa nghe thấy ${q(p.add)}`:!p.add?`máy vẫn nghe thừa ${q(p.gone)}`:`máy vẫn nghe ${q(p.gone)}, câu sửa là ${q(p.add)}`}</span>`).join(' · ')}
function time(o,x){
  if(!x||!x.said)return'Bỏ qua';if(x.typed)return'Gõ chữ, không đo phản xạ';if(x.react==null)return'Lần này không đo được phản xạ';if(x.hint)return`Mở miệng sau ${s1(x.react)}, có xem gợi ý nên không so`;
  const c=change(o.r,x.react);return c==null?`Mở miệng sau ${s1(x.react)} (trước đó chưa đo được)`:`Mở miệng: ${s1(o.r)} → <b>${s1(x.react)}</b> ${c<0?'<span class="ok">nhanh hơn</span>':c?'<span class="rdn">chậm hơn</span>':'gần như cũ'}`}
function finish(){
  const r=R;X.stop();T.state='';r.stage='end';save(r);
  r.turns.forEach((t,i)=>{const x=r.log[i];if(x)x.judge=x.said&&x.hint<2?judge(compare,t.better,t.text,x.said):null});
  const u=sumUp(r.old,r.log),v=u.speech,all=r.log.filter(x=>x&&x.said),hints=all.filter(x=>x.hint).length,J=all.filter(x=>x.judge&&x.judge.ok!=null),right=J.filter(x=>x.judge.ok).length,prev=r.no>1?'lần đo gần nhất':'cuộc gốc';
  const line=u.n?'<b>'+(u.change<0?`Bạn mở miệng nhanh hơn ${prev}.`:u.change>0?`Lần này mở miệng chậm hơn ${prev}.`:`Phản xạ gần như ${prev}.`)+'</b>'+(u.n<3?` Mới so được ${u.n} câu nên chưa nói lên nhiều.`:'')+(u.change<0?' Một phần là do bạn đã biết trước câu hỏi.':''):u.only!=null?'Trước đó chưa đo được phản xạ nên chưa so được. Lần sau sẽ so với lần này.':all.some(x=>x.react!=null)?'Câu nào đo được cũng có xem gợi ý, nên không so phản xạ.':'Lần này không đo được phản xạ.';
  const book=new Set(list(LS.get('studio:talkfix',[])).map(x=>obj(x)?x.better:''));r.weak=X.drill?r.turns.filter((t,i)=>t.better&&book.has(t.better)&&!(r.log[i]&&r.log[i].judge&&r.log[i].judge.ok)).map(t=>t.better):[];
  const mine=r.log.some(x=>x&&x.clip)&&X.playClip;
  box.innerHTML=`<h2>Xong lần diễn lại ${r.no}: ${esc(r.talk.vi||'cuộc đã nói')}</h2><p>${line}</p>
   <div class="tsum"><div><b>${u.n?`${s1(u.old)} → ${s1(u.now)}`:u.only!=null?s1(u.only):'–'}</b>trung bình trước khi mở miệng${u.n?` (${u.n} câu đo được cả hai lần)`:''}</div>
   ${v&&v.now!=null&&v.old!=null?`<div><b>${v.old} → ${v.now}</b>từ mỗi phút khi đang nói${v.change?'':' (gần như cũ)'}</div>`:''}${v?`<div><b>${v.pauses[0]} → ${v.pauses[1]}</b>lần ngừng hơn 1 giây giữa câu (${v.n} câu)</div>`:''}
   ${J.length?`<div><b>${right}/${J.length}</b>câu có chỗ sửa đã đúng</div>`:''}${hints?`<div><b>${hints}</b>câu có xem gợi ý, không tính vào trung bình</div>`:''}</div>
   ${btns([['Diễn lại lần nữa'+SPC,'again','hot'],...(mine?[['▶ Nghe giọng lần này','play']]:[]),...(r.weak.length?[['Luyện câu sai','drill']]:[]),['Quay lại','back']])}
   <ol class="tfix rdl">${r.turns.map((t,i)=>{const x=r.log[i],w=x?verdict(t,x):'';return`<li data-i="${i}">${t.ask.length?`<span class="hint">${en(t.ask[t.ask.length-1])}</span><br>`:''}${x&&x.said?`<b class="mine" lang="en">${esc(x.said)}</b>${x.clip&&X.playClip?` <button class="btn say" data-now="${i}" aria-label="Nghe giọng lần này">▶ lần này</button>`:''}${t.clip&&X.playClip?` <button class="btn say" data-was="${i}" aria-label="Nghe giọng ở cuộc gốc">▶ cuộc gốc</button>`:''}<br>`:''}<span class="rdt">${x?time(r.old[i],x):'Chưa tới câu này'}</span>${t.better?`<br>→ <span lang="en">${X.mark(t.better,t.text)}</span> ${say(t.better,'Nghe câu sửa')}${w?`<br><span class="rdt">${w}</span>`:''}`:''}</li>`}).join('')}</ol>
   <p class="hint">Bài này không có AI chấm: câu mới bạn nói khác đi thì máy không biết đúng hay sai. Máy cũng có thể nghe nhầm.${mine?' Bản ghi lần này chỉ giữ tới khi bạn rời trang này.':''}</p>`;
  X.show('tRedo')}
/* l: [[line, clip]] */
function mark(){const p=R&&R.playing,b=box.querySelector('[data-d=play]');if(b)b.textContent=p?'■ Dừng':'▶ Nghe giọng lần này';box.querySelectorAll('[data-i]').forEach(x=>x.classList.toggle('now',!!p&&+x.dataset.i===p.i))}
function halt(){X.stop();if(R){R.playing=null;mark()}}
async function play(l){X.unlock();X.stop();const r=R,k=T.tok;T.state='play';let ok=true;
  for(const [i,c] of l){r.playing={i};mark();ok=await X.playClip(c,k);if(k!==T.tok||R!==r)return;if(!ok)break;await new Promise(f=>setTimeout(f,400));if(k!==T.tok||R!==r)return}
  T.state='';r.playing=null;mark();if(!ok)toast('Không mở được bản ghi.')}
function again(){const r=R;X.stop();leave();open({talk:r.talk,turns:r.turns,tail:r.tail,back:r.back});go()}

/* ---------- buttons, keys, leaving ---------- */
box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!R||e.detail>1)return;const d=b.dataset,r=R;
  if(d.say){if(r.playing)halt();return}   // talk.js reads it aloud
  if(d.now)return play([[+d.now,r.log[d.now].clip]]);if(d.was)return play([[+d.was,r.turns[d.was].clip]]);
  if(d.d==='go')go();else if(d.d==='back')back();else if(d.d==='mic')press();else if(d.d==='hint')hint();else if(d.d==='stop')stop();else if(d.d==='again')again();
  else if(d.d==='skip'){if(T.state!=='wait'&&r.i<r.turns.length){X.stop();answer({said:''})}}
  else if(d.d==='play')r.playing?halt():play(r.log.map((x,i)=>[i,x&&x.clip]).filter(x=>x[1]));
  else if(d.d==='drill'){const l=r.weak;X.stop();leave();X.drill(l)}});
box.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('.blur .tx'))e.target.closest('.msg').classList.remove('blur')});
X.spaces.push(()=>{if(box.hidden||!R)return false;if(R.stage==='intro')go();else if(R.stage==='run')press();else if(R.playing)halt();else again();return true});
const pick=X.onPick;X.onPick=()=>{leave();if(pick)pick()};   // also when the tab is opened again after leaving it in the middle
window.addEventListener('pagehide',leave);
}
}
