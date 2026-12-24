/* node --test tests/talk/ : playing a conversation again */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),R=require(path.join(ROOT,'talk-redo.js')),eq=assert.deepEqual;
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),compare=vm.runInNewContext('const esc=s=>s;'+html.slice(html.indexOf('const ONES='),html.indexOf('/* ---------- transcript parsing'))+';compare');
const judge=(b,w,s)=>R.judge(compare,b,w,s),oks=(b,w,s)=>{const j=judge(b,w,s);return j&&j.parts.map(p=>p.ok)};
const fl=(words,ms,pauses=[])=>({words,ms,pauses});
test('a saved conversation becomes turns; damaged lines are skipped',()=>{
  const s=R.script({lines:[{text:'Hi!'},{text:'What do you need?'},{me:true,text:'a room',react:2,better:'A room, please.',clip:{id:'a',from:0,to:9},fl:fl(2,900)},null,5,{text:7},{me:true,text:'  '},{me:true,text:'two night',react:'x',better:4,clip:{id:1},fl:{ms:0}},{text:'Bye!'}]});
  eq(s,{turns:[{ask:['Hi!','What do you need?'],text:'a room',better:'A room, please.',react:2,fl:fl(2,900),clip:{id:'a',from:0,to:9}},{ask:[],text:'two night',better:'',react:null,fl:null,clip:null}],tail:['Bye!']});
  for(const x of [null,{},{lines:5},{lines:[]},{lines:[{text:'Hi'}]}])assert.equal(R.script(x),null);
  assert.equal(R.script({lines:[{me:true,text:'hello'}]}).turns.length,1)});
test('reactions saved before the end of the voice was corrected get the missing 0.17 s, later ones stay',()=>{
  const l=[{text:'Hi!'},{me:true,text:'a room',react:2},{me:true,text:'typed',react:null}],at=x=>R.script({at:Date.parse(x),lines:l}).turns.map(t=>t.react);
  eq(at('2026-12-25T01:59:59+07:00'),[2.17,null]);eq(at('2026-12-25T02:00:00+07:00'),[2,null]);
  const old=R.before(R.script({at:Date.parse('2026-12-24T20:00:00+07:00'),lines:l}).turns,[]);assert.equal(R.sumUp(old,[{said:'x',react:1.95,hint:0,fl:null}]).change,-1);assert.equal(R.sumUp(old,[{said:'x',react:2,hint:0,fl:null}]).change,0)});
test('history: damaged data is skipped, size is limited, this conversation always stays',()=>{
  for(const v of [null,5,'x',[],{a:1},{5:3},{5:[null,{at:'x'}]}])eq(R.readRedo(v),{});
  eq(R.readRedo({5:[{at:1,r:[1,'x',-2],h:[1,7],f:[{ms:1}]}]}),{5:[{at:1,no:1,r:[1,null,null],h:[1,0,0],f:[null,null,null]}]});
  let v={};for(let i=1;i<=30;i++)v=R.addRound(v,1000+i,{at:i,no:1,r:[1],h:[0],f:[null]});assert.equal(Object.keys(v).length,R.TALKS);assert.ok(v[1030]&&!v[1010]);
  v=R.addRound(v,3,{at:9,no:1,r:[1],h:[0],f:[null]});assert.ok(v[3]&&Object.keys(v).length===R.TALKS);
  for(let i=2;i<=9;i++)v=R.addRound(v,3,{at:i,no:i,r:[i],h:[0],f:[null]});eq(v[3].map(x=>x.no),[4,5,6,7,8,9])});
test('a third round compares with the second, answer by answer; hinted or unmeasured ones with the time before',()=>{
  const t=[{react:3,fl:null},{react:3,fl:fl(5,2000)},{react:null,fl:null},{react:4,fl:null}],o=(r,h)=>({at:1,no:1,r,h,f:[null,null,null,null]});
  eq(R.before(t,[]).map(x=>x.r),[3,3,null,4]);eq(R.before(t,[o([2,2,2,null],[0,0,0,0]),o([1,1,null,9],[0,2,0,1])]).map(x=>x.r),[1,2,2,4]);eq(R.before(t,[])[1].f,fl(5,2000))});
