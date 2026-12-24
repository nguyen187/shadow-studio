/* node --test tests/talk/   (no dependencies) */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),L=require(path.join(ROOT,'talk-logic.js')),eq=assert.deepEqual;
/* compare() is inside index.html: take exactly that part of the page. */
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),from=html.indexOf('const ONES='),to=html.indexOf('/* ---------- transcript parsing');
assert.ok(from>0&&to>from,'compare() has moved inside index.html');
const compare=vm.runInNewContext('const esc=s=>s;'+html.slice(from,to)+';compare');

const cut=t=>{const out=[];let i=0;for(let n;(n=L.tSentence(t,i))>0;i=n)out.push(t.slice(i,n).trim());return[...out,t.slice(i)]};
test('sentences are cut only at real ends',()=>{
  eq(cut('Sure! A room is 90.50 dollars. Is that ok?'),['Sure!','A room is 90.50 dollars.','Is that ok?']);
  eq(cut('Hello, Mr. Lee. Dr. Patel is in.'),['Hello, Mr. Lee.','Dr. Patel is in.']);
  eq(cut('It opens at 9 a.m. on Monday. See you.'),['It opens at 9 a.m. on Monday.','See you.']);
  assert.equal(L.tSentence('Not finished yet.',0),-1)});   // the end counts once the next word starts
test('strip removes what must not be spoken',()=>{
  eq(L.tStrip('Emma: *smiles* **Sure** (nods), come in 😀'),'Sure , come in');
  eq(L.tStrip('Mr. Green: Hello there.'),'Hello there.');
  eq(L.tStrip('Sure. One thing: bring a coat.'),'Sure. One thing: bring a coat.')});
test('streaming never changes text that was already cut off as a sentence',()=>{
  for(const full of ['Mr. Green: Hi. *waves* Come in (slowly, please). Tea? **Yes** or no.','Sure. One thing: it is 5 p.m. now. Ok?']){
    let said=[],at=0,text='';for(let i=1;i<=full.length;i++){text=L.tStrip(L.tHold(full.slice(0,i)));assert.equal(text.slice(0,at),said.join(''));for(let n;(n=L.tSentence(text,at))>0;at=n)said.push(text.slice(at,n))}
    assert.ok(L.tStrip(full).startsWith(said.join('')))}});
test('hold keeps back open notes',()=>{eq(L.tHold('Hi (she smi'),'Hi ');eq(L.tHold('Hi *smi'),'Hi ');eq(L.tHold('Hi (x) you'),'Hi (x) you')});

test('end of turn: finished sentences wait briefly',()=>{
  for(const t of ['I would like a room for two nights','Yes','Yes please','No thank you','Where are you from','What is it for','What time is it','I think so','Yes I do','Yes it is','I like that','Can I pay by card','It works well','My name is Nam','two nights from Friday','What do you want','What would you like','No I am not','She is a doctor','I feel very well'])assert.equal(L.endWait(t),L.SHORT,t)});
test('end of turn: unfinished ones wait longer',()=>{
  for(const t of ['','I would like to','I want a room and','I stayed home because','This is my','I went to the','um','I want um','Well','Well, let me think','I need','I am from','I will pay with',"I'm","Yes, I'd","It's",'So','I think','My job is','How do I say','I want to book a','I was working on','I would like','I work as'])assert.equal(L.endWait(t),L.LONG,t)});

/* Plays a list of [ms, level] steps into Sound, one sample every 50 ms like the page. */
function run(steps,opt){const S=L.Sound(0,opt);let t=0;for(const [ms,q] of steps)for(const end=t+ms;t<end;)S.level(t+=50,q);S.now=t;return S}
const near=(a,b,d=100)=>assert.ok(Math.abs(a-b)<=d,`${a} is not near ${b}`);
test('onset is the start of the sound that became words',()=>{near(run([[2000,0.002],[600,0.1]]).words(2600,2),2000)});
test('a click, a cough and the echo tail are not the onset',()=>{
  near(run([[900,0.002],[80,0.3],[1000,0.002],[500,0.1]]).words(2480,1),2000);
  near(run([[500,0.002],[300,0.2],[1200,0.002],[500,0.1]]).words(2500,1),2000);
  near(run([[200,0.1],[1800,0.002],[500,0.1]]).words(2500,1),2000)});
test('a pause before the first recognised words keeps the real start',()=>{near(run([[1000,0.002],[500,0.1],[800,0.002],[300,0.1]]).words(2600,4),1000)});
test('words that come very quickly still belong to the only sound',()=>{near(run([[1000,0.002],[250,0.1]]).words(1250,3),1000)});
test('typing right before speaking is not the onset',()=>{const typing=Array.from({length:7},()=>[[50,0.2],[150,0.002]]).flat();
  near(run([[600,0.002],...typing,[600,0.1]]).words(2600,2),2000);near(run([[600,0.002],...typing,[1000,0.002],[600,0.1]]).words(3600,2),3000)});
