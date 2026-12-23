/* Tab Hội thoại. Classic script, loaded after the main one; everything shared comes from window.Studio (index.html). */
{
const {$,esc,LS,toast,compare,getMic,rec,SR,enVoice,isTalk,enterTalk,leaveTalk,setTalkHandler}=window.Studio;
const TALKS=window.TALK_SCENARIOS;
/* ---------- Hội thoại: goal-oriented talk with a local model (serve.py /api/talk -> Ollama) ---------- */
const TLV={easy:['Use very simple words (A2 level) and short sentences of at most 10 words.',0.8],mid:['Use everyday English (B1 level).',0.95],hard:['Speak like a native speaker, with natural idioms. Once in the conversation, bring up an unexpected complication.',1.05]};
const T={sc:null,msgs:[],turns:[],done:[],tok:0,state:'',over:false,sr:null,tick:0,q:Promise.resolve()};
async function tAsk(messages,extra){const r=await fetch('/api/talk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,...extra})});if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||'server '+r.status);const j=await r.json();T.engine=j.engine;return j.text}
function setTalk(on){
  if(on===isTalk())return;
  if(on){enterTalk();tPick();tCheck()}else{tStop();leaveTalk()}}
async function tCheck(){
  const w=$('tWarn');w.hidden=false;w.textContent='Đang khởi động máy trò chuyện…';let j=null;
  try{const r=await fetch('/api/talk');if(r.ok)j=await r.json()}catch(e){}
  if(j&&j.model){T.engine=j.engine;w.hidden=true;
    $('tEng').innerHTML=j.engine==='claude'?'Đang nói chuyện với <b>Claude</b> (qua Claude Code trên máy bạn, tính vào hạn mức của tài khoản đó).'
      :`Đang dùng model ${esc(j.model)} trên máy.`+(j.claude==='login'?' <b>Claude Code đã hết hạn đăng nhập</b>: chạy <code>claude auth login</code> trong Terminal rồi bấm lại tab này để nói chuyện với Claude.':j.claude==='missing'?' Cài Claude Code để nói chuyện với Claude.':'');
    if(j.engine==='ollama')tAsk([{role:'user',content:'Say OK.'}]).catch(()=>{});return}   // loads the model before the first real turn
  w.textContent=!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?'Tab này chỉ chạy trên máy bạn: chạy python3 serve.py trong thư mục shadow-studio rồi mở http://localhost:8940.'
    :!j?'Server đang chạy là bản cũ. Tắt rồi chạy lại python3 serve.py, sau đó tải lại trang.'
    :j.error==='no-ollama'?'Chưa cài Ollama. Cài từ ollama.com, chạy “ollama pull gemma3:4b” rồi tải lại trang.'
    :j.error==='no-model'?'Ollama chưa có model. Chạy “ollama pull gemma3:4b” rồi tải lại trang.':'Không mở được Ollama. Chạy “ollama serve” rồi tải lại trang.'}
const tHist=id=>LS.get('studio:talkhist',{})[id]||[];
function tPick(){tStop();T.sc=null;$('tPick').hidden=false;$('tRun').hidden=$('tDone').hidden=true;$('tLv').value=LS.get('studio:talklv','easy');$('tHide').checked=LS.get('studio:talkhide',false);
  $('tScs').innerHTML=TALKS.map(s=>{const h=tHist(s.id),l=h[h.length-1];return`<button class="card" data-id="${s.id}"><b>${esc(s.vi)}</b><span>${esc(s.sub)}${l?` · đã tập ${h.length} lần${l.react!=null?`, phản xạ ${l.react.toFixed(1)}s`:''}`:''}</span></button>`}).join('')}
$('tLv').onchange=()=>LS.set('studio:talklv',$('tLv').value);$('tHide').onchange=()=>LS.set('studio:talkhide',$('tHide').checked);
$('tScs').onclick=e=>{const c=e.target.closest('.card');if(c)tStart(c.dataset.id)};
function tStop(){T.tok++;T.state='';clearInterval(T.tick);if(T.sr){const r=T.sr;T.sr=null;r.dead=true;try{r.abort()}catch(e){}}if(T.src){try{T.src.disconnect()}catch(e){}T.src=null}try{speechSynthesis.cancel()}catch(e){}}
function tStart(id){
  tStop();const s=TALKS.find(x=>x.id===id),lv=TLV[$('tLv').value];
  Object.assign(T,{sc:s,rate:lv[1],turns:[],done:s.goals.map(()=>false),over:false,bye:false,q:Promise.resolve(),
    msgs:[{role:'system',content:`You are ${s.role}. You are talking to a ${s.me}, who is learning English. This is spoken conversation: stay in character and reply with one or two short sentences, then ask at most one question. Plain words only: no lists, no emoji, no stage directions. ${lv[0]} Never correct or comment on their English. Do not call them sir or madam. If you do not understand, ask them to say it again. Facts you know: ${s.facts} Do not give these facts before you are asked.`},{role:'assistant',content:s.open}]});
  $('tPick').hidden=$('tDone').hidden=true;$('tRun').hidden=false;$('tTitle').textContent=s.vi;$('tChat').innerHTML='';$('tTxt').value='';tGoals();tSay(s.open)}
function tGoals(){$('tGoals').innerHTML=T.sc.goals.map((g,i)=>`<li data-i="${i}" class="${T.done[i]?'done':''}" title="Bấm để đánh dấu hoặc bỏ dấu">${T.done[i]?'✓':'○'} ${esc(g[0])}</li>`).join('')}
$('tGoals').onclick=e=>{const l=e.target.closest('li');if(l){T.done[l.dataset.i]=!T.done[l.dataset.i];tGoals()}};
const tScroll=()=>{const c=$('tChat');c.scrollTop=c.scrollHeight};
const tSt=(x)=>{$('tSt').textContent=x};
function tMicUi(on){const b=$('tMic');b.classList.toggle('rec',on);b.classList.toggle('pri',!on);b.innerHTML=on?'■ Nói xong <kbd>Space</kbd>':'● Nói <kbd>Space</kbd>'}
function tSpeak(text,slow){return new Promise(res=>{let over=false;const end=()=>{if(!over){over=true;clearTimeout(to);res()}};
  const to=setTimeout(end,4000+text.split(' ').length*700/(T.rate||1));   // Safari sometimes never reports the end
  try{const S=speechSynthesis;S.cancel();const u=T.utt=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=slow?0.6:T.rate||0.95;const v=enVoice();if(v)u.voice=v;u.onend=u.onerror=end;S.speak(u)}catch(e){end()}})}
async function tSay(text){
  const k=T.tok,m=document.createElement('div');m.className='msg ai'+($('tHide').checked?' blur':'');m.innerHTML=`<span class="tx">${esc(text)}</span><button class="btn say" data-say="${esc(text)}" aria-label="Nghe lại">🔊</button>`;$('tChat').append(m);tScroll();
  T.state='speak';tMicUi(false);tSt('🔊 Đang nói… nghĩ câu đáp ngay khi đang nghe.');
  await tSpeak(text);if(k!==T.tok)return;
  T.heardAt=performance.now();
  if(T.over){tFinish();return}
  tListen()}
async function tListen(){
  const k=T.tok;T.state='listen';
  if(!SR){T.state='idle';tSt('Trình duyệt này không nhận dạng giọng nói. Gõ câu trả lời, hoặc mở bằng Safari/Chrome.');$('tTxt').focus();return}
  const ok=await getMic();if(k!==T.tok||T.state!=='listen')return;
  if(!ok){T.state='idle';tSt('Không dùng được micro. Cho phép micro cho trang này, hoặc gõ câu trả lời.');$('tTxt').focus();return}
  const t0=performance.now(),from=T.heardAt||t0;let base='',cur='',onset=0,quiet=t0,noise=0.006,an=null,loud=0;tMicUi(true);
  try{const ac=rec.ac||(rec.ac=new AudioContext());if(ac.state==='suspended')ac.resume();an=ac.createAnalyser();an.fftSize=1024;T.src=ac.createMediaStreamSource(rec.stream);T.src.connect(an)}catch(e){an=null}
  const buf=new Float32Array(1024),text=()=>(base+' '+cur).trim();
  T.finish=()=>{if(T.state!=='listen'||k!==T.tok)return;const said=text(),r=T.sr;T.state='wait';clearInterval(T.tick);tMicUi(false);if(T.src){try{T.src.disconnect()}catch(e){}T.src=null}
    let sent=false;const send=()=>{if(sent||k!==T.tok)return;sent=true;T.sr=null;if(r)r.dead=true;const x=text()||said;if(x)tSend(x,onset?(onset-from)/1000:null);else{T.state='idle';T.heardAt=0;tSt('Chưa nghe ra chữ nào. Bấm Nói để thử lại.')}};
    if(r){r.onend=send;setTimeout(send,1200);try{r.stop()}catch(e){send()}}else send()};
  const open=()=>{const r=new SR();T.sr=r;r.lang='en-US';r.continuous=true;r.interimResults=true;
    r.onresult=e=>{if(r.dead)return;cur='';for(let i=0;i<e.results.length;i++)cur+=e.results[i][0].transcript+' ';quiet=performance.now();if(!onset)onset=quiet};
    r.onerror=e=>{if(r.dead)return;if(e.error==='not-allowed'||e.error==='service-not-allowed'||e.error==='network'){r.dead=true;tStop();T.state='idle';tMicUi(false);tSt(navigator.brave?'Brave không nhận dạng giọng nói. Mở bằng Safari/Chrome, hoặc gõ câu trả lời.':'Không nhận dạng được giọng nói ('+e.error+'). Gõ câu trả lời.')}};
    r.onend=()=>{if(r.dead||T.state!=='listen'||k!==T.tok)return;base=text();cur='';setTimeout(()=>{if(T.state==='listen'&&k===T.tok)try{open()}catch(e){}},150)};   // the browser closes it after a pause: keep listening
    r.start()};
  try{open()}catch(e){T.state='idle';tMicUi(false);tSt('Không bật được nhận dạng giọng nói. Gõ câu trả lời.');return}
  T.tick=setInterval(()=>{const n=performance.now();
    if(an){an.getFloatTimeDomainData(buf);let q=0;for(const v of buf)q+=v*v;q=Math.sqrt(q/buf.length);
      if(q>Math.max(0.015,noise*3.5)){if(++loud>=3){quiet=n;if(!onset&&n-t0>250)onset=n-150}}else{loud=0;noise=noise*0.95+q*0.05}}
    const w=(n-from)/1000,x=text();
    tSt(x?'🎙 '+x:onset?'🎙 Đang nghe bạn nói…':w<3?`🎙 Đáp đi! ${w.toFixed(1)}s`:`🎙 ${w.toFixed(1)}s… bí thì mở đầu bằng: “Well, let me think…”`);
    if((x&&n-quiet>2500)||n-t0>60000)T.finish()},50)}
function tSend(text,react){
  const k=T.tok,s=T.sc,prev=T.msgs[T.msgs.length-1].content,turn={said:text,react,better:''};T.turns.push(turn);T.state='wait';
  const m=document.createElement('div');m.className='msg me';m.innerHTML=esc(text)+(react!=null?`<small>mở miệng sau ${react.toFixed(1)}s</small>`:'');$('tChat').append(m);const fx=document.createElement('div');fx.className='fix';fx.hidden=true;$('tChat').append(fx);tScroll();tSt('…');
  T.msgs.push({role:'user',content:text});
  (async()=>{
    // reply and goals at the same time; only when that finishes the last goal is a goodbye asked for instead
    const byeMsgs=[...T.msgs,{role:'system',content:'Answer them, then end the conversation politely and say goodbye. Do not ask a question.'}],late=()=>T.done.every(Boolean)||T.turns.length>=14;
    let bye=late(),a;try{const first=tAsk(bye?byeMsgs:T.msgs);first.catch(()=>{});await tJudge(k);if(k!==T.tok)return;a=await first;if(!bye&&late()){bye=true;a=await tAsk(byeMsgs)}a=tClean(a)}catch(e){if(k===T.tok){T.state='idle';T.turns.pop();T.msgs.pop();m.remove();fx.remove();$('tTxt').value=text;tSt('Máy không trả lời được: '+e.message+'. Bấm Gửi để thử lại.')}return}
    if(k!==T.tok)return;T.msgs.push({role:'assistant',content:a});T.over=bye;
    T.q=T.q.then(()=>tFix(turn,prev,fx));tSay(a)})()}
const tClean=x=>x.replace(/\*[^*]*\*|\([^)]*\)/g,' ').replace(/^\s*[A-Z][\w. ]{0,15}:\s/,'').replace(/[*_#"“”]/g,'').replace(/\p{Extended_Pictographic}/gu,'').replace(/\s+/g,' ').trim()||'Sorry, could you say that again?';
async function tJudge(k){
  const open=T.sc.goals.map((g,i)=>i).filter(i=>!T.done[i]);if(!open.length)return;
  const props={};open.forEach(i=>props['g'+i]={type:'boolean'});
  try{const j=JSON.parse(await tAsk([{role:'system',content:`These are all the lines one speaker (a ${T.sc.me}) said, in broken English. For each goal answer true only if one of these lines clearly does it, otherwise false.\n`+open.map(i=>`g${i}: the speaker ${T.sc.goals[i][1]}`).join('\n')},{role:'user',content:T.turns.map(t=>'- '+t.said).join('\n')}],{temperature:0,format:{type:'object',properties:props,required:Object.keys(props)}}));
    if(k!==T.tok)return;open.forEach(i=>{if(j['g'+i]===true)T.done[i]=true});tGoals()}catch(e){}}
const TFIX=[["I'd like a table for two please","I'd like a table for two please"],["she don't like coffee","She doesn't like coffee."],["yes tomorrow is fine","yes tomorrow is fine"],["I work here since three year","I have worked here for three years."],["two nights from friday","two nights from friday"]];
async function tFix(turn,prev,el){
  try{const cl=T.engine==='claude',F={temperature:0,careful:true,format:{type:'object',properties:{better:{type:'string'},...(cl?{why:{type:'string'}}:{})},required:['better']}};
    const j=JSON.parse(await tAsk([{role:'system',content:'You fix sentences spoken by a learner of English. They come from speech recognition, so ignore punctuation and capital letters. Short answers and fragments are normal in conversation. If the grammar and word choice are acceptable, return the same sentence. If there is a real mistake, return it corrected with the fewest changes and the same meaning. Never answer the sentence.'+(cl?' Also give why: one short sentence in Vietnamese naming the mistake, or an empty string.':'')},
      ...TFIX.flatMap(([a,b])=>[{role:'user',content:a},{role:'assistant',content:JSON.stringify({better:b})}]),{role:'user',content:turn.said}],F));
    const b=String(j.better||'').trim(),r=b?compare(b,turn.said):null;if(!r||(r.score===100&&!r.extra))return;
    turn.better=b;turn.why=cl?String(j.why||''):'';   // the small local model explains grammar wrongly too often
    turn.html=r.rw.map((w,i)=>r.st[i]==='ok'?esc(w):`<b>${esc(w)}</b>`).join(' ');
    el.innerHTML=`→ ${turn.html} <button class="btn say" data-say="${esc(b)}" aria-label="Nghe câu sửa">🔊</button>${turn.why?`<br>${esc(turn.why)}`:''}`;el.hidden=false;tScroll()}catch(e){}}
$('tMic').onclick=()=>{if(T.state==='listen'){if(T.finish)T.finish()}else if(T.state==='speak'){try{speechSynthesis.cancel()}catch(e){}}else if(T.state==='idle'&&!T.over){T.heardAt=0;tListen()}};
$('tForm').onsubmit=e=>{e.preventDefault();const x=$('tTxt').value.trim();if(!x||T.state==='wait'||T.over)return;tStop();tMicUi(false);$('tTxt').value='';tSend(x,null)};
$('tTxt').onfocus=()=>{if(T.state==='listen'){tStop();T.state='idle';tMicUi(false);tSt('Gõ câu trả lời, hoặc bấm Nói.')}};
$('tHint').onclick=async()=>{if(!T.sc||T.over||T.state==='wait'||T.state==='speak')return;const g=T.sc.goals.find((x,i)=>!T.done[i]),line=T.msgs[T.msgs.length-1].content;tStop();const k=T.tok;tMicUi(false);tSt('Đang nghĩ gợi ý…');
  try{const a=JSON.parse(await tAsk([{role:'system',content:`Write one short, simple English sentence that a ${T.sc.me} could say as a direct reply.${g?` If it fits, make it do this: the ${T.sc.me} ${g[1]}.`:''}`},{role:'user',content:`${T.sc.role.split(',')[0]} says: ${line}`}],{format:{type:'object',properties:{reply:{type:'string'}},required:['reply']}})).reply;
    if(k!==T.tok)return;T.state='idle';tSt('💡 '+a+'  (bấm Nói để tự nói lại)')}catch(e){if(k===T.tok){T.state='idle';tSt('Không lấy được gợi ý.')}}};
$('talk').addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(b){if(T.state==='idle'||T.state==='')tSpeak(b.dataset.say);else toast('Nghe lại sau khi nói xong lượt này.');return}const x=e.target.closest('.msg.blur');if(x)x.classList.remove('blur')});
$('tEnd').onclick=()=>{tStop();if(T.turns.length)tFinish();else tPick()};
async function tFinish(){
  tStop();const k=T.tok,s=T.sc;tMicUi(false);tSt('Đang tổng kết…');await T.q;if(k!==T.tok)return;
  const rs=T.turns.map(t=>t.react).filter(x=>x!=null&&x>0),avg=rs.length?rs.reduce((a,b)=>a+b,0)/rs.length:null,bad=T.turns.filter(t=>t.better),h=tHist(s.id),old=[...h].reverse().find(x=>x.react!=null),done=T.done.filter(Boolean).length;
  const all=LS.get('studio:talkhist',{});all[s.id]=[...h,{at:Date.now(),lv:$('tLv').value,react:avg,turns:T.turns.length,done,bad:bad.length}].slice(-30);LS.set('studio:talkhist',all);
  $('tRun').hidden=true;const D=$('tDone');D.hidden=false;
  D.innerHTML=`<h2>${esc(s.vi)}: ${done}/${s.goals.length} mục tiêu</h2><div class="tsum"><div><b>${avg!=null?avg.toFixed(1)+'s':'–'}</b>trung bình trước khi mở miệng${avg!=null&&old?` (lần trước ${old.react.toFixed(1)}s)`:''}</div><div><b>${T.turns.length}</b>lượt nói</div><div><b>${bad.length}</b>câu nên sửa</div></div>`+
   (bad.length?`<p style="margin:14px 0 0"><b>Nghe rồi nói lại từng câu cho trơn miệng:</b></p><ol class="tfix">${bad.map(t=>`<li>${t.html} <button class="btn say" data-say="${esc(t.better)}">🔊</button><br><span class="hint">Bạn nói: ${esc(t.said)}${t.why?` · ${esc(t.why)}`:''}</span></li>`).join('')}</ol>`:'')+
   `<p class="hint">${T.engine==='claude'?'Câu sửa do Claude viết.':'Câu sửa do model nhỏ chạy trên máy bạn viết, đôi khi bỏ sót lỗi.'} Máy cũng có thể nghe nhầm lời bạn.</p><div class="row"><button class="btn hot" id="tAgain">Nói lại tình huống này</button><button class="btn" id="tOther">Chọn tình huống khác</button></div>`;
  T.state='';$('tAgain').onclick=()=>tStart(s.id);$('tOther').onclick=tPick}
window.addEventListener('pagehide',()=>{if(isTalk())tStop()});
setTalkHandler(setTalk);
$('mT').onclick=()=>{if(isTalk()){if(!T.sc)tCheck()}else setTalk(true)};
document.addEventListener('keydown',e=>{
  if(!isTalk()||e.metaKey||e.ctrlKey||e.altKey||e.key!==' ')return;
  if(/^(TEXTAREA|SELECT|BUTTON|INPUT)$/.test(e.target.tagName))return;
  if(T.sc&&!T.over){e.preventDefault();$('tMic').click()}});
}
