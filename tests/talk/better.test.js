/* node --test tests/talk/ */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),B=require(path.join(ROOT,'talk-better.js')),{grade,readFix}=require(path.join(ROOT,'talk-logic.js')),eq=assert.deepEqual;
const html=read('index.html'),compare=vm.runInNewContext('const esc=s=>s;'+html.slice(html.indexOf('const ONES='),html.indexOf('/* ---------- transcript parsing'))+';compare');
test('kinds of mistakes: only the list counts, and the prompt names the same list',()=>{
  assert.equal(B.typeOf('tense'),'tense');assert.equal(B.typeOf(' Word_Order. '),'word order');for(const x of ['spelling','',null,undefined,{},'natural','tense, article'])assert.equal(B.typeOf(x),'');
  const list=read('talk.js').match(/X\.fixWhy='.*there are several: ([^']*?)\.'/)[1].split(/, | or /);eq(list,B.TYPES.map(t=>t[0]))});
test('counts, also with old and damaged entries',()=>{
  const e=(id,type)=>({id,better:id,said:'x',type}),b=readFix([e('a','tense'),e('b','tense'),e('c','tense'),e('d','article'),e('e'),e('f','<b>'),e('g',7),e('h','natural'),e('i','natural'),e('j','natural'),e('k','other'),e('l','other'),e('m','other'),null,{}]);
  const c=B.typeCounts(b);eq(Object.fromEntries(c),{tense:3,article:1,'':3,natural:3,other:3});assert.equal(c[c.length-1][0],'');eq(B.often(b),[['tense',3]]);eq(B.typeCounts([]),[])});
test('Vietnamese or not',()=>{
  for(const x of ['Hôm qua tôi mua hai quyển sách.','Em trai tôi chơi game.','Anh ta không thích phở','Dùng "went" cho việc đã xong: I went home.'])assert.equal(B.isVi(x),true,x);
  for(const x of ['I bought two books','Do you like phở and bún bò with the family?','',null,'Yesterday the café was closed','123'])assert.equal(B.isVi(x),false,String(x));
  assert.equal(B.isEn('I had a café latte.'),true);assert.equal(B.isEn('Tôi đi làm'),false);assert.equal(B.isEn('123'),false)});
const msgs=[{role:'system',content:'s'},{role:'assistant',content:'Hi! What do you need?'},{role:'user',content:'a'},{role:'assistant',content:'Sure.'},{role:'user',content:'b'},{role:'user',content:'c'},{role:'user',content:'d'}];
const turns=[{said:'please give me one\nroom'},{said:'she go home',better:'She goes home.'},{said:'yes please'},{said:'how much is the price of it'}];
test('only sentences without a correction are asked about',()=>{
  const q=B.naturalAsk(msgs,turns);eq(q.cand.map(t=>t.said),[turns[0].said,turns[3].said]);
  assert.equal(q.messages[1].content,'Partner: Hi! What do you need?\nLearner [1]: please give me one room\nPartner: Sure.\nLearner: she go home\nLearner: yes please\nLearner [2]: how much is the price of it');
  assert.equal(B.naturalAsk(msgs,turns.map(t=>({...t,better:'x'}))),null);assert.equal(B.naturalAsk([],[]),null)});
const said=['please give me one room for two night','how much is the price of it','i want to go to the beach tomorrow'],note='Nghe lịch sự và tự nhiên hơn.',vi='Cái này bao nhiêu tiền?',it=(n,better,o)=>({n,said:said[n-1],better,note,vi,...o}),pick=l=>B.pickNatural(JSON.stringify({turns:l}),said,compare).map(x=>[x.i,x.better]);
test('natural versions go to their own sentence',()=>{
  eq(pick([it(2,'How much is it?'),it(1,"I'd like a room for two nights, please.")]),[[1,'How much is it?'],[0,"I'd like a room for two nights, please."]]);
  eq(pick([]),[]);eq(B.pickNatural('nope',said,compare),[]);eq(B.pickNatural({turns:[null,3,{}]},said,compare),[]);
  eq(pick([it(1,'How much is it?',{said:said[1]})]),[]);                       // the number and the copy disagree
  eq(pick([it(2,'I want to go to the beach tomorrow')]),[]);                  // the version belongs to another sentence
  eq(pick([it(2,'How much is it?'),it(2,'What does it cost?')]),[]);          // twice the same number
  eq(pick([{...it(1,'Hi there'),n:9},{...it(1,'Hi there'),n:'1'}]),[]);
  eq(pick([it(3,'I want to go to the beach tomorrow.'),it(2,' '),it(1,'Cho tôi một phòng'),it(2,'word '.repeat(40))]),[]);  // no change, empty, Vietnamese, far too long
  const r=B.pickNatural({turns:[it(2,'How much is it?',{note:'It is shorter',vi:'How much is it?'})]},said,compare)[0];eq([r.note,r.vi],['',''])});
const mine=[{said:'yesterday i go home',better:'Yesterday I went home.'}],rule='Việc đã xong thì dùng quá khứ: I went home.',D=(vi,en,wrong)=>({vi,en,wrong});
const items=[D('Hôm qua tôi mua hai cái áo.',['I bought two shirts yesterday.','Yesterday I bought two shirts.'],'I buy two shirts yesterday.'),D('Tối qua cô ấy gọi cho tôi.',['She called me last night.'],'She call me last night.'),D('Tuần trước chúng tôi ăn phở.',['We ate noodles last week.'],'We eat noodles last week.'),D('Sáng nay anh ấy dậy muộn.',['He got up late this morning.'],'He get up late this morning.')];
test('drill sentences are checked',()=>{
  assert.ok(!B.drillAsk('tense',mine).messages[0].content.includes('again'));assert.ok(B.drillAsk('tense',mine,['I was home.']).messages[0].content.includes('again: ["I was home."]'));
  const p=l=>B.pickDrill(JSON.stringify({rule,items:l}),mine,compare);assert.equal(p(items).items.length,4);assert.equal(p(items).rule,rule);assert.ok(B.pickDrill({rule:'Khi đã xong thì dùng quá khứ, ví dụ: She was tired when they called from the shop.',items},mine,compare));
  assert.equal(p(items.slice(1)),null);assert.equal(B.pickDrill({rule:'Use the past.',items},mine,compare),null);for(const x of ['no',null,{},{rule},{rule,items:'a'}])assert.equal(B.pickDrill(x,mine,compare),null);
  const n=l=>(p([...items,...l])||{items:[]}).items.length;
  assert.equal(n([D('I am at home',['I was home.'],'')]),4);assert.equal(n([D('Hôm qua tôi về nhà.',['yesterday I went home'],'')]),4);assert.equal(n([D('Hôm qua tôi mua hai cái áo.',['I got two shirts.'],'')]),4);
  assert.equal(n([D('Hôm qua tôi ở nhà.',[],''),D('Hôm qua tôi ở nhà.',['  ','Tôi ở nhà'],''),null]),4);
  const last=p([...items,D('Tôi đã ở nhà hôm qua.',['I was at home yesterday.','I was at home yesterday','','I stayed home yesterday.','I was home yesterday.','I was in yesterday.'],'I was at home yesterday')]).items[4];
  eq(last.en,['I was at home yesterday.','I stayed home yesterday.','I was home yesterday.']);assert.equal(last.wrong,'')});
test('grading accepts every right version and never the typical mistake',()=>{
  const g=s=>{const r=B.gradeAny(grade,compare,items[0],s);return[r.ok,r.en]};
  eq(g('i bought two shirts yesterday'),[true,items[0].en[0]]);eq(g('yesterday i bought two shirts'),[true,items[0].en[1]]);
  assert.equal(g('i buy two shirts yesterday')[0],false);assert.equal(g('yesterday i buy two shirts')[0],false);assert.equal(g('hello')[0],false);
  const bare={...items[0],wrong:''};assert.equal(B.gradeAny(grade,compare,bare,'i bought two shirts yesterday').ok,true);assert.equal(B.gradeAny(grade,compare,bare,'i bought two shirt yesterday').ok,false)});
