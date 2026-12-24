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

/* a right answer that is not on the list: refused at once, right a moment later, and the miss leaves no trace; a wrong one stays wrong */
Talk.stop();localStorage.removeItem('studio:talkalso');const asks=()=>Fake.asked.filter(b=>b.format&&b.format.properties.fixed).length,look=(p,t)=>K.until(()=>K.$(p).innerText.includes(t),t+' in '+p),read=k=>JSON.parse(localStorage.getItem('studio:'+k)||'null');
const type=async(p,id,text)=>{await K.until(()=>K.$(id)&&/listen|type/.test(T.state),'the question of '+p);K.$(id).focus();K.$(id).value=text;await K.press('#'+p,'Chấm')};
const mineSc={id:'zz',vi:'Thử',cat:'mine',phrases:[['Do you get it?','Bạn hiểu không?']]},item=()=>read('talkburst').items['do you get it'];
const burst=async text=>{const v=read('talkburst')||{items:{},runs:[]};v.items['do you get it']={box:2,due:1};localStorage.setItem('studio:talkburst',JSON.stringify(v));Fake.say=[];Talk.burst(mineSc);await K.press('#tBurst','Bắt đầu');await type('tBurst','bqTxt',text);await K.until(()=>K.$('tBurst').querySelector('.bq-en'),'the result')};
Fake.delay=900;Fake.also=t=>/understand/.test(t);let n0=asks();
await burst('do you understand');must(/Chưa khớp/.test(K.$('tBurst').innerText)&&item().box===0,'shown as wrong at once');const tok=T.tok;await look('tBurst','Câu của bạn cũng đúng');wide();
must(T.tok===tok,'nothing was stopped');must(item().box===3&&!/nghe nhầm|Tính là đúng/.test(K.$('tBurst').innerText),'Bật câu: miss taken back');must(asks()===n0+1&&read('talkalso').length===1,'asked once, remembered');Talk.stop();
await burst('Do you understand?');must(/Cách nói của bạn cũng đúng/.test(K.$('tBurst').innerText)&&asks()===n0+1&&item().box===3,'accepted at once the next time');Talk.stop();
await burst('do you understands');await K.nap(300);await K.until(()=>asks()===n0+2,'the question');Fake.also=()=>false;await K.nap(1200);must(/Chưa khớp/.test(K.$('tBurst').innerText)&&item().box===0,'a no changes nothing');Talk.stop();
Fake.also=t=>/right now i/.test(t);Fake.delay=1500;await burst('right now i get it');await K.nap(600);await K.press('#tBurst','Tiếp');const card=K.$('tBurst').innerHTML;await K.until(()=>item().box===3,'a late yes');must(K.$('tBurst').innerText.includes('Nói bằng tiếng Anh')&&!/cũng đúng/.test(K.$('tBurst').innerText)&&card.length>0,'the next card is not touched');Talk.stop();await K.nap(200);

Fake.delay=900;Fake.also=()=>true;localStorage.removeItem('studio:talkpattern');Talk.pattern();await K.press('#tPattern','Đổi câu');await K.press('#tPattern','Bắt đầu');await type('tPattern','ptTxt','this is my own answer');await K.until(()=>/Chưa đúng/.test(K.$('tPattern').innerText),'wrong at first');await look('tPattern','Câu của bạn cũng đúng');wide();
must(Object.values(read('talkpattern').items).some(x=>x.box>0&&x.n===1),'Đổi câu: miss taken back');Talk.stop();
Talk.pattern();await K.press('#tPattern','Đổi câu');await K.press('#tPattern','Bắt đầu');await K.until(()=>T.state==='listen','the cue');const base=K.$('tPattern').querySelector('.line').textContent;n0=asks();await type('tPattern','ptTxt',base);await K.nap(300);must(asks()===n0,'the unchanged sentence is not asked about');Talk.stop();await K.nap(200);

/* "Dừng" before the yes: the score on the screen and the saved one are put right, once; also when the next round has begun */
const late=async(p,name,start)=>{const runs=()=>read(name).runs,all=()=>K.$(p).innerText;Fake.delay=1200;Fake.also=()=>true;localStorage.removeItem('studio:talkalso');
  await start('my own words are here');await K.press('#'+p,'Dừng');must(/0\/1/.test(all())&&runs().at(-1).ok===0,p+': wrong at the end');const n=runs().length;await K.until(()=>/1\/1/.test(all()),p+': the late yes');must(runs().length===n&&runs().at(-1).ok===1&&!/Vẫn chưa đúng/.test(all()),p+': one score, right');wide();
  await start('my other words are here');await K.press('#'+p,'Dừng');const m=runs().length;await K.press('#'+p,'Làm lượt nữa');await K.until(()=>runs().at(-1).ok===1,p+': the saved score');must(runs().length===m&&!/ngay lần đầu/.test(all()),p+': the new round stays');Talk.stop();await K.nap(200)};
await late('tBurst','talkburst',burst);
await late('tPattern','talkpattern',async t=>{Fake.say=[];Talk.pattern();await K.press('#tPattern','Đổi câu');await K.press('#tPattern','Bắt đầu');await type('tPattern','ptTxt',t);await K.until(()=>/Chưa đúng/.test(K.$('tPattern').innerText),'the result')});n0=asks();

const fixes=[1,2,3].map(i=>({id:'zz '+i,better:'I went there '+i+'.',said:'I go there '+i,why:'w',vi:'v',type:'tense',box:0,due:0})),oldFix=localStorage.getItem('studio:talkfix');localStorage.setItem('studio:talkfix',JSON.stringify(fixes));
Fake.say=[];Talk.pick();await K.press('#tPick','Sổ câu sai');await K.press('#tBook','Luyện lỗi này');await type('tBook','btTxt','yesterday i had a swim');must(/Chưa đúng/.test(K.$('tBook').innerText),'Luyện lỗi: wrong at first');await look('tBook','Câu của bạn cũng đúng');wide();
await K.press('#tBook','Câu tiếp');await type('tBook','btTxt','she made dinner last night');Fake.also=()=>false;await K.nap(100);await K.press('#tBook','Câu tiếp');await K.nap(300);must(read('talkfix').length===3,'not in the book while it is asked');await K.until(()=>read('talkfix').length===4,'the wrong one in the book');
await type('tBook','btTxt','i buy a car last week');const n1=asks();await K.nap(200);must(asks()===n1&&n1===n0+2,'the typical mistake is not asked about');Talk.stop();await K.nap(400);
oldFix===null?localStorage.removeItem('studio:talkfix'):localStorage.setItem('studio:talkfix',oldFix);Fake.delay=250;Fake.also=()=>false;

must(!Talk.T.state||Talk.T.state==='idle','nothing runs at the end');
return 'SMOKE OK\n'+[...new Set(done)].join('\n');
