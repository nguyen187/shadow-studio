/* node --test tests/talk/ : "Kể 3 lần", the parts that only compute */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),eq=assert.deepEqual;
const {stats,change,verdict,Watch,roundOver,readFeedback,saidIt,readTalks,noType,TOPICS,SETS}=require(path.join(ROOT,'talk-retell.js')),{Sound}=require(path.join(ROOT,'talk-logic.js'));
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),compare=vm.runInNewContext('const esc=s=>s;'+html.slice(html.indexOf('const ONES='),html.indexOf('/* ---------- transcript parsing'))+';compare');
const near=(a,b,d)=>assert.ok(Math.abs(a-b)<=d,`${a} is not near ${b}`),fl=(ms,...pauses)=>({words:0,ms,pauses});

test('numbers of a round',()=>{
  const said=Array(80).fill('word').join(' ');
  eq(stats(said,fl(40000,2000,3000)),{said,words:80,wpm:120,pauses:2,longest:3000,share:11,lost:false});
  assert.equal(stats('um I uh went, hmm home',fl(6000)).words,3);                                   // fillers do not make it faster
  const none=stats('I went home',null);eq([none.words,none.wpm,none.pauses,none.share],[3,null,null,null]);
  assert.equal(stats('I went home',fl(1500)).wpm,null)});                                            // under 4 s
test('a small difference is no difference',()=>{eq([change(100,104),change(100,106),change(100,90),change(null,90),change(100,null)],[0,6,-10,null,null])});
test('what is said about the three rounds',()=>{const s=(wpm,share=0,lost=false)=>({wpm,share,lost});
  eq(verdict([s(90),s(80),s(108)]),{kind:'up',pct:20,paused:false,lost:false});eq(verdict([s(90,5),s(95),s(108,20,true)]),{kind:'up',pct:20,paused:true,lost:true});
  assert.equal(verdict([s(100),s(150),s(102)]).kind,'same');assert.equal(verdict([s(100),s(150),s(80)]).kind,'down');
  eq(verdict([s(null),s(90),s(100)]),{kind:'none',miss:[1]});eq(verdict([s(null),s(null),s(null)]).miss,[1,3])});

test('the time is up, but the sentence may end',()=>{
  assert.ok(!roundOver(59900,60000,5000));assert.ok(!roundOver(60100,60000,300));assert.ok(roundOver(60100,60000,1200));assert.ok(roundOver(66000,60000,0))});
/* steps: [ms, sound, words per second] */
const follow=steps=>{const w=Watch();let t=0,n=0,x='';for(const [ms,loud,wps] of steps)for(const end=t+ms;t<end;){t+=50;n+=wps*0.05;x='w '.repeat(Math.floor(n)).trim();w.feed(t,x,loud)}return w};
test('sound without words is noticed',()=>{
  assert.ok(!follow([[30000,true,2]]).lost);assert.ok(!follow([[5000,true,2],[20000,false,0],[5000,true,2]]).lost);   // thinking is not a loss
  assert.ok(follow([[5000,true,2],[6000,true,0],[5000,true,2]]).lost);near(follow([[5000,true,2],[1500,false,0]]).quiet,1500,50)});
test('words that come late keep the turn open without any sound level',()=>{near(follow([[3000,false,2]]).quiet,0,500)});

/* A minute of speech: 250 ms syllables with short dips, long pauses, text that arrives 700 ms late in pieces, a recogniser that
   closes and opens again (the text stays). Speed and pauses must stay right to the end. */
test('fluency stays right for a minute of growing text',()=>{
  const S=Sound(0);let t=0,n=0,speech=0,onset=0,textAt=0;const parts=[[3000,0],[14000,1],[1800,0],[12000,1],[700,0],[16000,1],[2500,0],[9000,1]],late=[];
  for(const [ms,on] of parts){for(let i=0;i<ms;i+=50){t+=50;S.level(t,on&&i%300<250?0.08:0.002);if(on){speech+=50;if(speech%400===0)late.push(t+700)}
      const got=late.filter(x=>x<=t).length;if(got>n+3){if(!onset)onset=S.words(t,got);n=got;textAt=t}}}
  near(onset,3000,120);const f=S.fluency(late.length,textAt);near(f.ms,51700,900);assert.equal(f.pauses.length,2);near(stats('w '.repeat(late.length),f).wpm,late.length/51.7*60,4)});

