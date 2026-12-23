/* Tab Hội thoại: goal-oriented talk with Claude or a local model (serve.py /api/talk). Classic script, loaded after the
   main one; everything shared comes from window.Studio (index.html). Saved corrections, progress and the learner's own
   scenarios are in talk-review.js, which plugs into window.Talk. */
{
const {$,esc,LS,toast,compare,getMic,rec,SR,enVoice,isTalk,enterTalk,leaveTalk,setTalkHandler}=window.Studio;
const now=()=>performance.now(),X=window.Talk={};   // X: shared with talk-review.js, whose parts are all optional
const tAll=()=>[...(X.mine?X.mine():[]),...(window.TALK_SCENARIOS||[])];
const TLV={easy:['Use very simple words (A2 level) and short sentences of at most 10 words.',0.8],mid:['Use everyday English (B1 level).',0.95],hard:['Speak like a native speaker, with natural idioms.',1.05]};
const CATS=[['daily','Đời thường'],['travel','Du lịch'],['work','Công việc'],['interview','Phỏng vấn'],['social','Giao tiếp'],['mine','Của tôi']];
/* tok changes whenever whatever is running must stop; run changes only with a new conversation. */
const T=X.T={sc:null,msgs:[],turns:[],done:[],touched:[],tok:0,run:0,state:'',over:false,tick:0,q:Promise.resolve(),reply:null,noise:0.004};

/* ---------- server ---------- */
const tPost=(messages,extra,signal)=>fetch('/api/talk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,...extra}),signal});
async function tBad(r){throw new Error((await r.json().catch(()=>({}))).error||'server '+r.status)}
const tAsk=X.ask=async(messages,extra)=>{const r=await tPost(messages,extra);if(!r.ok)await tBad(r);const j=await r.json();if(j.error)throw new Error(j.error);T.engine=j.engine;return j.text};
/* Streams a reply: add(piece) for every piece. A server without streaming answers in one piece. */
async function tStream(messages,add,signal){
  const r=await tPost(messages,{stream:true},signal);if(!r.ok)await tBad(r);
  if(!/ndjson/.test(r.headers.get('Content-Type')||'')){const j=await r.json();T.engine=j.engine;add(j.text||'');return}
  const rd=r.body.getReader(),dec=new TextDecoder();let buf='',got=false,done=false;
  const line=l=>{if(!l.trim())return;const j=JSON.parse(l);if(j.error)throw new Error(j.error);if(j.delta){got=true;add(j.delta)}if(j.done){done=true;T.engine=j.engine;if(!got&&j.text)add(j.text)}};
  for(;;){const {value,done:end}=await rd.read();buf+=end?dec.decode():dec.decode(value,{stream:true});const ls=buf.split('\n');buf=ls.pop();ls.forEach(line);if(end){line(buf);break}}
  if(!done)throw new Error('mất kết nối')}
async function tCheck(){
  const w=$('tWarn');w.hidden=false;w.textContent='Đang khởi động máy trò chuyện…';let j=null;
  try{const r=await fetch('/api/talk');if(r.ok)j=await r.json()}catch(e){}
  if(j&&j.model){T.engine=j.engine;w.hidden=true;
    $('tEng').innerHTML=j.engine==='claude'?'Đang nói chuyện với <b>Claude</b> (qua Claude Code trên máy bạn, tính vào hạn mức của tài khoản đó).'
      :`Đang dùng model ${esc(j.model)} trên máy.`+(j.claude==='login'?' <b>Claude Code đã hết hạn đăng nhập</b>: chạy <code>claude auth login</code> trong Terminal rồi bấm lại tab này để nói chuyện với Claude.':j.claude==='missing'?' Cài Claude Code để nói chuyện với Claude.':'');
    if(j.engine==='ollama')tAsk([{role:'user',content:'Say OK.'}]).catch(()=>{});return}   // loads the model before the first real turn
  w.textContent=!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?'Tab này chỉ chạy trên máy bạn: chạy python3 serve.py trong thư mục shadow-studio rồi mở http://localhost:8940.'
    :!j?'Server đang chạy là bản cũ hoặc đã tắt. Chạy lại python3 serve.py, sau đó tải lại trang.'
    :j.error==='no-ollama'?'Chưa cài Ollama. Cài từ ollama.com, chạy “ollama pull gemma3:4b” rồi tải lại trang.'
    :j.error==='no-model'?'Ollama chưa có model. Chạy “ollama pull gemma3:4b” rồi tải lại trang.':'Không mở được Ollama. Chạy “ollama serve” rồi tải lại trang.'}

/* ---------- screens ---------- */
const PANES=['tPick','tPrep','tRun','tDone','tBook','tMine'];
const tShow=X.show=id=>{for(const p of PANES)if($(p))$(p).hidden=p!==id;const f=$(id).querySelector('h2,[data-focus]');if(f){f.tabIndex=-1;f.focus({preventScroll:true})}
  if($('talk').getBoundingClientRect().top<0)$('talk').scrollIntoView({block:'start'})};
function setTalk(on){
  if(on===isTalk())return;
  if(!on){   // keep an unfinished conversation, so coming back continues it
    if(T.cut){if(T.state!=='wait')T.skip();else if(T.undo)T.undo()}
    tStop();leaveTalk();return}
  enterTalk();tCheck();
  if(!T.sc||!T.turns.length)tPick();else if(T.over)tFinish();else{tShow('tRun');tSt('idle','Đang tạm dừng. Bấm Nói để tiếp tục, hoặc 🔊 để nghe lại câu cuối.')}}
const tHist=X.hist=id=>LS.get('studio:talkhist',{})[id]||[];
const tLast=id=>tHist(id).findLast(x=>x.react!=null),s1=X.s1=x=>x.toFixed(1).replace('.',',')+'s';
const tGoal=id=>{const l=tLast(id);return l&&l.react>=0.9?Math.max(0.8,Math.floor(l.react*9)/10):null};   // time target: 10% under the last average
let cat=LS.get('studio:talkcat','');
const tPick=X.pick=()=>{tStop();T.sc=null;tShow('tPick');$('tLv').value=LS.get('studio:talklv','easy');$('tHide').checked=LS.get('studio:talkhide',false);
  const all=tAll(),cats=CATS.filter(c=>all.some(s=>s.cat===c[0])),chips=all.length>8&&cats.length>1;if(!chips||!cats.some(c=>c[0]===cat))cat='';
  $('tCats').hidden=!chips;$('tCats').innerHTML=[['','Tất cả'],...cats].map(c=>`<button class="btn${c[0]===cat?' on':''}" data-cat="${c[0]}" aria-pressed="${c[0]===cat}">${c[1]}</button>`).join('');
  $('tScs').innerHTML=all.filter(s=>!cat||s.cat===cat).map(s=>{const n=tHist(s.id).length,l=tLast(s.id);return`<button class="card" data-id="${esc(s.id)}"><b>${esc(s.vi)}</b><span>${esc(s.sub||'')}${n?` · đã tập ${n} lần${l?`, phản xạ ${s1(l.react)}`:''}`:''}</span></button>`}).join('');
  if(X.onPick)X.onPick()};
$('tCats').onclick=e=>{const b=e.target.closest('[data-cat]');if(b){cat=b.dataset.cat;LS.set('studio:talkcat',cat);tPick();const c=$('tCats').querySelector('.on');if(c)c.focus()}};
$('tLv').onchange=()=>LS.set('studio:talklv',$('tLv').value);$('tHide').onchange=()=>LS.set('studio:talkhide',$('tHide').checked);
$('tScs').onclick=e=>{const c=e.target.closest('.card');if(c)tPrep(c.dataset.id)};
const say=X.say=(t,l='Nghe')=>`<button class="btn say" data-say="${esc(t)}" aria-label="${l}">🔊</button>`;
const tPrep=X.prep=id=>{
  tStop();const s=tAll().find(x=>x.id===id);if(!s)return tPick();const g=tGoal(id),ph=(s.phrases||[]).filter(p=>p&&p[0]);
  $('tPrep').innerHTML=`<h2>${esc(s.vi)}</h2><p class="hint">${esc(s.sub||'')}</p><p class="tcap">Bạn cần làm được</p><ol class="tgl">${s.goals.map(x=>`<li>${esc(x[0])}</li>`).join('')}</ol>`+
    (ph.length?`<p class="tcap">Câu hữu ích: nghe rồi nói theo vài lần</p><ul class="tph">${ph.map(p=>`<li>${say(p[0])}<span><b lang="en">${esc(p[0])}</b><br><span class="hint">${esc(p[1]||'')}</span></span></li>`).join('')}</ul>`:'')+
    (X.chart?X.chart(tHist(id),'Phản xạ ở tình huống này'):'')+
    `<div class="row"><button class="btn hot" data-go="0">Bắt đầu</button>${g?`<button class="btn" data-go="${g}">Nói nhanh hơn: mở miệng trong ${s1(g)}</button>`:''}<button class="btn" data-back>Tình huống khác</button>${X.prepTools?X.prepTools(s):''}</div>`;
  tShow('tPrep');
  $('tPrep').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go)tStart(id,+b.dataset.go);else if('back'in b.dataset)tPick();else if(X.onPrep)X.onPrep(b,s)}};

