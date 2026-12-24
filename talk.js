/* Tab Hội thoại: goal-oriented talk with Claude or a local model (serve.py /api/talk). Classic script, loaded after the
   main one; everything shared comes from window.Studio (index.html). Saved corrections, progress and the learner's own
   scenarios are in talk-review.js, the microphone check in talk-check.js, the reflex drill in
   talk-drill.js, listening again in talk-replay.js: they plug into window.Talk. What only computes is in
   talk-logic.js. */
{
const {$,esc,LS,toast,compare,getMic,rec,SR,enVoice,isTalk,enterTalk,leaveTalk,setTalkHandler}=window.Studio;
const {sameSound,tStrip,tHold,tSentence,endWait,LONG,Sound,fluencySum,readHist,readOpen}=window.TalkLogic;
const now=()=>performance.now(),X=window.Talk={};   // X: shared with talk-review.js, whose parts are all optional
const tAll=()=>[...(X.mine?X.mine():[]),...(window.TALK_SCENARIOS||[])];
const TLV={easy:['Use very simple words (A2 level) and short sentences of at most 10 words.',0.8],mid:['Use everyday English (B1 level).',0.95],hard:['Speak like a native speaker, with natural idioms.',1.05]};
const CATS=[['daily','Đời thường'],['travel','Du lịch'],['work','Công việc'],['interview','Phỏng vấn'],['social','Giao tiếp'],['mine','Của tôi']];
/* tok changes whenever whatever is running must stop; run changes only with a new conversation. */
const T=X.T={sc:null,msgs:[],turns:[],done:[],touched:[],tok:0,run:0,state:'',over:false,tick:0,q:Promise.resolve(),reply:null,noise:0.004};

/* ---------- server ---------- */
const tPost=(messages,extra,signal)=>fetch('/api/talk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,...extra}),signal});
async function tBad(r){throw new Error((await r.json().catch(()=>({}))).error||'server '+r.status)}
const tAsk=X.ask=async(messages,extra,signal)=>{const r=await tPost(messages,extra,signal);if(!r.ok)await tBad(r);const j=await r.json();if(j.error)throw new Error(j.error);T.engine=j.engine;return j.text};
/* Who answers now. After one failure Claude may be back, which T.engine only learns from the next answer: ask before saying that something needs Claude. */
X.engine=async()=>{try{const j=await(await fetch('/api/talk')).json();if(j.engine)T.engine=j.engine}catch(e){}return T.engine};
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
  if(j&&j.model){T.engine=j.engine;w.hidden=true;tOff(false);
    $('tEng').innerHTML=j.engine==='claude'?'Đang nói chuyện với <b>Claude</b> (qua Claude Code trên máy bạn, tính vào hạn mức của tài khoản đó).'
      :`Đang dùng model ${esc(j.model)} trên máy.`+(j.claude==='login'?' <b>Claude Code đã hết hạn đăng nhập</b>: chạy <code>claude auth login</code> trong Terminal rồi bấm lại tab này để nói chuyện với Claude.':j.claude==='missing'?' Cài Claude Code để nói chuyện với Claude.':'');
    if(j.engine==='ollama')tAsk([{role:'user',content:'Say OK.'}]).catch(()=>{});return}   // loads the model before the first real turn
  w.textContent=!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?'Tab này chỉ chạy trên máy bạn: chạy python3 serve.py trong thư mục shadow-studio rồi mở http://localhost:8940.'
    :!j?'Server đang chạy là bản cũ hoặc đã tắt. Chạy lại python3 serve.py, sau đó tải lại trang.'
    :j.error==='no-ollama'?'Chưa cài Ollama. Cài từ ollama.com, chạy “ollama pull gemma3:4b” rồi tải lại trang.'
    :j.error==='no-model'?'Ollama chưa có model. Chạy “ollama pull gemma3:4b” rồi tải lại trang.':'Không mở được Ollama. Chạy “ollama serve” rồi tải lại trang.';
  w.textContent+=' Bật câu, Đổi câu và số, Bạn hỏi và Kể 3 lần không cần máy trò chuyện nên vẫn luyện được.';tOff(true)}
/* Without a model the list of today offers only what works. */
function tOff(x){const small=T.engine==='ollama';if(!!T.off===x&&!!T.small===small)return;T.off=x;T.small=small;if(X.onPick&&!$('tPick').hidden)X.onPick()}

/* ---------- screens ---------- */
const PANES=X.panes=['tPick','tPrep','tRun','tDone','tBook','tMine','tMicro','tFast','tReplay','tBurst','tRetell','tStat','tPattern','tAsk','tRound'];
const tShow=X.show=id=>{for(const p of PANES)if($(p))$(p).hidden=p!==id;const f=$(id).querySelector('h2,[data-focus]');if(f){f.tabIndex=-1;f.focus({preventScroll:true})}
  if($('talk').getBoundingClientRect().top<0)$('talk').scrollIntoView({block:'start'})};
/* Leaving in the middle: a sentence that has no answer yet goes back into the box, with its reaction time (T.retry). */
function tPause(){if(!T.sc)return;const p=T.hear&&T.hear.peek();if(T.cut){if(T.state==='speak')T.skip();else if(T.undo)T.undo()}else if(p&&!T.over)tKeep(p);tSave()}
const tKeep=({said,react,spoken,fl,clip})=>{T.retry={said,react,spoken,fl,clip};$('tTxt').value=said};
/* The microphone is let go a minute after leaving, unless something else has used it since. */
function tFreeMic(){const left=Date.now();clearTimeout(T.free);const f=()=>{if(isTalk()||rec.on)return;if(rec.asking){T.free=setTimeout(f,60000);return}if(!rec.stream||rec.usedAt>left)return;micOff()};T.free=setTimeout(f,60000)}
const micOff=()=>{rec.stream.getTracks().forEach(x=>x.stop());rec.stream=null};
/* Also inside the tab: when nothing has listened for five minutes (not sooner: Safari may ask for permission again, and the first tenths of a second can be lost; a result left open, the first screen) the browser's microphone sign goes off. The next turn opens it again. */
setInterval(()=>{const n=Date.now();if(T.hear||/^(listen|speak|wait|prep)$/.test(T.state))T.micAt=n;else if(isTalk()&&rec.stream&&!rec.on&&!rec.asking&&n-Math.max(T.micAt||0,rec.usedAt)>300000)micOff()},5000);
function setTalk(on){
  if(on===isTalk())return;
  if(!on){tPause();tStop();leaveTalk();tFreeMic();return}   // an unfinished conversation is kept, so coming back continues it
  clearTimeout(T.free);enterTalk();tCheck();
  if(!T.sc||!T.turns.length&&!T.retry)tPick();else if(T.over)tFinish();else{tShow('tRun');tSt('idle','Đang tạm dừng. Bấm Nói để tiếp tục, hoặc 🔊 để nghe lại câu cuối.')}}
const tHist=X.hist=id=>readHist(LS.get('studio:talkhist',{}))[id]||[];
const tLast=id=>tHist(id).findLast(x=>x.react!=null),s1=X.s1=x=>x.toFixed(1).replace('.',',')+'s';
const tGoal=id=>{const l=tLast(id);return l&&l.react>=0.9?Math.max(0.8,Math.floor(l.react*9)/10):null};   // time target: 10% under the last average
let cat=LS.get('studio:talkcat','');X.cat=()=>cat;X.catName=c=>(CATS.find(x=>x[0]===c)||[])[1];
X.level=()=>{const k=$('tLv').value,l=TLV[k]||TLV.easy;return{key:k,text:l[0],rate:l[1]}};X.mic=async()=>!!SR&&getMic();X.spaces=[];X.tools=[];   // spaces: what the Space key does outside a conversation; tools: exercises offered on the first screen, {id, label, title, open(), count?(): number due, hidden?()}
const tPick=X.pick=()=>{tStop();T.sc=null;tShow('tPick');const lv=LS.get('studio:talklv','easy');$('tLv').value=TLV[lv]?lv:'easy';$('tHide').checked=LS.get('studio:talkhide',false);
  const all=tAll(),cats=CATS.filter(c=>all.some(s=>s.cat===c[0])),chips=all.length>8&&cats.length>1;if(!chips||!cats.some(c=>c[0]===cat))cat='';
  $('tCats').hidden=!chips;$('tCats').innerHTML=[['','Tất cả'],...cats].map(c=>`<button class="btn${c[0]===cat?' on':''}" data-cat="${c[0]}" aria-pressed="${c[0]===cat}">${c[1]}</button>`).join('');
  $('tScs').innerHTML=all.filter(s=>!cat||s.cat===cat).map(s=>{const n=tHist(s.id).length,l=tLast(s.id);return`<button class="card" data-id="${esc(s.id)}"><b>${esc(s.vi)}</b><span>${esc(s.sub||'')}${n?` · đã tập ${n} lần${l?`, mở miệng sau ${s1(l.react)}`:''}`:''}</span></button>`}).join('');
  const o=tOpen();$('tOpen').innerHTML=o?`<div class="row"><button class="btn hot" data-o="go">Tiếp tục cuộc trước: ${esc(o.sc.vi)}</button><button class="btn" data-o="no">Bỏ cuộc đó</button></div>`:'';
  if(X.onPick)X.onPick()};
$('tCats').onclick=e=>{const b=e.target.closest('[data-cat]');if(b){cat=b.dataset.cat;LS.set('studio:talkcat',cat);tPick();const c=$('tCats').querySelector('.on');if(c&&e.detail===0)c.focus()}};
$('tLv').onchange=()=>LS.set('studio:talklv',$('tLv').value);$('tHide').onchange=()=>LS.set('studio:talkhide',$('tHide').checked);
$('tScs').onclick=e=>{const c=e.target.closest('.card');if(c)tPrep(c.dataset.id)};
const say=X.say=(t,l='Nghe')=>`<button class="btn say" data-say="${esc(t)}" aria-label="${l}">🔊</button>`;
/* One spoken attempt at a warm-up phrase. */
function tTry(b,phrase){
  if(T.state==='wait')return;const mine=b.classList.contains('rec');if(mine){if(T.hear)T.hear.finish();return}
  tUnlock();tStop();$('tPrep').querySelectorAll('[data-try].rec').forEach(x=>{x.classList.remove('rec');x.textContent='🎙';x.closest('li').querySelector('.ptry').textContent=''});
  const out=b.closest('li').querySelector('.ptry'),end=h=>{T.state='';b.classList.remove('rec');b.textContent='🎙';out.innerHTML=h};
  T.state='listen';b.classList.add('rec');b.textContent='■';out.textContent='Nói đi…';
  tHear(0,{live(x,ms,loud){out.textContent=x||(loud?'Đang nghe…':'Nói đi…');if(!x&&!loud&&ms>10000&&T.hear)T.hear.finish()},closing(){T.state='wait'},
    done(x){if(!x)return end('Chưa nghe ra chữ nào.');const r=compare(phrase,x);end(`<b class="${r.score>=90?'ok':''}">${r.score}</b> <span lang="en">${r.html}</span>`)},fail:m=>end(esc(m))})}
X.spaces.push(()=>{const b=$('tPrep').hidden?null:$('tPrep').querySelector('[data-try].rec');if(b)b.click();return!!b});
const tPrep=X.prep=id=>{
  tStop();const s=tAll().find(x=>x.id===id);if(!s)return tPick();X.prepId=id;const g=tGoal(id),ph=(s.phrases||[]).filter(p=>p&&p[0]);
  $('tPrep').innerHTML=`<h2>${esc(s.vi)}</h2><p class="hint">${esc(s.sub||'')}</p><p class="tcap">Bạn cần làm được</p><ol class="tgl">${s.goals.map(x=>`<li>${esc(x[0])}</li>`).join('')}</ol>`+
    (ph.length?`<p class="tcap">Câu hữu ích: nghe rồi nói theo vài lần</p><ul class="tph">${ph.map((p,i)=>`<li>${say(p[0])}${SR?`<button class="btn say" data-try="${i}" aria-label="Nói thử câu này">🎙</button>`:''}<span><b lang="en">${esc(p[0])}</b><br><span class="hint">${esc(p[1]||'')}</span><span class="ptry" role="status"></span></span></li>`).join('')}</ul>`:'')+
    (X.chart?X.chart(tHist(id),'Thời gian mở miệng ở tình huống này'):'')+
    `<div class="row"><button class="btn hot" data-go="0">Bắt đầu <kbd>Space</kbd></button>${g?`<button class="btn" data-go="${g}">Nói nhanh hơn: mở miệng trong ${s1(g)}</button>`:''}<button class="btn" data-back>Quay lại</button>${X.prepTools?X.prepTools(s):''}</div>`;
  tShow('tPrep');if(s.mine&&X.ready)X.ready(id);
  $('tPrep').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.try)tTry(b,ph[b.dataset.try][0]);else if(b.dataset.go)tStart(id,+b.dataset.go);else if('back'in b.dataset)tPick();else if(X.onPrep)X.onPrep(b,s)}};

