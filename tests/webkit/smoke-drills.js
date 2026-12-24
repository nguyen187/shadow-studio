/* The second half of the check in WebKit, for the exercises (smoke.js: the panes and one conversation). How to run both: README. */
const T=Talk.T,done=[],must=(ok,what)=>{if(!ok)throw new Error('wrong: '+what);done.push(what)};
const at=(pane,what=pane)=>K.until(()=>K.pane()===pane&&K.$(pane).innerText.trim().length>20,what).then(()=>done.push('pane '+what));
const wide=()=>{if(document.documentElement.scrollWidth>innerWidth)throw new Error('wider than the window: '+K.pane())};
await wk('look',{w:375,h:812});await K.open();await at('tPick');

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

must(!Talk.T.state||Talk.T.state==='idle','nothing runs at the end');
return 'SMOKE OK\n'+[...new Set(done)].join('\n');