/* ---------- state, stop, speech out ---------- */
const MIC={listen:['■ Nói xong <kbd>Space</kbd>','rec'],speak:['Ngắt lời <kbd>Space</kbd>',''],wait:['● Nói <kbd>Space</kbd>','pri']};
const tNoThink=()=>$('tChat').querySelectorAll('.think').forEach(x=>x.remove());
function tSt(state,text){
  T.state=state;const [h,c]=MIC[state]||MIC.wait,b=$('tMic');if(b.dataset.s!==state){b.dataset.s=state;b.innerHTML=h;b.className='btn '+c;b.disabled=state==='wait'||state===''}
  if(state!=='listen')$('tBar').hidden=true;if(state!=='wait')tNoThink();
  if(text!=null)$('tSt').textContent=text}
const tStop=X.stop=()=>{T.tok++;T.state='';T.cut=T.undo=null;if(T.ctl){T.ctl.abort();T.ctl=null}if(T.hear)T.hear.stop();tHush()};
function tHush(){try{speechSynthesis.cancel()}catch(e){}if(T.hush)T.hush()}
try{speechSynthesis.getVoices()}catch(e){}   // Safari and Chrome load the voices late: ask early
/* Safari only lets a page talk and hear after a click: use the click on Bắt đầu for both. */
const tUnlock=X.unlock=()=>{try{const u=new SpeechSynthesisUtterance('.');u.volume=0;speechSynthesis.speak(u)}catch(e){}
  try{const ac=rec.ac||(rec.ac=new AudioContext());if(ac.state!=='running')ac.resume().catch(()=>{})}catch(e){}};