test('a weak first syllable with a short gap after it is still the start',()=>{near(run([[1000,0.002],[50,0.1],[200,0.002],[600,0.1]]).words(2300,1),1000)});
test('"Yes…" recognised late, when the next part has already begun, keeps the real start',()=>{near(run([[1000,0.002],[350,0.1],[800,0.002],[350,0.1]]).words(2500,1),1000)});
test('steady room noise is not speech, speech over it is',()=>{const S=run([[3000,0.03]],{noise:0.03});assert.equal(S.loudAt,0);const R=run([[3000,0.03],[600,0.2]],{noise:0.03});near(R.words(3600,2),3000)});
test('no usable sound gives no time',()=>{assert.equal(run([[3000,0.001]]).words(3000,2),0);assert.equal(run([[1000,0.001],[60,0.2],[600,0.001]]).words(1660,1),0)});
test('a quiet voice counts after the microphone check',()=>{const cal=L.calibrate(0.0008,0.007);assert.equal(run([[1000,0.0008],[600,0.007]]).words(1600,2),0);near(run([[1000,0.0008],[600,0.007]],{cal}).words(1600,2),1000)});

test('fluency counts speech without the long pauses',()=>{
  const S=run([[1000,0.002],[2000,0.1],[1500,0.002],[2000,0.1],[1600,0.002]]);S.words(1700,2);const f=S.fluency(10,6500);near(f.ms,4000,200);assert.equal(f.pauses.length,1);near(f.pauses[0],1500);
  near(L.fluencySum([f,null,f]).wpm,150,8)});
test('noise after the last word is not speaking time',()=>{const S=run([[1000,0.002],[2000,0.1],[1500,0.002],[400,0.2]]);S.words(1700,2);const f=S.fluency(6,3300);near(f.ms,2000);assert.equal(f.pauses.length,0)});
test('fluency is left out when it was not measured',()=>{assert.equal(run([[2000,0.001]]).fluency(5,2000),null);assert.equal(L.fluencySum([null]),null);
  assert.equal(L.fluencySum([{words:4,ms:1500,pauses:[]}]).wpm,null);const S=run([[1000,0.002],[500,0.1]]);S.words(1500,1);assert.equal(S.fluency(12,1500),null)});

test('calibration sits between room and voice, or refuses',()=>{
  for(const [r,v] of [[0.001,0.05],[0.01,0.04],[0.0002,0.006],[0,0.1]]){const c=L.calibrate(r,v);assert.ok(c.thr>r&&c.thr<v,`${r} ${v} ${c.thr}`);assert.ok(r*c.ratio<v)}
  assert.equal(L.calibrate(0.02,0.03),null);assert.equal(L.calibrate(0,0),null)});

const ok=(b,w,s)=>L.grade(compare,b,w,s).ok;
test('grade needs the corrected words',()=>{
  assert.ok(ok("She doesn't like coffee.","she don't like coffee","she doesn't like coffee"));assert.ok(ok("She doesn't like coffee.","she don't like coffee",'she does not like coffee'));
  assert.ok(!ok("She doesn't like coffee in the early morning.","she don't like coffee in the early morning","she don't like coffee in the early morning"));
  assert.ok(ok('I agree with you.','I am agree with you','I agree with you'));assert.ok(!ok('I agree with you.','I am agree with you','I am agree with you'));
  assert.ok(!ok('I have worked here for three years.','I work here since three year','I have worked here'))});
test('review schedule',()=>{
  let c={box:0,due:100};const seen=[];for(let d=100,i=0;i<7;i++){c=L.schedule(c,true,false,d);seen.push(c.due-d);d=c.due}eq(seen,[1,3,7,16,35,60,60]);
  eq(L.schedule({box:4,due:100},false,false,100),{box:0,due:100});eq(L.schedule({box:0,due:100},true,true,100),{box:1,due:101});eq(L.schedule({box:3,due:120},true,false,100),{box:3,due:120})});
require('node:test')('sentences that only differ in spelling',()=>{const {sameSound:s}=require('../../talk-logic.js'),ok=require('node:assert/strict').equal;
  ok(s('A glass of wine, too.','a glass of wine to'),true);ok(s("They're here.",'there hear'),true);ok(s('I went home.','I go home'),false);ok(s('I want two rooms.','I want to room'),false);ok(s('I have two','I have'),false)});
require('node:test')('grade: an added auxiliary is another tense',()=>{const {grade}=require('../../talk-logic.js'),is=require('node:assert/strict').equal,html=require('fs').readFileSync(require('path').join(__dirname,'../../index.html'),'utf8'),cut=(a,b)=>{const i=html.indexOf(a);return html.slice(i,html.indexOf(b,i))};
  const compare=new Function(cut('const esc=s=>','\n')+'\n'+cut('/* ---------- text comparison','/* ---------- transcript parsing')+'\nreturn compare')(),g=(b,w,s)=>grade(compare,b,w,s).ok;
  is(g('She cooked dinner last night.','She cook dinner last night.','she has cooked dinner last night'),false);is(g('She cooked dinner last night.','She cook dinner last night.','she did cooked dinner last night'),false);
  is(g('She cooked dinner last night.','She cook dinner last night.','well she cooked dinner last night'),true);is(g("He's been here since Monday.",'He is here since Monday.','he has been here since monday'),true);is(g("I don't have time today.","I not have time today.",'i do not have time today'),true);is(g("I'll call you tomorrow.",'I call you tomorrow.','i will call you tomorrow'),true)});
