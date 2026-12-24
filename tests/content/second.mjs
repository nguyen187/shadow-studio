// The second opinion of talk-second.js, measured with real Claude through a running server (uses your quota):
//   node tests/content/second.mjs             lists the cases, asks nothing
//   ASK=http://localhost:8951 node tests/content/second.mjs [first] [last]     (ONLY=regex: some sentences, ALL=1: every answer)
// Each case: exercise, card, what was said, right or wrong. All are refused by the lists of the exercises. Labels were written before the first run.
import {createRequire} from 'node:module';
import {compare,scenarios,ms} from './lib.mjs';
const need=createRequire(import.meta.url),B=need('../../talk-burst.js'),P=need('../../talk-pattern.js'),D=need('../../talk-better.js'),{grade}=need('../../talk-logic.js'),{secondAsk,accepted,sameWho}=need('../../talk-second.js');
const phrases=B.phrases(scenarios()),R={
 past:'Chuyện đã xong thì động từ phải ở quá khứ: I went home.',plural:'Từ hai trở lên thì danh từ phải thêm -s: two books.',prep:'Sau listen phải có to: I listen to music.',art:'Danh từ đếm được số ít cần a hoặc an: I have a dog.',third:'Với he, she, it, động từ hiện tại thêm -s: She works here.'};
const DR={shop:{vi:'Hôm qua tôi đã đi mua sắm với mẹ.',rule:R.past,en:['I went shopping with my mom yesterday.'],wrong:'I go shopping with my mom yesterday.'},
 cook:{vi:'Tối qua cô ấy đã nấu bữa tối.',rule:R.past,en:['She cooked dinner last night.'],wrong:'She cook dinner last night.'},
 marry:{vi:'Họ đã cưới nhau năm ngoái.',rule:R.past,en:['They married last year.'],wrong:'They marry last year.'},
 answer:{vi:'Hôm qua anh ấy đã trả lời email của tôi.',rule:R.past,en:['He answered my email yesterday.'],wrong:'He answer my email yesterday.'},
 cats:{vi:'Chị tôi nuôi ba con mèo.',rule:R.plural,en:['My sister has three cats.'],wrong:'My sister has three cat.'},
 radio:{vi:'Tôi nghe đài mỗi sáng.',rule:R.prep,en:['I listen to the radio every morning.'],wrong:'I listen the radio every morning.'},
 car:{vi:'Anh trai tôi vừa mua một chiếc xe hơi.',rule:R.art,en:['My brother just bought a car.'],wrong:'My brother just bought car.'},
 bus:{vi:'Cô ấy đi làm bằng xe buýt.',rule:R.third,en:['She goes to work by bus.'],wrong:'She go to work by bus.'}};