/* ---------- state, stop, speech out ---------- */
const MIC={listen:['■ Nói xong <kbd>Space</kbd>','rec'],speak:['Ngắt lời <kbd>Space</kbd>',''],wait:['● Nói <kbd>Space</kbd>','pri']};
const tNoThink=()=>$('tChat').querySelectorAll('.think').forEach(x=>x.remove());
function tSt(state,text){
  T.state=state;const [h,c]=MIC[state]||MIC.wait,b=$('tMic');if(b.dataset.s!==state){b.dataset.s=state;b.innerHTML=h;b.className='btn '+c;b.disabled=state==='wait'||state===''}
  if(state!=='listen')$('tBar').hidden=true;if(state!=='wait')tNoThink();
  if(text!=null)$('tSt').textContent=text}
const tStop=X.stop=()=>{T.tok++;T.state='';T.cut=T.undo=null;if(T.ctl){T.ctl.abort();T.ctl=null}if(T.hear)T.hear.stop();tHush()};
X.hush=()=>tHush();
function tHush(){try{speechSynthesis.cancel()}catch(e){}if(T.hush)T.hush()}
try{speechSynthesis.getVoices()}catch(e){}   // Safari and Chrome load the voices late: ask early
/* Safari only lets a page talk and hear after a click: use the click on Bắt đầu for both. */
const tUnlock=X.unlock=()=>{if(!T.voiced||T.mute)try{const u=new SpeechSynthesisUtterance('.');u.volume=0;speechSynthesis.speak(u)}catch(e){}   // once a voice was heard this is not needed, and in Safari it delays the next sentence by 0.6 s
  try{const ac=rec.ac||(rec.ac=new AudioContext());if(ac.state!=='running')ac.resume().catch(()=>{})}catch(e){}};
