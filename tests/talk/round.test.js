/* node --test tests/talk/ : "Nói vòng". PRINT=1 also prints the whole bank, to be read. */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path');
const ROOT=process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),R=require(path.join(ROOT,'talk-round.js')),eq=assert.deepEqual,by=id=>R.byId.get(id);
if(process.env.PRINT)for(const x of R.WORDS)console.log(`${x.lv} ${x.cat} | ${x.vi}${x.note?` (${x.note})`:''} = ${x.en} | right: ${x.ok.slice(1).join(', ')} | not to say: ${x.no.slice(1).join(', ')}\n   ${x.model}`);

test('the bank is complete and well formed',()=>{
  assert.ok(R.WORDS.length>=120);assert.equal(R.byId.size,R.WORDS.length);assert.equal(new Set(R.WORDS.map(x=>x.vi)).size,R.WORDS.length);
  for(const lv of [1,2,3])for(const [c] of R.CATS)assert.ok(R.pool(lv,c).length>=5,c+lv);
  for(const x of R.WORDS){assert.ok(R.isViet(x.vi)||/^[\p{L} ]+$/u.test(x.vi),x.vi);assert.ok(x.no.length>=1&&x.no.every(Boolean)&&x.ok.every(Boolean),x.id);assert.equal(new Set(x.ok).size,x.ok.length,x.id);
    assert.match(x.model,/^[A-Z][^{}…]*[.!?”]$/,x.id);assert.ok(!/ {2}|\.\./.test(x.model)&&x.model.split(' ').length<=28,x.id);assert.equal(R.leak(x,x.model),'',x.id+' in its own model');for(const g of x.ok)assert.ok(R.right(x,g),g)}});
test('a guess counts only when it is the same thing',()=>{
  const yes=(id,...l)=>l.forEach(g=>assert.ok(R.right(by(id),g),id+' <- '+g)),no=(id,...l)=>l.forEach(g=>assert.ok(!R.right(by(id),g),id+' <- '+g));
  yes('umbrella','an umbrella','Umbrellas','"umbrella"');yes('fridge','refrigerator','Fridge/freezer','a fridge (refrigerator)');yes('neighbor','neighbour','a next door neighbor');yes('chopsticks','a pair of chopsticks','chopstick');
  yes('exercise','working out','workouts','exercising');yes('sneeze','sneezing','to sneeze');yes('swim','swimming');yes('band-aid','Band Aid','bandaid');yes('tired','feeling tired','being tired');yes('relatives','relative');yes('coworker','co-worker','Colleague');yes('chef','cook');yes('borrow','borrowing');yes('jet lag','jet-lagged');yes('glasses','reading glasses');yes('twins','identical twins');yes('salary','monthly salary');
  no('umbrella','raincoat','','the',null);no('sleep','sleepy','bed');no('ice','ice cream','snow');no('key','keyboard','lock');no('knife','scissors');no('doctor','nurse');no('swim','swimming pool')});
test('saying the word or its family is noticed, ordinary words are not',()=>{
  const said=(id,s,w)=>assert.equal(R.leak(by(id),s),w,s);
  said('umbrella','it is an umbrella for rain','umbrella');said('umbrella','many um brellas','um brellas');said('homework','the teacher give home work','home work');said('hanger','I use it for hanging my shirt','hanging');said('teacher','he teaches english','teaches');said('lie','he is lying to me','lying');said('washing machine','it is a washing machine','washing machine');said('coworker','he is my co-worker','co worker');
  said('washing machine','a machine that washes clothes','');said('key','I open the door','');said('fever','my temperature is very high','');said('chef','he cooks in a restaurant','');said('salary','the company pay me money every month','');said('traffic jam','the traffic is very bad','');said('ice','it is nice and cold','');said('umbrella','','')});
test('the guesser gets the words of the learner and never the word',()=>{
  for(const x of R.WORDS){const q=R.guessAsk([{said:x.model,say:''}],[]);assert.equal(q.messages[1].content,'Learner: '+x.model);assert.equal(R.leak(x,q.messages[0].content),'',x.id+' is named in the prompt')}
  const one=R.guessAsk([{said:'a'}],[]).messages[0].content;assert.equal(one,R.guessAsk([{said:'b'}],[]).messages[0].content);assert.match(one,/leave guesses empty/);
  const q=R.guessAsk([{said:'it is  long',say:'Is it a snake?'},{said:'no you\nclimb it',say:'Is it a rope?'},{said:'it has steps',say:''}],['snake','rope']);
  assert.equal(q.messages[1].content,'Learner: it is long\nYou: Is it a snake?\nLearner: no you climb it\nYou: Is it a rope?\nLearner: it has steps\n(These guesses were wrong: snake, rope)');assert.match(q.messages[0].content,/always give your best guesses/)});