/* Says one text. Resolves with the time the voice really ended, or 0 when that is unknown (interrupted, no sound). */
const tSpeak=X.speak=(text,rate)=>new Promise(res=>{
  const S=window.speechSynthesis;if(!S)return res(0);
  let over=false,began=0,idle=0;const t0=now();if(T.hush)T.hush();
  const end=at=>{if(over)return;over=true;clearInterval(poll);if(T.hush===hush)T.hush=null;res(at)},hush=T.hush=()=>end(0);
  const max=5000+text.split(' ').length*800/(rate||1);
  // Safari sometimes never reports the end, and says nothing at all when it blocks speech: watch it ourselves
  const poll=setInterval(()=>{const n=now();if(S.speaking){began=began||n;idle=0}else if(began&&!S.pending){if(!idle)idle=n;else if(n-idle>400)return end(idle)}
    if(!began&&n-t0>(T.mute?800:4000)){try{S.cancel()}catch(e){}end(0);if(!T.mute)toast('Trình duyệt không phát được tiếng. Kiểm tra âm lượng, hoặc bấm 🔊.');T.mute=true}
    else if(n-t0>max){try{S.cancel()}catch(e){}end(0)}},100);
  const go=()=>{if(over)return;try{const u=T.utt=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=rate||0.95;const v=enVoice();if(v)u.voice=v;   // T.utt: an utterance nobody holds can lose its end event
    u.onstart=()=>{began=began||now()};u.onend=()=>{if(began)T.mute=false;end(began?now():0)};u.onerror=()=>end(0);if(S.paused)S.resume();S.speak(u)}catch(e){end(0)}};
  if(S.speaking||S.pending){S.cancel();setTimeout(go,80)}else go()});   // Safari drops a speak() that directly follows cancel()

/* ---------- speech in ----------
   Listens for one turn: ends after a silence once words were heard, or with T.hear.finish().
   Reaction time = from the end of the partner's voice to the start of the sound that became the first words. The start is
   taken from the microphone level, but only sounds that last (not a click or a cough) and only the last one before the
   first recognised word count, so noise and the partner's own echo are left out. */