/* Says one text. Resolves with the time the voice really ended, or 0 when that is unknown (interrupted, no sound). */
const tSpeak=X.speak=(text,rate)=>new Promise(res=>{
  const S=window.speechSynthesis;if(!S)return res(0);
  let over=false,began=0,idle=0;const t0=now();if(T.hush)T.hush();
  const end=at=>{if(over)return;over=true;T.ended=at;clearInterval(poll);if(T.hush===hush)T.hush=null;res(at)},hush=T.hush=()=>end(0);
  const max=5000+text.split(' ').length*800/(rate||1);
  // Safari sometimes never reports the end, and says nothing at all when it blocks speech: watch it ourselves
  const poll=setInterval(()=>{const n=now();if(S.speaking){began=began||n;idle=0}else if(began&&!S.pending){if(!idle)idle=n;else if(n-idle>400)return end(idle)}
    if(!began&&n-t0>(T.mute?800:4000)){try{S.cancel()}catch(e){}end(0);if(!T.mute)toast('Trình duyệt không phát được tiếng. Kiểm tra âm lượng, hoặc bấm 🔊.');T.mute=true}
    else if(n-t0>max){try{S.cancel()}catch(e){}end(0)}},100);
  const go=()=>{if(over)return;try{const u=T.utt=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=rate||0.95;const v=enVoice();if(v)u.voice=v;   // T.utt: an utterance nobody holds can lose its end event
    u.onstart=()=>{began=began||now()};u.onend=()=>{if(began){T.mute=false;T.voiced=true}end(began?now():0)};u.onerror=()=>end(0);if(S.paused)S.resume();S.speak(u)}catch(e){end(0)}};
  if(S.speaking||S.pending){S.cancel();setTimeout(go,80)}else go()});   // Safari drops a speak() that directly follows cancel()

/* ---------- speech in ---------- */
/* Reads the microphone level; read() is the loudness of the last 43 ms. */
const tMeter=X.meter=()=>{try{const ac=rec.ac||(rec.ac=new AudioContext());if(ac.state!=='running')ac.resume().catch(()=>{});const an=ac.createAnalyser(),src=ac.createMediaStreamSource(rec.stream),buf=new Float32Array(2048);an.fftSize=2048;src.connect(an);
  return{ac,read(){an.getFloatTimeDomainData(buf);let q=0;for(const v of buf)q+=v*v;return Math.sqrt(q/buf.length)},close(){try{src.disconnect()}catch(e){}}}}catch(e){return null}};
/* Levels from the microphone check, as long as the same microphone is used. */
const tCal=()=>{const c=LS.get('studio:talkmic',null),t=rec.stream&&rec.stream.getAudioTracks()[0];return c&&c.cal&&t&&t.label===c.label&&[c.cal.thr,c.cal.ratio,c.cal.lead].every(Number.isFinite)?c.cal:null};
/* Listens for one turn, until a silence once words were heard (endWait decides how long) or T.hear.finish().
   live(words, ms, loud, left): left runs from 1 to 0 while the turn is about to end. done(words, reaction, fluency, raw). */
