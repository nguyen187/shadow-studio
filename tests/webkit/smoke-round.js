/* The third part of the check in WebKit: Nói vòng. How to run it: README. */
const T=Talk.T,done=[],must=(ok,what)=>{if(!ok)throw new Error('wrong: '+what);done.push(what)};
const at=(pane,what=pane)=>K.until(()=>K.pane()===pane&&K.$(pane).innerText.trim().length>20,what).then(()=>done.push('pane '+what));
const wide=()=>{if(document.documentElement.scrollWidth>innerWidth)throw new Error('wider than the window: '+K.pane())};
await wk('look',{w:375,h:812});await K.open();await at('tPick');

/* Nói vòng: one understood after a question, one never understood (it comes back once), one by looking; the word is never sent */
const rn=()=>K.$('tRound').innerText,word=()=>RoundLogic.WORDS.find(x=>K.$('tRound').querySelector('.rn-w').textContent===x.vi),listening=()=>K.until(()=>T.state==='listen'&&T.hear&&K.$('rnLog'),'the microphone in Nói vòng');
Fake.say=[];Fake.asked.length=0;let target=null;Fake.guess=t=>/it is small/.test(t)?{guesses:[target.en],say:'Is it '+target.en+'?'}:{guesses:[],say:'What do you use it for?'};
Talk.roundHome();wide();await wk('key',{key:'Space'});await listening();wide();target=word();must(!rn().includes(target.en),'the English word is not shown');
Fake.now(target.en);await K.until(()=>/gần như là đáp án/.test(rn())&&T.state==='listen','the word itself is refused',20000);must(Fake.asked.length===0,'and not sent');
await K.press('#tRound','Gợi ý cách mở đầu');must(T.state==='listen'&&/the opposite of/.test(rn()),'help keeps the microphone open');wide();
await listening();await K.nap(300);Fake.now('he have two of it');await K.until(()=>/What do you use it for/.test(rn())&&T.state==='listen','the question back',20000);await listening();await K.nap(300);Fake.now('it is small and I use every day');
await K.until(()=>K.$('tRound').querySelector('[data-fix]'),'the result',20000);must(/Người kia hiểu sau 2 câu/.test(rn())&&rn().includes(target.en),'understood after two');wide();
must(!Fake.asked.some(b=>b.format.properties.guesses&&b.messages.some(m=>RoundLogic.leak(target,m.content))),'the model never gets the word');
await K.nap(550);await wk('key',{key:'Space'});await listening();target=word();for(let i=0;i<3;i++){K.$('rnTxt').focus();K.$('rnTxt').value='she don\'t like coffee';await K.press('#rnForm','Gửi');if(i<2){await K.until(()=>T.state==='listen'||T.state==='type','the next turn')}}
await K.until(()=>/chưa đoán ra/.test(rn()),'three times not understood');await K.until(()=>/She doesn't like coffee/.test(rn()),'the correction');
await K.nap(550);await wk('key',{key:'Space'});await listening();Fake.delay=5000;K.$('rnTxt').value='go away now';await K.press('#rnForm','Gửi');await K.until(()=>T.state==='wait','a request on its way');const ctl=T.ctl;Talk.pick();must(ctl.signal.aborted,'leaving stops the request');Fake.delay=250;await K.nap(300);must(K.pane()==='tPick'&&!T.state,'and nothing comes after it');
Talk.roundHome();Fake.say=[];await K.press('#tRound','Bắt đầu');await listening();Fake.fail='talk';K.$('rnTxt').value='it is small';target=word();await K.press('#rnForm','Gửi');await K.until(()=>T.state==='retry','the failure');wide();Fake.fail='';await wk('key',{key:'Space'});await K.until(()=>/✓ Người kia hiểu/.test(rn()),'the second try');
for(let i=0;i<9&&!/từ người kia hiểu/.test(rn());i++){await K.nap(550);await wk('key',{key:'Space'});await K.until(()=>T.state==='listen'||/từ người kia hiểu/.test(rn()),'the next word');if(T.state==='listen')await K.press('#tRound','Xem đáp án')}
wide();must(/1\/5/.test(rn()),'end of the round');const rs=JSON.parse(localStorage.getItem('studio:talkround'));must(rs.runs.length===1&&rs.runs[0].ok===1&&Object.values(rs.items).some(x=>x.due!=null),'round saved, words due');
/* a guess the app does not know as another name: the learner accepts it, and the miss is taken back */
localStorage.removeItem('studio:talkround');Fake.say=[];Fake.guess=()=>({guesses:['zebra'],say:'Is it a zebra?'});Talk.roundHome();await K.press('#tRound','Bắt đầu');await listening();target=word();K.$('rnTxt').value='it is a thing';await K.press('#rnForm','Gửi');await K.until(()=>/Is it a zebra/.test(rn())&&/type|listen/.test(T.state),'the wrong guess');
const item=()=>JSON.parse(localStorage.getItem('studio:talkround')).items[target.id],left=()=>/Còn (\d)/.exec(rn())[1];await K.press('#tRound','Xem đáp án');must(item().due!=null&&left()==='5','a miss comes back');wide();await K.press('#tRound','Tính là đúng');must(item().due==null&&left()==='4'&&/Đã tính là đúng/.test(rn()),'accepted: it does not');wide();Talk.pick();
/* noise without words: it stops listening by itself */
const hear=Talk.hear;let heard=0;Talk.hear=async(f,o)=>{heard++;await K.nap(20);if(T.state!=='listen')return;o.live('',100,true,1);o.closing();o.done('',null)};Talk.roundHome();await K.press('#tRound','Bắt đầu');await K.until(()=>/tạm dừng/.test(rn()),'the pause');must(heard<6,'noise does not keep the microphone open');Talk.hear=hear;Talk.pick();
/* nothing listens for a minute: the microphone is let go */
const mic=Studio.rec;must(!!mic.stream,'the microphone is kept between turns');mic.usedAt=T.micAt=0;await K.until(()=>!mic.stream,'the microphone let go',9000);done.push('microphone let go');
Fake.engine='ollama';await Talk.engine();Talk.roundHome();must(/cần Claude/.test(rn())&&!/Bắt đầu/.test(rn()),'without Claude it says so');Talk.pick();must(!/Nói vòng/.test(K.$('tToday').innerText),'and today leaves it out');Fake.engine='claude';await Talk.engine();

must(!Talk.T.state||Talk.T.state==='idle','nothing runs at the end');
return 'SMOKE OK\n'+[...new Set(done)].join('\n');