test('averages use only answers measured both times and without a hint',()=>{
  const old=[{r:3,f:null},{r:2,f:null},{r:null,f:null},{r:5,f:null}],a=(react,hint=0)=>({said:'x',react,hint,fl:null});
  const u=R.sumUp(old,[a(2),a(1),a(9),a(1,1)]);eq([u.n,u.old,u.now,u.change],[2,2.5,1.5,-1]);assert.equal(u.speech,null);assert.equal(u.only,4);
  const z=R.sumUp(old,[a(null),undefined]);eq([z.n,z.old,z.now,z.change,z.only],[0,null,null,null,null]);
  const f=[{r:null,f:fl(10,5000,[1200])},{r:null,f:fl(50,1000)}],v=R.sumUp(f,[{said:'x',react:null,hint:0,fl:fl(12,5000)},{said:'x',react:null,hint:2,fl:fl(9,900)}]).speech;eq(v,{n:1,old:120,now:144,change:1,pauses:[1,0]});
  const s=R.sumUp([{r:null,f:fl(4,2000)}],[{said:'x',hint:0,fl:fl(4,1500)}]).speech;eq([s.old,s.now,s.change],[null,null,null])});
test('a difference the microphone cannot tell is no difference',()=>{eq([[2,1.85],[2,1.7],[2,2.4],[5,4.6],[5,4.4],[null,1],[1,null]].map(x=>R.change(...x)),[0,-1,1,0,-1,null,null])});
test('corrected places: right, the old mistake again, or nothing said',()=>{
  const go=['I went to the market yesterday.','I go to the market yesterday'];
  eq(oks(...go,'I went to the market yesterday'),[true]);eq(oks(...go,'yes I went to the market yesterday'),[true]);eq(oks(...go,'I go to the market yesterday'),[false]);
  eq(oks(...go,'well yesterday was a very busy day for me'),null);eq(oks(...go,"no I didn't"),null);eq(oks(...go,''),null);
  eq(oks(...go,'I walked to the market yesterday'),null);                           // neither the correction nor the mistake
  const the=["I'd like to see the doctor, please.","I'd like to see doctor please"];eq(oks(...the,"I'd like to see the doctor please"),[true]);eq(oks(...the,"I'd like to see doctor please"),[false]);eq(oks(...the,"I'd like to see a doctor please"),null);
  const to=['I go home at six.','I go to home at six'];eq(oks(...to,'I go home at 6'),[true]);eq(oks(...to,'I go to home at six'),[false]);
  const two=["She doesn't like the coffee.","she don't like coffee"];eq(oks(...two,"she doesn't like coffee"),[true,false]);eq(oks(...two,"she doesn't like the coffee"),[true,true]);
  eq(oks('I have worked here for three years.','I work here since three year','I have worked here for three years'),[true,true,true]);
  eq(oks('I went.','I go','I went'),[true]);eq(oks('I went.','I go','I go'),[false]);eq(oks('I went.','I go','I think so'),null);
  assert.equal(judge('Yes, please.','yes please','yes please'),null);assert.equal(judge('','x','x'),null)});
test('the whole answer: one old mistake makes it wrong, an unclear place leaves it open',()=>{
  const two=["She doesn't like the coffee.","she don't like coffee"];assert.equal(judge(...two,"she doesn't like the coffee").ok,true);assert.equal(judge(...two,"she doesn't like coffee").ok,false);assert.equal(judge(...two,"she doesn't like any coffee").ok,null)});
test('the first hint carries the meaning and never a corrected word',()=>{
  const k=(b,t)=>R.keyWords(b,t,compare);assert.equal(k('I went to the market yesterday.','I go to the market yesterday'),'market … yesterday');
  assert.equal(k('',"I'd like a table for two people tonight please"),'like … table … two … people');assert.equal(k('','yes please'),'');assert.equal(k('','it is on there'),'it is …');
  assert.equal(k('He does it.','he do it'),'He …');assert.equal(k('Does he do it?','he do it'),'')});