const TAIL=170;   // ms. Every voice of the Mac ends with about 0.2 s of silence, and the browser reports the end after it (measured with 6 voices, 2 speeds): the learner heard the end earlier. Not for a time at which something appeared on the screen: T.ended is the end of the last voice
const tHear=X.hear=async(from,{live,done,fail,closing,voice,hold,slow})=>{   // slow: always the long silence, for several sentences in one turn. voice: keep the recording of this turn (talk-replay.js). hold: silence does not end it, only finish() (or 4 minutes)
  if(from&&from===T.ended){const v=enVoice();if(!v||v.localService!==false)from-=TAIL}
  const k=T.tok;if(!SR)return fail('Trình duyệt này không nhận dạng giọng nói. Gõ câu trả lời, hoặc mở bằng Safari/Chrome.');
  const ok=await getMic();if(k!==T.tok)return;
  if(!ok)return fail('Không dùng được micro. Cho phép micro cho trang này (Safari: menu Safari → Cài đặt cho localhost → Micro), hoặc gõ câu trả lời.');
  const t0=now(),meter=tMeter(),cal=tCal(),S=Sound(t0,{cal,lead:cal?cal.lead:250,noise:T.noise}),raw=[];let base='',cur='',sr=null,ended=false,firstAt=0,textAt=0,opened=t0,quick=0,wait=LONG,tape=voice&&X.record?X.record():null;
  const text=()=>(base+' '+cur).trim(),count=()=>text().split(/\s+/).filter(Boolean).length;
  const shut=()=>{clearInterval(tick);ended=true;if(meter)meter.close()};
  const kill=()=>{shut();if(tape)tape.stop();if(sr){sr.dead=true;try{sr.abort()}catch(e){}sr=null}if(T.hear===me)T.hear=null};
  const giveUp=m=>{kill();fail(m)};
  const heard=till=>({said:text(),react:S.onset&&from?Math.max(0,S.onset-from)/1000:null,spoken:!!from,fl:text()?S.fluency(count(),till):null,clip:tape&&text()?tape.keep((S.real()[0]||{}).at,firstAt,Math.max(S.loudAt,textAt)):null});
  const me=T.hear={stop:kill,peek:()=>text()?heard(textAt):null,finish(){
    if(ended||now()-t0<350)return;shut();closing();T.noise=S.noise;const spokenTill=textAt;let sent=false;   // 350 ms: the second half of a double click
    const send=()=>{if(sent||k!==T.tok)return;sent=true;const h=heard(spokenTill);kill();done(h.said,h.react,h.fl,{t0,firstAt,textAt:spokenTill,onset:S.onset,raw,clip:h.clip})};
    if(sr){sr.onend=send;setTimeout(send,1200);try{sr.stop()}catch(e){send()}}else send()}};
  const words=()=>{if(!text())return;textAt=now();wait=slow?LONG:endWait(text());if(!firstAt){firstAt=textAt;S.words(textAt,count())}};
  const open=()=>{const r=sr=new SR();opened=now();r.lang='en-US';r.continuous=true;r.interimResults=true;
    r.onresult=e=>{if(r.dead)return;let x='';for(let i=0;i<e.results.length;i++)x+=e.results[i][0].transcript+' ';if(x.trim()!==cur.trim()){cur=x;if(!ended)words()}};
    r.onerror=e=>{if(r.dead||ended)return;const x=e.error;
      if(x==='no-speech'||x==='aborted')return;
      giveUp(navigator.brave?'Brave không nhận dạng giọng nói. Mở bằng Safari/Chrome, hoặc gõ câu trả lời.'
        :x==='not-allowed'||x==='service-not-allowed'?'Trình duyệt chưa cho nhận dạng giọng nói. Trên Mac, bật Cài đặt hệ thống → Bàn phím → Đọc chính tả (Dictation), rồi tải lại trang. Hoặc gõ câu trả lời.'
        :x==='network'?'Nhận dạng giọng nói cần mạng. Gõ câu trả lời.':x==='audio-capture'?'Không lấy được tiếng từ micro. Kiểm tra micro, hoặc gõ câu trả lời.':'Không nhận dạng được giọng nói ('+x+'). Gõ câu trả lời.')};
    r.onend=()=>{if(r.dead||ended||k!==T.tok)return;base=text();cur='';   // the browser closes it after a pause: keep listening
      quick=now()-opened<500?quick+1:0;if(quick>=6)return giveUp('Nhận dạng giọng nói cứ tự tắt. Tải lại trang, hoặc gõ câu trả lời.');
      setTimeout(()=>{if(!ended&&k===T.tok)tryOpen()},120+quick*150)};
    r.start()};
  /* start() throws while the browser is still closing the last recogniser: try again for about 2 s. */
  const tryOpen=(left=10)=>{try{open();return}catch(e){if(sr)sr.dead=true;sr=null}
    if(left)setTimeout(()=>{if(!ended&&k===T.tok)tryOpen(left-1)},200);else giveUp('Không bật được nhận dạng giọng nói. Gõ câu trả lời.')};
  const tick=setInterval(()=>{const n=now(),x=text();
    if(meter){const q=meter.read();S.level(n,q);raw.push([n,q])}
    const s=S.list[S.list.length-1],late=Math.max(textAt,opened);
    if(sr&&S.loudAt>late&&n-s.at>6000&&n-late>6000){const r=sr;r.dead=true;base=x;cur='';try{r.abort()}catch(e){}opened=n;setTimeout(()=>{if(!ended&&k===T.tok)tryOpen()},150)}   // it hears sound but stopped giving words
    const quiet=n-Math.max(textAt,S.loudAt),w=S.loudAt>textAt+400?LONG:wait;   // sound after the last words: more words may still come
    live(x,n-(from||t0),S.loudAt>0&&n-S.loudAt<600,x&&quiet>500&&!hold?Math.max(0,(w-quiet)/(w-500)):1);
    if(hold?n-t0>240000:(x&&(quiet>w||n-textAt>6000))||n-t0>90000)me.finish()},50);
  tryOpen()};
/* The thin bar that runs out before the turn ends by itself. */
const tEnding=X.ending=(bar,left)=>{const on=left<1;bar.classList.toggle('end',on);if(on){bar.hidden=false;bar.firstElementChild.style.width=left*100+'%'}return on};

/* ---------- one line of the partner ---------- */
const tClean=x=>tStrip(x)||'Sorry, could you say that again?';
function tBubble(){const hide=$('tHide').checked,m=document.createElement('div');m.className='msg ai'+(hide?' blur':'');m.innerHTML='<span class="tx" lang="en"></span>'+say('','Nghe lại');if(hide)Object.assign(m.firstChild,{tabIndex:0,title:'Bấm để hiện chữ'});$('tChat').append(m);return m}
const tFill=(m,t)=>{m.firstChild.textContent=t;m.lastChild.dataset.say=t};
function tVoice(){
  const k=T.tok,q=[];let raw='',shut=false,cut=false,at=0,said=0,wake=()=>{},m=null;   // at: end of the last queued sentence, said: of the last one spoken
  const draw=t=>{if(!t){if(m)m.remove();m=null;return}if(!m){tNoThink();m=tBubble()}
    tFill(m,t);tScroll()};
  const v={hold:false,text:'',get started(){return at>0},
    add(d){raw+=d;v.pump()},
    pump(){if(v.hold||cut||k!==T.tok)return;v.text=shut?tClean(raw):tStrip(tHold(raw));draw(v.text);
      for(let n;(n=tSentence(v.text,at))>0;at=n)q.push([v.text.slice(at,n).trim(),n]);
      if(shut&&at<v.text.length){q.push([v.text.slice(at),v.text.length]);at=v.text.length}wake()},
    reset(){raw='';at=0},
    close(whole=true){if(!whole)raw=v.text.slice(0,at);shut=true;v.pump()},
    stop(){cut=true;v.text=v.text.slice(0,said).trim();if(v.msg)v.msg.content=v.text;draw(v.text);tHush();wake()},   // interrupted: the partner said only this much, the current sentence included
    drop(){cut=true;draw('')},
    async play(){let began=false;for(;;){if(k!==T.tok)return false;if(cut){T.heardAt=0;return true}
      if(q.length){if(!began){began=true;tSt('speak','🔊 Đang nói… nghĩ câu đáp ngay khi đang nghe.')}const [x,n]=q.shift();said=n;const e=await tSpeak(x,T.rate);if(k===T.tok)T.heardAt=e}
      else if(shut)return true;else await new Promise(r=>wake=r)}}};
  return v}