test('answers of the model are checked before use',()=>{
  const p=(g,say,w)=>R.pickGuess(JSON.stringify({fits:[],guesses:g,say}),w);
  for(const bad of ['nope','null','[]','{}','{"guesses":"key"}',null,5])assert.equal(R.pickGuess(bad),null);assert.equal(p([],''),null);assert.equal(p([],7),null);
  eq(p(['key','Key.','lock',3,'','door','x'],'Is it a key?'),{guesses:['key','lock','door'],say:'Is it a key?'});eq(p(['key'],''),{guesses:['key'],say:'Do you mean “key”?'});eq(p(['key'],'What is it for?').say,'Do you mean “key”?');
  eq(p(['snake','ladder'],'Is it a snake?',['snake']),{guesses:['ladder'],say:'Do you mean “ladder”?'});eq(p(['snake'],'Is it a snake?',['snake']),{guesses:[],say:'Can you tell me a little more?'});eq(p([],'Is it a snake?',['snake']).say,'Can you tell me a little more?')});
test('verdict: first, later, in the question, not at all',()=>{const v=(g,say='Hm?')=>R.verdict(by('ladder'),{guesses:g,say});
  assert.equal(v(['a ladder','stairs']),'ok');assert.equal(v(['stairs','rope','step ladder']),'near');assert.equal(v(['stairs']),'');assert.equal(v([],'Is it a ladder?'),'near');assert.equal(v([],'Is it big?'),'');assert.equal(v(['stairs'],'Is it stairs or a ladder?'),'')});
test('Vietnamese is not a description',()=>{assert.ok(R.isViet('cái để che mưa'));assert.ok(R.isViet('đồ'));assert.ok(!R.isViet('I drink it in a café'));assert.ok(!R.isViet('it’s big'))});
test('only words that were not understood come back',()=>{
  eq(R.after(null,'ok',false,100),{box:0,due:null});eq(R.after(null,'near',false,100),{box:1,due:101});const miss=R.after(null,'miss',false,100);eq(miss,{box:0,due:100});
  eq(R.after(miss,'ok',true,100),{box:1,due:101});eq(R.after(miss,'miss',true,100),{box:0,due:100});eq(R.after({box:1,due:101},'ok',false,101),{box:2,due:104});eq(R.after({box:2,due:104},'near',false,104),{box:1,due:105});eq(R.after({box:2,due:104},'ok',false,102),{box:2,due:104});eq(R.after({box:0,due:null},'miss',false,50),{box:0,due:50})});
test('a round: due words, then new ones, then the oldest',()=>{
  const items={ladder:{box:0,due:9,at:1},scar:{box:1,due:12,at:1},umbrella:{box:0,due:null,at:5}},ids=(o,r=()=>0.5)=>R.plan(items,{lv:1,cat:'home',...o},10,r).map(x=>x.id);
  eq(ids({}),['ladder','mirror','pillow','fridge','key']);const all=Object.fromEntries(R.pool(1,'home').map((x,i)=>[x.id,{box:0,due:null,at:9-i}]));eq(R.plan(all,{lv:1,cat:'home'},10).map(x=>x.id),R.pool(1,'home').map(x=>x.id).reverse().slice(0,5));
  for(const lv of [1,2,3]){const l=R.plan({},{lv,cat:''},10);assert.equal(new Set(l).size,5);assert.ok(l.every(x=>x.lv===lv))}});
test('damaged saved values are skipped',()=>{
  for(const v of [null,5,'x',[],{items:[],runs:{}},{items:null,lv:9,cat:'zz'}])eq(R.readSaved(v),{items:{},runs:[],lv:1,cat:''});
  const v=R.readSaved(JSON.parse('{"items":{"umbrella":{"box":99,"due":5},"mirror":{"due":"x"},"zz":{"box":1,"due":1},"key":null,"__proto__":{"box":1,"due":1},"pillow":{"due":null,"at":"x"}},"runs":[null,{"at":1,"react":"a"},{"at":2,"n":5,"ok":"x","react":1.5}],"lv":2,"cat":"food"}'));
  eq(v,{items:{umbrella:{box:6,due:5,at:0},pillow:{box:0,due:null,at:0}},runs:[{at:2,n:5,ok:0,near:0,react:1.5,help:0}],lv:2,cat:'food'});eq(R.dueWords(v.items,5).map(x=>x.id),['umbrella']);
  assert.equal(R.readSaved({runs:Array.from({length:99},(_,i)=>({at:i}))}).runs.length,60)});