const LEAD=250,GAP=600,MIN=140;   // ms: ignored after opening; a longer pause starts a new sound; shorter sounds are noise
const tHear=X.hear=async(from,{live,done,fail,closing,quietMs=2500})=>{
  const k=T.tok;if(!SR)return fail('Trình duyệt này không nhận dạng giọng nói. Gõ câu trả lời, hoặc mở bằng Safari/Chrome.');
  const ok=await getMic();if(k!==T.tok)return;
  if(!ok)return fail('Không dùng được micro. Cho phép micro cho trang này (Safari: menu Safari → Cài đặt cho localhost → Micro), hoặc gõ câu trả lời.');
  const t0=now(),levels=[];let base='',cur='',sr=null,src=null,an=null,ended=false,heard=0,textAt=0,loudAt=0,snd=null,prev=null,onset=0,opened=t0,quick=0;
  try{const ac=rec.ac||(rec.ac=new AudioContext());if(ac.state!=='running')ac.resume().catch(()=>{});an=ac.createAnalyser();an.fftSize=2048;src=ac.createMediaStreamSource(rec.stream);src.connect(an)}catch(e){an=null}
  const buf=new Float32Array(2048),text=()=>(base+' '+cur).trim();
  const shut=()=>{clearInterval(tick);ended=true;if(src){try{src.disconnect()}catch(e){}src=null}};
  const kill=()=>{shut();if(sr){sr.dead=true;try{sr.abort()}catch(e){}sr=null}if(T.hear===me)T.hear=null};
  const giveUp=m=>{kill();fail(m)};
  const me=T.hear={stop:kill,finish(){
    if(ended||now()-t0<350)return;shut();closing();let sent=false;   // 350 ms: the second half of a double click
    const send=()=>{if(sent||k!==T.tok)return;sent=true;const x=text();kill();done(x,onset&&from?Math.max(0,onset-from)/1000:null)};
    if(sr){sr.onend=send;setTimeout(send,1200);try{sr.stop()}catch(e){send()}}else send()}};
  const words=()=>{const n=now();textAt=n;if(heard||!text())return;heard=n;const s=snd&&snd.ms>=MIN&&n-snd.at>250?snd:prev;if(s&&s.ms>=MIN&&n-s.last<2000)onset=s.at};   // no usable sound: no time rather than a wrong one
  const open=()=>{const r=sr=new SR();opened=now();r.lang='en-US';r.continuous=true;r.interimResults=true;
    r.onresult=e=>{if(r.dead)return;let x='';for(let i=0;i<e.results.length;i++)x+=e.results[i][0].transcript+' ';if(x.trim()!==cur.trim()){cur=x;words()}};
    r.onerror=e=>{if(r.dead||ended)return;const x=e.error;
      if(x==='no-speech'||x==='aborted')return;
      giveUp(navigator.brave?'Brave không nhận dạng giọng nói. Mở bằng Safari/Chrome, hoặc gõ câu trả lời.'
        :x==='not-allowed'||x==='service-not-allowed'?'Trình duyệt chưa cho nhận dạng giọng nói. Trên Mac, bật Cài đặt hệ thống → Bàn phím → Đọc chính tả (Dictation), rồi tải lại trang. Hoặc gõ câu trả lời.'
        :x==='network'?'Nhận dạng giọng nói cần mạng. Gõ câu trả lời.':x==='audio-capture'?'Không lấy được tiếng từ micro. Kiểm tra micro, hoặc gõ câu trả lời.':'Không nhận dạng được giọng nói ('+x+'). Gõ câu trả lời.')};
    r.onend=()=>{if(r.dead||ended||k!==T.tok)return;base=text();cur='';   // the browser closes it after a pause: keep listening
      quick=now()-opened<500?quick+1:0;if(quick>=6)return giveUp('Nhận dạng giọng nói cứ tự tắt. Tải lại trang, hoặc gõ câu trả lời.');
      setTimeout(()=>{if(!ended&&k===T.tok)tryOpen()},120+quick*150)};
    r.start()};
  const tryOpen=()=>{try{open()}catch(e){giveUp('Không bật được nhận dạng giọng nói. Gõ câu trả lời.')}};
  const tick=setInterval(()=>{const n=now(),x=text();
    if(an){an.getFloatTimeDomainData(buf);let q=0;for(const v of buf)q+=v*v;q=Math.sqrt(q/buf.length);
      levels.push(q);if(levels.length>60)levels.shift();
      if(levels.length>=10){const s=[...levels].sort((a,b)=>a-b)[levels.length>>3];T.noise=s>T.noise?T.noise*0.9+s*0.1:s}   // quiet moments of the last 3 s = the room
      if(n-t0>LEAD&&q>Math.max(0.008,T.noise*3)){if(!snd||n-snd.last>GAP){if(snd&&snd.ms>=MIN)prev=snd;snd={at:n-40,ms:0,last:n}}snd.ms+=snd.last===n?0:Math.min(60,n-snd.last);snd.last=n;if(snd.ms>=MIN)loudAt=n}}
    if(loudAt>Math.max(textAt,opened)&&snd&&n-snd.at>6000&&n-Math.max(textAt,opened)>6000&&sr){const r=sr;r.dead=true;base=x;cur='';try{r.abort()}catch(e){}opened=n;setTimeout(()=>{if(!ended&&k===T.tok)tryOpen()},150)}   // it hears sound but stopped giving words
    live(x,n-(from||t0),snd&&snd.ms>=MIN&&n-snd.last<GAP);
    if((x&&n-Math.max(textAt,loudAt)>quietMs)||(x&&n-textAt>6000)||n-t0>90000)me.finish()},50);
  tryOpen()};