async function tPlayed(v){if(await v.play()){T.cut&&T.cut();T.cut=T.undo=T.skip=null;T.over?tFinish():tTyping()?tSt('idle','Gõ xong bấm Gửi, hoặc bấm Nói.'):tListen()}}
const tTyping=()=>document.activeElement===$('tTxt')&&!!$('tTxt').value.trim();
const tScroll=()=>{const c=$('tChat');c.scrollTop=c.scrollHeight};

/* ---------- conversation ---------- */
const tStart=X.start=async(id,target)=>{
  tStop();tUnlock();const s=tAll().find(x=>x.id===id),lv=$('tLv').value,L=TLV[lv]||TLV.easy;if(!s)return tPick();
  const tw=s.twists&&s.twists.length?s.twists[Math.floor(Math.random()*s.twists.length)]:'bring up an unexpected complication.';
  Object.assign(T,{sc:s,lv,rate:L[1],target:target||0,turns:[],done:s.goals.map(()=>false),touched:[],over:false,ending:false,run:T.run+1,q:Promise.resolve(),reply:null,heardAt:0,retry:null,
    msgs:[{role:'system',content:`You are ${s.role}. You are talking to a ${s.me}, who is learning English. This is spoken conversation: stay in character and reply with one or two short sentences, then ask at most one question. Plain words only: no lists, no emoji, no stage directions. Use contractions, as people do when they speak (I'm, that's, we'll). Always use correct, natural English yourself, even with simple words. ${L[0]}${lv==='hard'?` Once in the conversation, right after their second answer, or their third if it does not fit yet: ${tw} Ask nothing else in that reply. Keep every reply under 30 words, the goodbye too.`:lv==='mid'?' Keep every reply under 30 words, the goodbye too.':''} By the end of the conversation they should have done these things themselves: ${s.goals.map(g=>g[1]).join('; ')}. Never do one of these for them or offer it first: leave room for it, and when it fits, say or ask something that leads them to it. Never tell them about this list. Never correct or comment on their English. Do not call them sir or madam. If you do not understand, ask them to say it again. Never repeat a question you already asked: if they did not answer it, react to what they said and move on. ${s.facts?`Facts you know: ${s.facts} Do not give these facts before you are asked.`:'If you need details such as prices or times, make up simple ones and keep them the same.'}`}]});
  tRunView();
  const k=T.tok;tSt('wait','Cho phép micro nếu trình duyệt hỏi…');if(SR)await getMic();if(k!==T.tok)return;   // ask now, so the question never counts as reaction time
  if(s.open){const v=tVoice();T.msgs.push(v.msg={role:'assistant',content:s.open});T.skip=()=>v.stop();tPlayed(v);v.add(s.open);v.close();return}
  tReply([...T.msgs,{role:'user',content:'Start the conversation now: greet me in one short sentence and ask your first question.'}],{})};
