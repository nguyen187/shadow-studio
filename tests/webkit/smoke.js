/* A quick look at the whole Hội thoại tab in WebKit; how to run it: README. With SETUP=tests/webkit/fake.js: voice, speech
   recognition and model are simulated. Every pane opens, one conversation of two answers, one recording is played back. */
const T=Talk.T,done=[],must=(ok,what)=>{if(!ok)throw new Error('wrong: '+what);done.push(what)};
const at=(pane,what=pane)=>K.until(()=>K.pane()===pane&&K.$(pane).innerText.trim().length>20,what).then(()=>done.push('pane '+what));
const wide=()=>{if(document.documentElement.scrollWidth>innerWidth)throw new Error('wider than the window: '+K.pane())};
await wk('look',{w:375,h:812});await K.open();await at('tPick');wide();
for(const [text,pane] of [['Hỏi nhanh','tFast'],['Bật câu','tBurst'],['Kể 3 lần','tRetell'],['Đổi câu và số','tPattern'],['Bạn hỏi','tAsk'],['Tự viết','tMine'],['Kiểm tra micro','tMicro']]){await K.press('#tMore',text);await at(pane);wide();Talk.pick();await at('tPick','tPick again')}
Talk.openBook();await at('tBook');wide();Talk.pick();

/* one conversation */
const card=K.card('Đặt phòng khách sạn');Fake.say=['I want two room','Is breakfast included',''];
await wk('click',{sel:card});await at('tPrep');wide();await K.press('#tPrep','Bắt đầu');await at('tRun');
await K.until(()=>T.turns.length===2&&T.state==='listen','two answers',40000);wide();
must(T.turns.every(t=>t.react>0.3&&t.react<1.2),'reaction time measured: '+T.turns.map(t=>t.react.toFixed(2)).join(', '));
await K.press('#tRun','Kết thúc');await at('tDone');wide();
await K.until(()=>/I want two rooms/.test(K.$('tDone').innerText),'the correction');done.push('correction shown');
must(JSON.parse(localStorage.getItem('studio:talkfix')||'[]').length===1,'correction saved');

/* one recording: count what is really played, and how loud it is before the mute */
const played=[],start=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(w,from,len){if(len&&this.buffer){const d=this.buffer.getChannelData(0),r=this.buffer.sampleRate;let p=0;for(let i=Math.floor(from*r);i<Math.min(d.length,(from+len)*r);i++)p=Math.max(p,Math.abs(d[i]));const x={len,peak:p,ended:false};this.addEventListener('ended',()=>x.ended=true);played.push(x)}return start.apply(this,arguments)};
await K.press('#tDone','Nghe lại');await at('tReplay');wide();
await wk('click',{sel:[...document.querySelectorAll('#tReplay .msg.me button')].find(b=>b.getClientRects().length)});
await K.until(()=>played.length&&played[0].ended,'the recording to end',20000);
must(played[0].len>0.5&&played[0].peak>0.02,'recording played: '+played[0].len.toFixed(1)+' s, peak '+played[0].peak.toFixed(2));
Talk.stop();

/* a reaction starts a little before the reported end of a voice, but not before something appeared on the screen */
const first=from=>new Promise(r=>Talk.hear(from,{live(x,ms){Talk.stop();r(ms)},closing(){},done(){},fail:r})),shown=await first(performance.now()),heard=await first(await Talk.speak('Hello there.',1));
must(shown<150&&heard>=170,'reaction starts at the cue ('+Math.round(shown)+' ms) or at the end of the voice ('+Math.round(heard)+' ms)');
/* Đổi câu: to the text box and back to the microphone */
Fake.say=[];Talk.pattern();await K.press('#tPattern','Đổi câu');await K.press('#tPattern','Bắt đầu');await K.until(()=>T.state==='listen','the cue');K.$('ptTxt').focus();must(T.state==='type'&&!T.hear,'text box stops the microphone');
await wk('click',{sel:'#tPattern [data-u=press]'});await K.until(()=>T.state==='listen'&&T.hear,'the microphone again');done.push('and back');Talk.stop();await K.nap(300);

/* one press on Tiếp goes on, while the voice speaks or the page listens; Space also starts a round */
for(const [open,pane,line] of [[()=>Talk.burst(''),'tBurst','.bq-vi'],[()=>{Talk.pattern();return K.press('#tPattern','Đổi câu')},'tPattern','.line']]){Fake.say=[];await open();await K.nap(100);await wk('key',{key:'Space'});await K.until(()=>K.$(pane).querySelector(line)&&T.state,'the round of '+pane);
  if(pane==='tPattern'){await K.press('#tPattern','Xem đáp án')}await K.until(()=>K.btn('#'+pane,'Tiếp'),'the answer');const was=K.$(pane).querySelector(line).textContent;await wk('key',{key:'Space'});must(K.$(pane).querySelector(line).textContent===was,pane+': a second press at once is ignored');
  await K.nap(550);if(!/speak|listen/.test(T.state))throw new Error('state '+T.state);await wk('key',{key:'Space'});must(K.$(pane).querySelector(line).textContent!==was,pane+': one press goes on');Talk.stop();await K.nap(300)}

/* Bạn hỏi: a wrong form, two questions at once, one that must be asked again, then the check */
Fake.say=['how much it costs per night','what time is breakfast','yes','what time is check in and what time is check out','do you have parking','how far is it from the airport'];
Talk.askHome();await K.press('#tAsk','Hỏi phòng khách sạn');wide();await K.press('#tAsk','Bắt đầu');const ak=()=>K.$('tAsk').innerText;
await K.until(()=>/Đã hỏi 1\/6/.test(ak()),'the first question');must(!/a night/.test(ak()),'the answer is not written');wide();
await K.until(()=>T.state==='next','all six asked',60000);must(/Đã hỏi 6\/6/.test(ak()),'six facts from six turns');await wk('key',{key:'Space'});await K.until(()=>K.$('akQuiz'),'the check');wide();
document.querySelectorAll('#akQuiz input:not([type=radio])').forEach(x=>x.value='1');document.querySelectorAll('#akQuiz fieldset input[value^=C]').forEach(x=>x.checked=true);await K.press('#akQuiz','Chấm');await K.until(()=>/6\/6/.test(ak()),'the result');wide();
must(/Sai cấu trúc/.test(ak())&&/a night/.test(ak()),'form and answers shown');must(Talk.T.state==='','nothing runs after the check');
const run=JSON.parse(localStorage.getItem('studio:talkask')).runs[0];must(run.asked===6&&run.bad===1&&run.react>0.2&&run.react<1.5,'round saved, reaction '+run.react);

/* the same conversation once more, then the pages that need saved data */
if(Talk.redo){Talk.show('tReplay');await K.press('#tReplay','Diễn lại');await at('tRedo');wide()}
Talk.pick();await at('tPick','tPick at the end');await K.press('#tPick','Xem tiến bộ');await at('tStat');wide();Talk.pick();
must(!Talk.T.state||Talk.T.state==='idle','nothing runs at the end');
return 'SMOKE OK\n'+[...new Set(done)].join('\n');