/* ---------- one line of the partner ---------- */
const tStrip=x=>x.replace(/\*[^*]*\*|\([^)]*\)/g,' ').replace(/^\s*(?:(?:Mr|Mrs|Ms|Dr)\.? )?[A-Z][\w ]{0,15}:\s/,'').replace(/[*_#"“”]/g,'').replace(/\p{Extended_Pictographic}|\uFE0F/gu,'').replace(/\s+/g,' ').trim();
const tClean=x=>tStrip(x)||'Sorry, could you say that again?';
const tHold=x=>{if((x.split('*').length-1)%2)x=x.slice(0,x.lastIndexOf('*'));const p=x.lastIndexOf('(');return p>x.lastIndexOf(')')?x.slice(0,p):x};   // hold back an unfinished *action* or (note)
/* End of the first whole sentence at or after i, or -1. */
function tSentence(t,i){const re=/[.!?…]+['’)]*\s+/g;re.lastIndex=i;for(let m;m=re.exec(t);){if(!/(?:^|[\s(])(?:Mr|Mrs|Ms|Dr|St|No|vs|etc|[A-Za-z]|[a-z]\.[a-z])\.\s*$/.test(t.slice(i,re.lastIndex)))return re.lastIndex}return-1}
function tVoice(){
  const k=T.tok,q=[];let raw='',shut=false,cut=false,at=0,wake=()=>{},m=null;
  const draw=t=>{if(!t&&!m)return;if(!m){tNoThink();m=document.createElement('div');m.className='msg ai'+($('tHide').checked?' blur':'');m.innerHTML='<span class="tx" lang="en"></span>'+say('','Nghe lại');if($('tHide').checked)Object.assign(m.firstChild,{tabIndex:0,title:'Bấm để hiện chữ'});$('tChat').append(m)}
    m.firstChild.textContent=t;m.lastChild.dataset.say=t;tScroll()};
  const v={hold:false,text:'',get started(){return at>0},
    add(d){raw+=d;v.pump()},
    pump(){if(v.hold||cut||k!==T.tok)return;v.text=shut?tClean(raw):tStrip(tHold(raw));draw(v.text);
      for(let n;(n=tSentence(v.text,at))>0;at=n)q.push(v.text.slice(at,n).trim());
      if(shut&&at<v.text.length){q.push(v.text.slice(at));at=v.text.length}wake()},
    reset(){raw='';at=0},
    close(whole=true){if(!whole)raw=v.text.slice(0,at);shut=true;v.pump()},
    stop(){cut=true;v.text=v.text.slice(0,at).trim();draw(v.text);tHush();wake()},   // interrupted: the partner said only this much
    async play(){let began=false;for(;;){if(k!==T.tok)return false;if(cut){T.heardAt=0;return true}
      if(q.length){if(!began){began=true;tSt('speak','🔊 Đang nói… nghĩ câu đáp ngay khi đang nghe.')}const e=await tSpeak(q.shift(),T.rate);if(k===T.tok)T.heardAt=e}
      else if(shut)return true;else await new Promise(r=>wake=r)}}};
  return v}
async function tPlayed(v){if(await v.play()){T.cut&&T.cut();T.cut=T.undo=T.skip=null;T.over?tFinish():tListen()}}
const tScroll=()=>{const c=$('tChat');c.scrollTop=c.scrollHeight};

/* ---------- conversation ---------- */
const tStart=X.start=async(id,target)=>{
  tStop();tUnlock();const s=tAll().find(x=>x.id===id),lv=$('tLv').value,L=TLV[lv]||TLV.easy;if(!s)return tPick();
  const tw=s.twists&&s.twists.length?s.twists[Math.floor(Math.random()*s.twists.length)]:'bring up an unexpected complication.';
  Object.assign(T,{sc:s,lv,rate:L[1],target:target||0,turns:[],done:s.goals.map(()=>false),touched:[],over:false,run:T.run+1,q:Promise.resolve(),reply:null,heardAt:0,
    msgs:[{role:'system',content:`You are ${s.role}. You are talking to a ${s.me}, who is learning English. This is spoken conversation: stay in character and reply with one or two short sentences, then ask at most one question. Plain words only: no lists, no emoji, no stage directions. Always use correct, natural English yourself, even with simple words. ${L[0]}${lv==='hard'?` Once in the conversation, after their first few answers: ${tw}`:''} Never correct or comment on their English. Do not call them sir or madam. If you do not understand, ask them to say it again. ${s.facts?`Facts you know: ${s.facts} Do not give these facts before you are asked.`:'If you need details such as prices or times, make up simple ones and keep them the same.'}`}]});
  tShow('tRun');$('tTitle').textContent=s.vi;$('tTgt').textContent=target?`Mục tiêu: mở miệng trong ${s1(target)}`:'';$('tChat').innerHTML='';$('tTxt').value='';tGoals();
  const k=T.tok;tSt('wait','Cho phép micro nếu trình duyệt hỏi…');if(SR)await getMic();if(k!==T.tok)return;   // ask now, so the question never counts as reaction time
  if(s.open){T.msgs.push({role:'assistant',content:s.open});const v=tVoice();T.skip=()=>v.stop();tPlayed(v);v.add(s.open);v.close();return}
  tReply([...T.msgs,{role:'user',content:'Start the conversation now: greet me in one short sentence and ask your first question.'}],{})};
function tGoals(){$('tGoals').innerHTML=T.sc.goals.map((g,i)=>`<li><button data-i="${i}" class="${T.done[i]?'done':''}" aria-pressed="${!!T.done[i]}" title="Bấm để đánh dấu hoặc bỏ dấu">${T.done[i]?'✓':'○'} ${esc(g[0])}</button></li>`).join('')}
$('tGoals').onclick=e=>{const l=e.target.closest('button');if(!l||!T.sc)return;const i=+l.dataset.i;T.done[i]=!T.done[i];T.touched[i]=true;tGoals();$('tGoals').querySelectorAll('button')[i].focus()};   // touched: the judge leaves it alone
function tListen(){
  tSt('listen','🎙 …');const from=T.heardAt,g=T.target;$('tBar').hidden=!g;
  tHear(from,{live(x,ms,loud){const w=ms/1000;if(g&&!x&&!loud){$('tBar').firstElementChild.style.width=Math.min(100,w/g*100)+'%';$('tBar').classList.toggle('late',w>g)}
      $('tSt').textContent=x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':w<Math.max(3,g+1)?`🎙 Đáp đi! ${s1(w)}${g?' / '+s1(g):''}`:`🎙 ${s1(w)}… bí thì mở đầu bằng: “Well, let me think…”`},
    done(x,react){if(x)tSend(x,react,!!from);else{T.heardAt=0;tSt('idle','Chưa nghe ra chữ nào. Bấm Nói để thử lại.')}},
    closing(){tSt('wait')},fail(m){tSt('idle',m)}})}
function tSend(text,react,heardVoice){
  const prev=T.msgs[T.msgs.length-1].content,turn={said:text,react,better:''};T.turns.push(turn);
  const m=document.createElement('div');m.className='msg me';m.innerHTML=`<span lang="en">${esc(text)}</span>`+(react!=null?`<small>mở miệng sau ${s1(react)}${T.target?react<=T.target?' ✓ đạt':' · chậm hơn mục tiêu':''}</small>`:heardVoice?'<small>chưa đo được phản xạ</small>':'');
  const fx=document.createElement('div');fx.className='fix';fx.hidden=true;$('tChat').append(m,fx);tScroll();
  T.msgs.push({role:'user',content:text});
  tReply(T.msgs,{turn,prev,fx,undo(){T.turns.pop();T.msgs.pop();m.remove();fx.remove();$('tTxt').value=text}})}
/* Shows that the partner is thinking until it starts to talk. There is no time limit: a slow answer still counts. */
function tThink(k){const t0=now(),d=document.createElement('div');d.className='msg ai think';d.setAttribute('aria-label','Đang nghĩ');d.innerHTML='<i></i><i></i><i></i>';$('tChat').append(d);tScroll();tSt('wait','Đang nghĩ…');
  const t=setInterval(()=>{if(k!==T.tok||T.state!=='wait'){clearInterval(t);return}const s=Math.round((now()-t0)/1000);if(s>=3)$('tSt').textContent=s<20?`Đang nghĩ… ${s}s`:`Đang nghĩ… ${s}s. Lâu hơn bình thường, chờ thêm chút hoặc bấm Kết thúc.`},500)}
/* The partner's reply: streamed and spoken sentence by sentence. After the last goal it is a goodbye instead. */
async function tReply(messages,{turn,prev,fx,undo}){
  const k=T.tok,run=T.run,v=tVoice(),ctl=T.ctl=new AbortController(),late=()=>!!turn&&(T.done.every(Boolean)||T.turns.length>=14);
  const bye=[...messages.slice(0,-1),{role:'user',content:messages[messages.length-1].content+'\n\n(Note for you, not said by them: answer this, then end the conversation politely and say goodbye. Do not ask a question.)'}];   // the system message must stay exactly the same: the server prepares Claude with it
  let over=late(),judged=!turn||over,saved=false;const last=!!turn&&!over&&T.done.filter(x=>!x).length===1;
  tThink(k);T.undo=undo;
  // Corrections and goal checks wait until no reply is streaming, so they never slow the reply down.
  const later=()=>{if(!turn)return;const jd=judged;T.q=T.q.then(async()=>{for(let r;r=T.reply;)await r;if(run!==T.run)return;if(!jd)await tJudge(run);for(let r;r=T.reply;)await r;await tFix(turn,prev,fx,run)}).catch(()=>{})};
  const commit=T.cut=()=>{if(saved)return;saved=true;if(v.text)T.msgs.push({role:'assistant',content:v.text});T.over=over;later()};
  T.skip=()=>{ctl.abort();v.stop();commit()};
  tPlayed(v);
  let free;const mine=T.reply=new Promise(r=>free=r),end=()=>{if(T.reply===mine)T.reply=null;free()};
  try{
    if(last&&T.engine!=='claude'){judged=true;await tJudge(run);if(k!==T.tok)return;over=late()}   // the local model does one thing at a time: check the last goal first
    if(last&&!judged){judged=true;v.hold=true;const c2=new AbortController();ctl.signal.addEventListener('abort',()=>c2.abort());
      const first=tStream(messages,d=>{if(!over)v.add(d)},c2.signal);first.catch(()=>{});await tJudge(run);if(k!==T.tok)return;
      if(late()){over=true;c2.abort();v.reset();v.hold=false;await tStream(bye,v.add,ctl.signal)}else{v.hold=false;v.pump();await first}}
    else await tStream(over?bye:messages,v.add,ctl.signal);
    if(k!==T.tok||saved)return;v.close();commit()}
  catch(e){if(k!==T.tok||saved)return;
    if(v.started){v.close(false);commit();return}   // it broke off mid-answer: go on with what was said
    if(!turn){v.add('Hello! How can I help you today?');v.close();commit();return}
    T.cut=T.skip=T.undo=null;undo();tSt('idle','Máy không trả lời được: '+e.message+'. Bấm Gửi để thử lại.')}
  finally{end()}}
async function tJudge(run){
  const s=T.sc,open=s.goals.map((g,i)=>i).filter(i=>!T.done[i]&&!T.touched[i]);if(!open.length)return;
  const props={};open.forEach(i=>props['g'+i]={type:'boolean'});
  try{const j=JSON.parse(await tAsk([{role:'system',content:`These are all the lines one speaker (a ${s.me}) said, in broken English. For each goal answer true only if one of these lines clearly does it, otherwise false.\n`+open.map(i=>`g${i}: the speaker ${s.goals[i][1]}`).join('\n')},{role:'user',content:T.turns.map(t=>'- '+t.said).join('\n')}],{temperature:0,format:{type:'object',properties:props,required:Object.keys(props)}}));
    if(run!==T.run)return;open.forEach(i=>{if(j['g'+i]===true&&!T.touched[i])T.done[i]=true});tGoals()}catch(e){}}
const TFIX=[["I'd like a table for two please","I'd like a table for two please"],["she don't like coffee","She doesn't like coffee."],["yes tomorrow is fine","yes tomorrow is fine"],["I work here since three year","I have worked here for three years."],["two nights from friday","two nights from friday"]];
async function tFix(turn,prev,el,run){
  try{const cl=T.engine==='claude',F={temperature:0,careful:true,format:{type:'object',properties:{better:{type:'string'},...(cl?{why:{type:'string'},vi:{type:'string'}}:{})},required:['better']}};
    const j=JSON.parse(await tAsk([{role:'system',content:'You fix sentences spoken by a learner of English. They come from speech recognition, so ignore punctuation and capital letters. Short answers and fragments are normal in conversation. If the grammar and word choice are acceptable, return the same sentence. If there is a real mistake, return it corrected with the fewest changes and the same meaning. Never answer the sentence.'+(cl?' Also give why: one short sentence in Vietnamese naming the mistake, or an empty string; and vi: a natural Vietnamese translation of the corrected sentence.':'')},
      ...TFIX.flatMap(([a,b])=>[{role:'user',content:a},{role:'assistant',content:JSON.stringify({better:b})}]),{role:'user',content:turn.said}],F));
    const b=String(j.better||'').trim(),r=b?compare(b,turn.said):null;if(!r||(r.score===100&&!r.extra))return;
    turn.better=b;turn.why=cl?String(j.why||''):'';turn.vi=cl?String(j.vi||''):'';   // the small local model explains grammar wrongly too often
    turn.html=r.rw.map((w,i)=>r.st[i]==='ok'?esc(w):`<b>${esc(w)}</b>`).join(' ');
    if(X.keep)X.keep(turn,T.sc);
    if(run!==T.run)return;
    el.innerHTML=`→ <span lang="en">${turn.html}</span> ${say(b,'Nghe câu sửa')}${turn.why?`<br>${esc(turn.why)}`:''}`;el.hidden=false;tScroll()}catch(e){}}
$('tMic').onclick=()=>{if(T.state==='listen'){if(T.hear)T.hear.finish()}else if(T.state==='speak'){if(T.skip)T.skip()}else if((T.state==='idle'||T.state==='hint')&&!T.over){if(T.state==='hint')tStop();T.heardAt=0;tHush();tListen()}};
$('tForm').onsubmit=e=>{e.preventDefault();const x=$('tTxt').value.trim();if(!x||!T.sc||T.state==='wait'||T.over)return;if(T.cut){T.skip();if(T.over)return}tStop();$('tTxt').value='';tSend(x,null)};
$('tTxt').onfocus=()=>{if(T.state==='listen'){tStop();tSt('idle','Gõ câu trả lời, hoặc bấm Nói.')}};
$('tHint').onclick=async()=>{if(!T.sc||T.over||!/^(idle|listen)$/.test(T.state))return;const s=T.sc,g=s.goals.find((x,i)=>!T.done[i]),line=T.msgs[T.msgs.length-1].content;tStop();const k=T.tok;tSt('hint','Đang nghĩ gợi ý…');
  try{const a=JSON.parse(await tAsk([{role:'system',content:`Write one short, simple English sentence that a ${s.me} could say as a direct reply.${g?` If it fits, make it do this: the ${s.me} ${g[1]}.`:''}`},{role:'user',content:`${s.mine?'The other person':s.role.split(',')[0]} says: ${line}`}],{format:{type:'object',properties:{reply:{type:'string'}},required:['reply']}})).reply;
    if(k!==T.tok)return;tSt('idle','💡 '+a+'  (bấm Nói để tự nói lại)')}catch(e){if(k===T.tok)tSt('idle','Không lấy được gợi ý.')}};
$('talk').addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(b){if(T.state==='idle'||T.state==='')tSpeak(b.dataset.say,T.sc?T.rate:0.9);else toast('Nghe lại sau khi nói xong lượt này.');return}const x=e.target.closest('.msg.blur');if(x)x.classList.remove('blur')});
$('tChat').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('.blur .tx'))e.target.closest('.msg').classList.remove('blur')});
$('tEnd').onclick=()=>{if(T.cut)T.state==='speak'?T.skip():T.cut();tStop();if(T.turns.length)tFinish();else tPick()};
async function tFinish(){
  if(!T.sc)return;tStop();T.over=true;const k=T.tok,s=T.sc;tShow('tRun');tSt('','Đang tổng kết…');
  await Promise.race([T.q,new Promise(r=>setTimeout(r,45000))]);if(k!==T.tok)return;
  const rs=T.turns.map(t=>t.react).filter(x=>x!=null),avg=rs.length?rs.reduce((a,b)=>a+b,0)/rs.length:null,bad=T.turns.filter(t=>t.better),h=tHist(s.id),old=tLast(s.id),done=T.done.filter(Boolean).length,hit=T.target?rs.filter(x=>x<=T.target).length:0;
  const all=LS.get('studio:talkhist',{});all[s.id]=[...h,{at:Date.now(),lv:T.lv,react:avg,turns:T.turns.length,done,bad:bad.length,...(T.target?{target:T.target}:{})}].slice(-30);LS.set('studio:talkhist',all);
  const next=tGoal(s.id),D=$('tDone');
  D.innerHTML=`<h2>${esc(s.vi)}: ${done}/${s.goals.length} mục tiêu</h2><div class="tsum"><div><b>${avg!=null?s1(avg):'–'}</b>trung bình trước khi mở miệng${avg!=null&&old?` (lần trước ${s1(old.react)})`:''}</div>${T.target&&rs.length?`<div><b>${hit}/${rs.length}</b>lượt kịp ${s1(T.target)}</div>`:''}<div><b>${T.turns.length}</b>lượt nói</div><div><b>${bad.length}</b>câu nên sửa</div></div>`+
   (X.chart?X.chart(tHist(s.id),'Phản xạ ở tình huống này'):'')+
   (bad.length?`<p style="margin:14px 0 0"><b>Nghe rồi nói lại từng câu cho trơn miệng:</b></p><ol class="tfix">${bad.map(t=>`<li><span lang="en">${t.html}</span> ${say(t.better)}<br><span class="hint">Bạn nói: ${esc(t.said)}${t.why?` · ${esc(t.why)}`:''}</span></li>`).join('')}</ol>`:'')+
   `<p class="hint">${T.engine==='claude'?'Câu sửa do Claude viết.':'Câu sửa do model nhỏ chạy trên máy bạn viết, đôi khi bỏ sót lỗi hoặc sửa sai.'} Máy cũng có thể nghe nhầm lời bạn.</p><div class="row">${next?`<button class="btn hot" data-a="fast">Nói lại nhanh hơn (trong ${s1(next)})</button>`:''}<button class="btn${next?'':' hot'}" data-a="again">Nói lại tình huống này</button>${bad.length&&X.drill?'<button class="btn" data-a="drill">Luyện câu sai</button>':''}<button class="btn" data-a="other">Tình huống khác</button></div>`;
  T.sc=null;tShow('tDone');
  D.onclick=e=>{const a=(e.target.closest('[data-a]')||{dataset:{}}).dataset.a;if(a==='fast')tStart(s.id,next);else if(a==='again')tStart(s.id);else if(a==='other')tPick();else if(a==='drill')X.drill(bad.map(t=>t.better))};
  if(X.onDone)X.onDone()}
window.addEventListener('pagehide',()=>{if(isTalk())tStop()});
setTalkHandler(setTalk);
$('mT').onclick=()=>{if(isTalk()){if(!T.sc)tCheck()}else setTalk(true)};
document.addEventListener('keydown',e=>{
  if(!isTalk()||e.metaKey||e.ctrlKey||e.altKey||e.key!==' ')return;
  if(/^(TEXTAREA|SELECT|BUTTON|INPUT|SUMMARY)$/.test(e.target.tagName))return;
  if(e.repeat){e.preventDefault();return}
  if(!$('tRun').hidden){e.preventDefault();$('tMic').click()}else if(X.space&&X.space())e.preventDefault()});
}