function tRunView(){tShow('tRun');$('tTitle').textContent=T.sc.vi;$('tTgt').textContent=T.target?`Mục tiêu: mở miệng trong ${s1(T.target)}`:'';$('tChat').innerHTML='';$('tTxt').value='';tGoals()}
function tGoals(){$('tGoals').innerHTML=T.sc.goals.map((g,i)=>`<li><button data-i="${i}" class="${T.done[i]?'done':''}" aria-pressed="${!!T.done[i]}" title="Bấm để đánh dấu hoặc bỏ dấu">${T.done[i]?'✓':'○'} ${esc(g[0])}</button></li>`).join('')+(T.done.every(Boolean)&&!T.over&&!T.ending?'<li><button class="fin" data-fin>Đã đủ mục tiêu: Kết thúc</button></li>':'')}
$('tGoals').onclick=e=>{const l=e.target.closest('button');if(!l||!T.sc)return;if('fin'in l.dataset){$('tEnd').click();return}const i=+l.dataset.i;T.done[i]=!T.done[i];T.touched[i]=true;tGoals();tSave();if(e.detail===0)$('tGoals').querySelectorAll('button')[i].focus()};   // touched: the judge leaves it alone
function tListen(){
  tSt('listen','🎙 …');const from=T.heardAt,g=T.target;$('tBar').hidden=!g;
  tHear(from,{voice:true,live(x,ms,loud,left){const w=ms/1000;if(!tEnding($('tBar'),left)&&(x||loud))$('tBar').hidden=!g;if(g&&!x&&!loud){$('tBar').firstElementChild.style.width=Math.min(100,w/g*100)+'%';$('tBar').classList.toggle('late',w>g)}
      $('tSt').textContent=x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':w<Math.max(3,g+1)?`🎙 Đáp đi! ${s1(w)}${g?' / '+s1(g):''}`:`🎙 ${s1(w)}… bí thì mở đầu bằng: “Well, let me think…”`},
    done(x,react,fl,h){if(x)tSend(x,react,!!from,fl,h.clip);else{T.heardAt=0;tSt('idle','Chưa nghe ra chữ nào. Bấm Nói để thử lại.')}},
    closing(){tSt('wait')},fail(m){tSt('idle',m)}})}
function tMe(turn){
  const {said,react}=turn,m=document.createElement('div'),fx=document.createElement('div');m.className='msg me';m.innerHTML=`<span lang="en">${esc(said)}</span>`+(react!=null?`<small>mở miệng sau ${s1(react)}${T.target?react<=T.target?' ✓ đạt':' · chậm hơn mục tiêu':''}</small>`:turn.spoken?'<small>chưa đo được thời gian</small>':'');
  fx.className='fix';fx.hidden=true;$('tChat').append(m,fx);tScroll();return{m,fx}}
const tMark=t=>X.mark(t.better,t.said);
X.mark=(better,said)=>{const r=compare(better,said);return r.rw.map((w,i)=>r.st[i]==='ok'?esc(w):`<b>${esc(w)}</b>`).join(' ')};   // the corrected sentence with the changed words marked
function tShowFix(t,el){el.innerHTML=`→ <span lang="en">${tMark(t)}</span> ${say(t.better,'Nghe câu sửa')}${t.why?`<br>${esc(t.why)}`:''}`;el.hidden=false}
function tSend(text,react,spoken,fl,clip){
  if(T.retry&&$('tTxt').value.trim()===T.retry.said)$('tTxt').value='';T.retry=null;
  const turn={said:text,react,better:'',spoken:!!spoken,fl:fl||null,clip:clip||null};T.turns.push(turn);const {m,fx}=tMe(turn);
  T.msgs.push({role:'user',content:text});tSave();
  tReply(T.msgs,{turn,fx,undo(){T.turns.pop();T.msgs.pop();m.remove();fx.remove();tKeep(turn)}})}

/* ---------- an unfinished conversation survives a reload for a day ---------- */
const OPEN='studio:talkopen';
function tSave(){if(!T.sc||!T.turns.length&&!T.retry)return;let m=T.msgs,t=T.turns,retry=T.retry;
  if(m[m.length-1].role==='user'&&!T.over){retry=t[t.length-1];m=m.slice(0,-1);t=t.slice(0,-1)}   // not answered yet: put it back in the box
  LS.set(OPEN,{at:Date.now(),sc:T.sc,lv:T.lv,rate:T.rate,target:T.target,msgs:m,turns:t,done:T.done,touched:T.touched,over:T.over,retry})}
const tDrop=()=>{try{localStorage.removeItem(OPEN)}catch(e){}};
function tOpen(){const o=readOpen(LS.get(OPEN,null));if(o&&Date.now()-o.at>864e5){tDrop();return null}return o}
function tResume(){
  const o=tOpen();if(!o)return tPick();tStop();tUnlock();
  Object.assign(T,{sc:o.sc,lv:o.lv,rate:o.rate,target:o.target,msgs:o.msgs,turns:o.turns,done:o.done,touched:o.touched,retry:o.retry,over:!!o.over&&o.turns.length>0,ending:false,run:T.run+1,q:Promise.resolve(),reply:null,heardAt:0});
  tRunView();$('tTxt').value=o.retry?o.retry.said:'';const todo=[];let i=0;
  for(const m of T.msgs){if(m.role==='assistant')tFill(tBubble(),m.content);else if(m.role==='user'&&T.turns[i]){const t=T.turns[i++],{fx}=tMe(t);if(t.better)tShowFix(t,fx);else if(!t.checked)todo.push([t,fx])}}
  tScroll();tSt('idle',o.retry?'Câu cuối chưa gửi được. Bấm Gửi, hoặc Nói lại.':'Bấm Nói để tiếp tục, hoặc 🔊 để nghe lại câu cuối.');
  const run=T.run;if(todo.length)T.q=(async()=>{await tJudge(run,...todo.map(x=>x[0]));for(const [t,fx] of todo){for(let r;r=T.reply;)await r;await tFix(t,fx,run)}})();
  if(T.over)tFinish()}   // it had ended already: only the summary is left
$('tOpen').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.o==='go')tResume();else{tDrop();tPick()}};
/* Shows that the partner is thinking until it starts to talk. There is no time limit: a slow answer still counts. */
function tThink(k){const t0=now(),d=document.createElement('div');d.className='msg ai think';d.setAttribute('aria-label','Đang nghĩ');d.innerHTML='<i></i><i></i><i></i>';$('tChat').append(d);tScroll();tSt('wait','Đang nghĩ…');
  const t=setInterval(()=>{if(k!==T.tok||T.state!=='wait'){clearInterval(t);return}const s=Math.round((now()-t0)/1000);if(s>=3)$('tSt').textContent=s<20?`Đang nghĩ… ${s}s`:`Đang nghĩ… ${s}s. Lâu hơn bình thường, chờ thêm chút hoặc bấm Kết thúc.`},500)}
/* The partner's reply: streamed and spoken sentence by sentence. After the last goal it is a goodbye instead. */
async function tReply(messages,{turn,fx,undo}){
  const k=T.tok,run=T.run,v=tVoice(),ctl=T.ctl=new AbortController(),late=()=>!!turn&&(T.done.every(Boolean)||T.turns.length>=14);
  const bye=[...messages.slice(0,-1),{role:'user',content:messages[messages.length-1].content+'\n\n(Note for you, not said by them: answer this, then end the conversation politely and say goodbye. Do not ask a question.)'}];   // the system message must stay exactly the same: the server prepares Claude with it
  let over=late(),judged=!turn||over,saved=false;const last=!!turn&&!over&&T.done.filter(x=>!x).length===1;
  T.ending=over;if(over)tGoals();   // the goodbye is coming by itself: no button needed
  tThink(k);T.undo=undo&&(()=>{v.drop();undo()});
  // Corrections and goal checks wait until no reply is streaming, so they never slow the reply down.
  const later=()=>{if(!turn)return;const jd=judged;T.q=T.q.then(async()=>{for(let r;r=T.reply;)await r;if(run!==T.run)return;if(!jd)await tJudge(run,turn);for(let r;r=T.reply;)await r;await tFix(turn,fx,run)}).catch(()=>{})};
  const commit=T.cut=()=>{if(saved)return;saved=true;if(v.text)T.msgs.push(v.msg={role:'assistant',content:v.text});T.over=over;tSave();later()};
  T.skip=()=>{ctl.abort();v.stop();if(saved)tSave();else commit()};
  tPlayed(v);
  let free;const mine=T.reply=new Promise(r=>free=r),end=()=>{if(T.reply===mine)T.reply=null;free()};
  try{
    if(last&&T.engine!=='claude'){judged=true;await tJudge(run,turn);if(k!==T.tok)return;over=T.ending=late();if(over)tGoals()}   // the local model does one thing at a time: check the last goal first
    if(last&&!judged){judged=true;v.hold=true;const c2=new AbortController();ctl.signal.addEventListener('abort',()=>c2.abort());
      const first=tStream(messages,d=>{if(!over)v.add(d)},c2.signal);first.catch(()=>{});await tJudge(run,turn);if(k!==T.tok)return;
      if(late()){over=T.ending=true;tGoals();c2.abort();v.reset();v.hold=false;await tStream(bye,v.add,ctl.signal)}else{v.hold=false;v.pump();await first}}
    else await tStream(over?bye:messages,v.add,ctl.signal);
    if(k!==T.tok||saved)return;v.close();commit()}
  catch(e){if(k!==T.tok||saved)return;
    if(v.started){v.close(false);commit();return}   // it broke off mid-answer: go on with what was said
    if(!turn){v.reset();v.add('Hello! How can I help you today?');v.close();commit();return}
    T.cut=T.skip=T.undo=null;T.ending=false;v.drop();undo();tGoals();tSt('idle','Máy không trả lời được: '+e.message+'. Bấm Gửi để thử lại.')}
  finally{end()}}