const SAID='last weekend I go to visit my parents and we was very happy because my sister have a new baby then we eat dinner together';
const F=(fixes,phrases=[])=>JSON.stringify({fixes,phrases});
test('only corrections of words that were said',()=>{
  const a={said:'Last weekend, I go to visit my parents.',better:'Last weekend, I went to visit my parents.',why:'Quá khứ',vi:'Cuối tuần trước tôi về thăm bố mẹ.'},r=readFeedback(F([a]),SAID,compare);
  eq(r.fixes,[{...a,said:'last weekend I go to visit my parents'}]);
  const none=x=>eq(readFeedback(F([x]),SAID,compare).fixes,[]);
  none({said:'I am agree with you',better:'I agree with you'});none({said:'we eat dinner together',better:'We eat dinner together.'});none({said:'we eat dinner together',better:'What a lovely evening it is.'});none({said:'we eat dinner together',better:''});none(null);none({said:'weekend',better:'the weekend'});
  assert.equal(readFeedback(F([a,{...a,better:'Last weekend I visited my parents.'}]),SAID,compare).fixes.length,1);     // the same words twice
  for(const bad of ['nope','null','[]','{}',null,{fixes:'x'}])assert.equal(readFeedback(bad,SAID,compare),null)});
test('at most three corrections',()=>{const l=[['I go to visit','I went to visit'],['we was very happy','We were very happy'],['my sister have a new baby','My sister has a new baby'],['then we eat dinner together','Then we ate dinner together']].map(([said,better])=>({said,better}));
  eq(readFeedback(F(l),SAID,compare).fixes.map(x=>x.better),l.slice(0,3).map(x=>x.better))});
test('phrases are short, plain and new',()=>{const p=(en,vi='nghĩa')=>({en,vi}),g=l=>readFeedback(F([],l),SAID,compare).phrases.map(x=>x.en);
  eq(g([p('It turned out that'),p('It turned out that!'),p('very happy'),p('I felt ___ about it'),p('on top of that',''),p('à la carte'),p('What I liked most was')]),['It turned out that','What I liked most was']);
  assert.equal(g(['a b','c d','e f','g h'].map(x=>p(x))).length,3)});
test('used in a later round',()=>{assert.ok(saidIt('My sister has a new baby.','well my sister has a new baby and'));assert.ok(!saidIt('at last','that last day'));assert.ok(!saidIt('','x'))});

test('damaged data is skipped',()=>{const ok={at:2,id:'self',vi:'Giới thiệu',set:[60,45,30],wpm:[90,null,110]};
  eq(readTalks([ok,{...ok,at:1},null,3,{...ok,at:'x'},{...ok,wpm:[1]},{...ok,wpm:[90,'x',1]},{...ok,vi:''},{...ok,set:null}]).map(x=>x.at),[1,2]);for(const bad of [null,{},'x',5])eq(readTalks(bad),[])});
test('messages do not offer typing',()=>{const src=fs.readFileSync(path.join(ROOT,'talk.js'),'utf8').match(/'[^'\n]*[Gg]õ câu trả lời[^'\n]*'/g).map(x=>noType(x.slice(1,-1)));
  assert.ok(src.length>=8);for(const m of src)if(!/^Gõ/.test(m))assert.ok(!/gõ/i.test(m),m)});
test('topics and times',()=>{assert.equal(new Set(TOPICS.map(t=>t.id)).size,TOPICS.length);
  for(const t of TOPICS){assert.ok(t.vi&&t.group&&/^[A-Z][\x20-\x7e]+[.?]$/.test(t.en),t.id);assert.ok(t.qs.length>=3&&t.qs.length<=4&&t.qs.every(q=>/^[A-Z][\x20-\x7e]+\?$/.test(q)),t.id)}
  for(const s of Object.values(SETS))assert.ok(s[0]>s[1]&&s[1]>s[2])});

test('a word that only sounds like the right one is not a mistake',()=>{
  const {sameSound,pickFixes}=require(path.join(ROOT,'talk-logic.js')),raw={fixes:[{said:'the whether is hot',better:'The weather is hot.',why:'',vi:''},{said:'he go home',better:'He goes home.',why:'',vi:''}],phrases:[]};
  eq(readFeedback(raw,'the whether is hot and he go home',compare,sameSound).fixes.map(x=>x.better),['He goes home.']);
  const r=pickFixes({answers:[{n:1,better:'pho with beef'},{n:2,better:'I went there.'}]},['foe with beef','I go there'],compare);
  assert.equal(r.fixes[0],null);assert.equal(r.fixes[1].better,'I went there.');assert.equal(r.missing,0)});