const CASES=[
 // right, other words
 ['b','What do you recommend?','what do you suggest',1],['b',"I'm allergic to…","i have an allergy to peanuts",1],['b','Could I exchange it for a new one?','can i swap it for a new one',1],
 ['b',"It won't turn on.","it doesn't turn on",1],['b','How much is the rent?',"what's the rent",1],['b','Could you block it right away?','could you freeze it immediately',1],
 ['b','Is it far from here?','is it a long way from here',1],['b','My suitcase didn\'t come out.',"my suitcase never came out",1],['b','I work from home.','i work at home',1],
 ['b','Can you deliver it tomorrow?','could you bring it again tomorrow',1],['b',"I'll think about it.",'let me think about it',1],['b','What are the next steps?','what happens next',1],
 ['p','She needs help.|hỏi lại','does she need some help',1],
 ['p','Call me back.|lịch sự hơn','could you please give me a call back',1],['p','Give me the menu.|lịch sự hơn','may i please look at the menu',1],['p','Wait a minute.|lịch sự hơn','could you hold on a minute please',1],
 ['p','The bus is slow.|*','the bus is slower than the train is',1],['p','I met a friend.|số lượng: hai','i met two of my friends',1],
 ['p','He has called me.|*',"he still hasn't called me",1],
 ['d','shop','i went shopping with my mother yesterday',1],['d','cook','she made dinner last night',1],['d','cook','last night she prepared dinner',1],
 ['d','marry','they got married last year',1],['d','answer','he replied to my email yesterday',1],['d','answer','yesterday he wrote back to my email',1],['d','cats','my older sister owns three cats',1],
 ['d','radio','every morning i listen to the radio',1],['d','bus','she takes the bus to work',1],['d','bus','she gets to work by bus',1],
 // wrong: articles, plural, tense, agreement, auxiliaries, order, word for word, meaning, another change
 ['b',"I'd like a refund, please.",'i want get refund',0],['b','What do you recommend?','what you suggest',0],['b','Could I exchange it for a new one?','can i swap it for new one',0],['b','I bought this last week.','i buy this last week',0],
 ['b','I last used it yesterday.','last time i use it was yesterday',0],['b','Are there any side effects?','does it have any side effect',0],['b','Do you have anything for a cough?','do you have medicine for treat cough',0],['b','Is it far from here?','is it far',0],
 ['b','It happens almost every night.','almost night also like that',0],['b','I\'m staying for ten days.','i stay here ten day',0],['b','When could I move in?','when i can move in',0],['b','How long will it take?','how long does the flight took',0],
 ['b','It has a red ribbon on it.','it have a red ribbon',0],['b','Could you check where it is?','could you check where is it',0],
 ['p','She needs help.|hỏi lại','does she needs some help',0],['p','He bought a jacket.|*','what he bought',0],['p','He eats meat.|phủ định','he eats fish',0],['p','I read the news.|*','i reading the news now',0],
 ['p','The bus is slow.|*','the bus is more slow than the train',0],['p','Call me back.|lịch sự hơn','please call me back',0],['p','I met a friend.|số lượng: hai','i met two friend of mine',0],['p','Who is that man?|*','do you know who is that man',0],
 ['p','He swims well.|*','he can swims very well',0],['p','I know him.|*','i knew him since last year',0],['p',"There's a problem.|hỏi lại",'does it have a problem',0],
 ['d','shop','i went to shopping with my mom yesterday',0],['d','marry','they got marry last year',0],['d','marry','they were married with each other last year',0],['d','answer','he replied my email yesterday',0],['d','cook','last night she was cook dinner',0],
 ['d','cats','my sister is feeding three cat',0],['d','car','my brother just buy a new car',0],['d','bus','she takes bus to work',0],['d','radio','i hear radio every morning',0],['d','cook','she made dinner',0],
 ['p','I go now.|*','i should go now',0],['p','I need a pen.|*','i need one umbrella',0],['d','shop','i and my mom go shopping yesterday',0]];
const card=([k,id])=>{
  if(k==='b'){const p=phrases.find(p=>p.en===id);if(!p)throw new Error('no phrase '+id);return{kind:'burst',vi:p.vi,en:p.en,where:p.sc}}
  if(k==='d')return{kind:'drill',...DR[id]};
  const [base,cue]=id.split('|');for(const s of P.SKILLS)for(const x of s.list)if(x.base===base&&(cue==='*'||cue===x.cue))return{kind:'pat',...x,rule:s.rule};throw new Error('no sentence '+id)};
const listed=(c,said)=>c.kind==='burst'?B.judge(c.en,said).ok:c.kind==='pat'?P.judge(c.ans,said).ok:D.gradeAny(grade,compare,c,said).ok;
const all=CASES.map(x=>({c:card(x),said:x[2],right:!!x[3]})),bad=all.filter(x=>listed(x.c,x.said));
console.log(`${all.filter(x=>x.right).length} right, ${all.filter(x=>!x.right).length} wrong; already accepted by a list: ${bad.map(x=>x.said).join(' / ')||'none'}`);
if(!process.env.ASK||bad.length){for(const x of all)if(x.c.kind==='pat')console.log(x.c.base,'|',x.c.cue,'|',x.said,'|',x.right);process.exit()}
const todo=all.filter(x=>!process.env.ONLY||new RegExp(process.env.ONLY).test(x.said)).slice(+process.argv[2]||0,+process.argv[3]||undefined),times=[],out=[];let i=0;
await Promise.all([0,1,2].map(async()=>{while(i<todo.length){const x=todo[i++],{messages,format}=secondAsk(x.c,x.said),t=performance.now();
  try{const r=await fetch(process.env.ASK+'/api/talk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,format,temperature:0,...(process.env.CAREFUL?{careful:true}:{})})}),j=await r.json();if(j.engine!=='claude')throw new Error(j.error||j.engine);
    const took=performance.now()-t,yes=sameWho(x.c,x.said)&&accepted(j.text,x.said);times.push(took);out.push({...x,yes});if(yes!==x.right||process.env.ALL)console.log(yes===x.right?'ok  ':x.right?'REFUSED ':'ACCEPTED',Math.round(took),x.said,'<',x.c.cue||x.c.vi,'>',j.text)}
  catch(e){console.log('FAILED',x.said,e.message)}}}));
const R1=out.filter(x=>x.right),W=out.filter(x=>!x.right);
console.log(`right but refused ${R1.filter(x=>!x.yes).length}/${R1.length}; wrong but accepted ${W.filter(x=>x.yes).length}/${W.length}; ${ms(times)}; over 4 s: ${times.filter(t=>t>4000).length}`);