/* turns: the newest ones, not judged yet. */
async function tJudge(run,...turns){
  const s=T.sc,open=s.goals.map((g,i)=>i).filter(i=>!T.done[i]&&!T.touched[i]);if(!open.length)return;
  if(T.engine!=='claude'){   // the local model reads one line at a time
    try{for(const t of turns){const left=open.filter(i=>!T.done[i]&&!T.touched[i]);if(!left.length)break;const hit=await tLocalJudge(s.goals,left,t.said,tAsk);if(run!==T.run)return;hit.forEach(i=>{if(!T.touched[i])T.done[i]=true})}tGoals();tSave()}catch(e){}return}
  const props={};open.forEach(i=>props['g'+i]={type:'boolean'});
  try{const j=JSON.parse(await tAsk([{role:'system',content:`These are all the lines one speaker (a ${s.me}) said, in broken English. For each goal answer true only if one of these lines clearly does it, otherwise false. “You” in these lines means ${s.role.split(',')[0]}.\n`+open.map(i=>`g${i}: the speaker ${s.goals[i][1]}`).join('\n')},{role:'user',content:T.turns.map(t=>'- '+t.said).join('\n')}],{temperature:0,format:{type:'object',properties:props,required:Object.keys(props)}}));
    if(run!==T.run)return;if(T.engine!=='claude')return tJudge(run,...turns);   // Claude failed and the local model answered: ask it in its own way
    open.forEach(i=>{if(j['g'+i]===true&&!T.touched[i])T.done[i]=true});tGoals();tSave()}catch(e){}}
const TFIX=[["I'd like a table for two please","I'd like a table for two please"],["she don't like coffee","She doesn't like coffee."],["yes tomorrow is fine","yes tomorrow is fine"],["I work here since three year","I have worked here for three years."],["two nights from friday","two nights from friday"]];
X.fixRules='You fix sentences spoken by a learner of English. They come from speech recognition, so ignore punctuation and capital letters. Short answers and fragments are normal in conversation. If the grammar and word choice are acceptable, return the same sentence. If there is a real mistake, return it corrected with the fewest changes and the same meaning.';
X.fixWhy='Also give why: one short sentence in Vietnamese naming the mistake, or an empty string; vi: a natural Vietnamese translation of the corrected sentence; and type: the kind of the mistake, or of the first one if there are several: tense, article, plural, preposition, agreement, word order, missing word, word choice, verb form or other.';   // the kinds: TYPES in talk-better.js
/* The correction of turn.said, written into turn (better, why, vi, type). true: there was a real mistake. */
const tBetter=X.fix=async turn=>{
    const cl=T.engine==='claude',F={temperature:0,careful:true,format:{type:'object',properties:{better:{type:'string'},...(cl?{why:{type:'string'},vi:{type:'string'},type:{type:'string'}}:{})},required:['better']}};
    const j=JSON.parse(await tAsk([{role:'system',content:X.fixRules+' Never answer the sentence.'+(cl?' '+X.fixWhy:'')},
      ...TFIX.flatMap(([a,b])=>[{role:'user',content:a},{role:'assistant',content:JSON.stringify({better:b})}]),{role:'user',content:turn.said}],F));
    const by=T.engine==='claude';turn.checked=true;let b=String(j.better||'').trim();if(!by&&b&&!tSafe(turn.said,b))b='';   // the local model sometimes rewrites instead of correcting
    const r=b?compare(b,turn.said):null;if(!r||(r.score===100&&!r.extra)||(turn.fl||turn.spoken||turn.clip)&&sameSound(b,turn.said))return false;
    turn.better=b;turn.why=by?String(j.why||''):'';turn.vi=by?String(j.vi||''):'';turn.type=by&&X.bt?X.bt.type(j.type):'';return true};   // the small local model explains grammar wrongly too often
async function tFix(turn,el,run){
  try{if(!await tBetter(turn)){if(run===T.run)tSave();return}
    if(X.keep)X.keep(turn,T.sc);
    if(run!==T.run)return;
    tShowFix(turn,el);tSave();tScroll()}catch(e){}}
$('tMic').onclick=()=>{if(T.state==='listen'){if(T.hear)T.hear.finish()}else if(T.state==='speak'){if(T.skip)T.skip()}else if((T.state==='idle'||T.state==='hint')&&!T.over){if(T.state==='hint')tStop();T.heardAt=0;tHush();tListen()}};
$('tForm').onsubmit=e=>{e.preventDefault();const x=$('tTxt').value.trim();if(!x||!T.sc||T.state==='wait'||T.over)return;if(T.cut){T.skip();if(T.over)return}const o=T.retry&&T.retry.said===x?T.retry:{};tStop();$('tTxt').value='';tSend(x,o.react??null,o.spoken,o.fl,o.clip)};
$('tTxt').onfocus=()=>{if(T.state==='listen'){tStop();tSt('idle','Gõ câu trả lời, hoặc bấm Nói.')}};$('tTxt').oninput=()=>{if($('tTxt').value.trim())$('tTxt').onfocus()};   // focus can stay in the box, so typing also stops the microphone
$('tHint').onclick=async()=>{if(!T.sc||T.over||!/^(idle|listen)$/.test(T.state))return;const s=T.sc,g=s.goals.find((x,i)=>!T.done[i]),line=T.msgs[T.msgs.length-1].content;tStop();const k=T.tok;tSt('hint','Đang nghĩ gợi ý…');
  try{const a=JSON.parse(await tAsk([{role:'system',content:`Write one short, simple English sentence that a ${s.me} could say as a direct reply.${g?` If it fits, make it do this: the ${s.me} ${g[1]}.`:''}`},{role:'user',content:`${s.mine?'The other person':s.role.split(',')[0]} says: ${line}`}],{format:{type:'object',properties:{reply:{type:'string'}},required:['reply']}})).reply;
    if(k!==T.tok)return;tSt('idle','💡 '+a+'  (bấm Nói để tự nói lại)')}catch(e){if(k===T.tok)tSt('idle','Không lấy được gợi ý.')}};
$('talk').addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(b){if(/^(idle|type|)$/.test(T.state))tSpeak(b.dataset.say,T.sc?T.rate:0.9);else toast('Nghe lại sau khi nói xong lượt này.');return}const x=e.target.closest('.msg.blur');if(x)x.classList.remove('blur')});
$('tChat').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('.blur .tx'))e.target.closest('.msg').classList.remove('blur')});
$('tEnd').onclick=()=>{
  const p=T.sc&&!T.over&&!T.cut&&T.hear&&T.hear.peek(),run=T.run;if(T.cut)T.skip();tStop();
  if(p){const turn={...p,better:''},{fx}=tMe(turn);T.turns.push(turn);T.msgs.push({role:'user',content:p.said});T.retry=null;T.q=T.q.then(async()=>{await tJudge(run,turn);await tFix(turn,fx,run)}).catch(()=>{})}   // the sentence being said counts
  if(T.turns.length)tFinish();else tPick()};
async function tFinish(){
  if(!T.sc)return;tStop();T.over=true;const k=T.tok,s=T.sc;tShow('tRun');tSt('','Đang tổng kết…');
  await Promise.race([T.q,new Promise(r=>setTimeout(r,45000))]);if(k!==T.tok)return;
  const rs=T.turns.map(t=>t.react).filter(x=>x!=null),avg=rs.length?rs.reduce((a,b)=>a+b,0)/rs.length:null,bad=T.turns.filter(t=>t.better),h=tHist(s.id),old=tLast(s.id),done=T.done.filter(Boolean).length,hit=T.target?rs.filter(x=>x<=T.target).length:0,fl=fluencySum(T.turns.map(t=>t.fl)),spoken=T.turns.filter(t=>t.spoken||t.react!=null).length;
  const was=LS.get('studio:talkhist',{}),all=was&&typeof was==='object'&&!Array.isArray(was)?was:{};all[s.id]=[...h,{at:Date.now(),lv:T.lv,react:avg,turns:T.turns.length,done,bad:bad.length,...(T.target?{target:T.target}:{}),...(fl?{wpm:fl.wpm,pauses:fl.pauses}:{})}].slice(-30);LS.set('studio:talkhist',all);tDrop();
  const at=Date.now();if(X.keepTalk)X.keepTalk({at,sc:s,rate:T.rate,msgs:T.msgs,turns:T.turns});
  const next=tGoal(s.id),D=$('tDone');
  D.innerHTML=`<h2>${esc(s.vi)}: ${done}/${s.goals.length} mục tiêu</h2><div class="tsum"><div><b>${avg!=null?s1(avg):'–'}</b>trung bình trước khi mở miệng${avg!=null&&old?` (lần trước ${s1(old.react)})`:''}</div>${T.target&&rs.length?`<div><b>${hit}/${rs.length}</b>lượt kịp ${s1(T.target)}</div>`:''}${fl&&fl.wpm?`<div><b>${fl.wpm}</b>từ mỗi phút khi đang nói</div>`:''}${fl?`<div><b>${fl.pauses}</b>lần ngừng hơn 1 giây giữa câu${fl.pauses?` (lâu nhất ${s1(fl.longest/1000)})`:''}</div>`:''}<div><b>${T.turns.length}</b>lượt nói${fl&&fl.turns<spoken?` (đo được tốc độ ở ${fl.turns})`:''}</div><div><b>${bad.length}</b>câu nên sửa</div></div>`+
   (X.chart?X.chart(tHist(s.id),'Thời gian mở miệng ở tình huống này'):'')+
   (bad.length?`<p style="margin:14px 0 0"><b>Nghe rồi nói lại từng câu cho trơn miệng:</b></p><ol class="tfix">${bad.map(t=>`<li><span lang="en">${tMark(t)}</span> ${say(t.better)}<br><span class="hint">Bạn nói: ${esc(t.said)}${t.why?` · ${esc(t.why)}`:''}</span></li>`).join('')}</ol>`:'')+(X.bt?'<div id="btNat"></div>':'')+
   `<p class="hint">${T.engine==='claude'?'Câu sửa do Claude viết.':'Câu sửa do model nhỏ chạy trên máy bạn viết, đôi khi bỏ sót lỗi hoặc sửa sai.'} Máy cũng có thể nghe nhầm lời bạn.</p><div class="row">${next?`<button class="btn hot" data-a="fast">Nói lại nhanh hơn (trong ${s1(next)})</button>`:''}<button class="btn${next?'':' hot'}" data-a="again">Nói lại tình huống này</button>${X.replay?'<button class="btn" data-a="replay">🔁 Nghe lại cả cuộc</button>':''}${X.redo?'<button class="btn" data-a="redo">🔄 Diễn lại</button>':''}${bad.length&&X.drill?'<button class="btn" data-a="drill">Luyện câu sai</button>':''}<button class="btn" data-a="other">Quay lại</button></div>`;
  T.sc=null;tShow('tDone');
  D.onclick=e=>{const a=(e.target.closest('[data-a]')||{dataset:{}}).dataset.a;if(a==='fast')tStart(s.id,next);else if(a==='again')tStart(s.id);else if(a==='other')tPick();else if(a==='replay')X.replay(at,()=>tShow('tDone'));else if(a==='redo')X.redo(at,()=>tShow('tDone'));else if(a==='drill')X.drill(bad.map(t=>t.better))};
  if(X.bt)X.bt.natural($('btNat'),{msgs:T.msgs,turns:T.turns,sc:s});
  if(X.onDone)X.onDone()}
window.addEventListener('pagehide',()=>{if(isTalk()){tPause();tStop()}});
window.addEventListener('pageshow',e=>{if(e.persisted&&isTalk())tPick()});   // back from Safari's page cache
setTalkHandler(setTalk);
$('mT').onclick=()=>{if(isTalk()){if(!T.sc)tCheck()}else setTalk(true)};
document.addEventListener('keydown',e=>{
  if(!isTalk()||e.metaKey||e.ctrlKey||e.altKey||e.key!==' ')return;
  if(/^(TEXTAREA|SELECT|BUTTON|INPUT|SUMMARY)$/.test(e.target.tagName))return;
  if(e.repeat){e.preventDefault();return}
  if(!$('tRun').hidden){e.preventDefault();$('tMic').click()}else if(X.spaces.some(f=>f()))e.preventDefault();
  else{const b=[...document.querySelectorAll('#talk .btn.hot')].find(b=>b.getClientRects().length&&/^Bắt đầu/.test(b.textContent));if(b){e.preventDefault();b.click()}}});
}
