const test=require('node:test'),assert=require('node:assert/strict'),path=require('path');
const H=require(path.join(process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),'talk-help.js')),eq=assert.deepEqual;
const list=t=>H.words(t).map(w=>w.t);
test('words of a line: short forms, hyphens, numbers and punctuation',()=>{
  eq(list("I’ll check-in at 7:30, OK? It's $12.50—don't worry…"),['I’ll','check-in','at','7:30','OK','It\'s','12.50','don\'t','worry']);
  eq(list('"Hi," the guests\' bags.'),['Hi','the','guests','bags']);eq(list('… ?!'),[]);
  const t='No, thanks.';eq(H.wordAt(t,4).t,'thanks');eq(H.wordAt(t,3),null);eq(H.wordAt(t,10).t,'thanks');eq(H.wordAt(t,11),null)});
test('the sentence around a word',()=>{
  const t='Hi there! Your bill is 20 dollars. Card or cash?';eq(H.sentenceAt(t,0),'Hi there!');eq(H.sentenceAt(t,15),'Your bill is 20 dollars.');eq(H.sentenceAt(t,t.length-2),'Card or cash?');
  assert(H.sentenceAt('word '.repeat(100)+'target '+'word '.repeat(100),503).includes('target'))});
test('capital letters inside a sentence look like a name',()=>{
  const n=(t,w)=>H.nameLike(t,H.words(t).find(x=>x.t===w));
  assert(n('Can I talk to Mark?','Mark'));assert(!n('Mark it, please.','Mark'));assert(!n('Good. Bill it.','Bill'));assert(!n('See you on Monday.','Monday'));assert(!n("Well, I'll go.","I'll"));assert(!n('We use SQL here.','SQL'))});
test('known words: everyday meaning first, base forms, short forms, numbers',()=>{
  eq(H.known('bill').defs[0].d,'hoá đơn (số tiền phải trả)');eq(H.known('booked').base,'book');assert(H.known('booked').defs.every(d=>d.pos==='động từ'));eq(H.known('bills').base,'bill');eq(H.known('cancelled').base,'cancel');
  eq(['hoping','hopping','dropped','staying','used','kept'].map(w=>H.known(w).base),['hope','hop','drop','stay',undefined,'keep']);eq(H.known('seated'),null);assert(H.known('7:30').num);assert(H.known("should've").func);eq(H.known('zebra'),null);eq(H.known('evening').base,undefined);eq(H.known('news').base,undefined)});
test('every entry of the list is complete',()=>{
  for(const [w,g] of H.GLOSS){assert.match(g.ipa,/^\/[^/]+\/$/,w);assert(g.defs.length>=1&&g.defs.length<=3,w);for(const d of g.defs)assert(d.d.length>1,w)}});
test('dictionary meanings: at most 3, likely part of speech first, no rare ones',()=>{
  const D=[{pos:'danh từ',d:'a'},{pos:'danh từ',d:'b'},{pos:'danh từ',d:'c'},{pos:'động từ',d:'(từ cổ) x'},{pos:'động từ',d:'y'},{pos:'động từ',d:'z'}],d=(w)=>H.senses(D,w).map(x=>x.d);
  eq(d([]),['a','b','y']);eq(d(['động từ']),['y','z','a']);eq(H.senses(null),[]);eq(H.senses([{d:3},null]),[]);
  eq(H.guessPos('I want to update',10),['động từ']);eq(H.guessPos('the update',4)[0],'danh từ');eq(H.guessPos('Update',0),[]);
  eq(H.goodIpa('/.ˌlaɪn/'),'');eq(H.goodIpa('/ɡeɪt/'),'/ɡeɪt/');eq(H.goodIpa(undefined),'')});
test('recall: the gap and the answer',()=>{
  eq(H.gap('Check the check, please.','check'),'____ the ____, please.');eq(H.gap('Paycheck day','check'),'');
  assert(H.recalled('check-in','check in'));assert(H.recalled('check-in','checkin'));assert(H.recalled('bill','The bill, please'));assert(H.recalled('two','2'));assert(!H.recalled('bill','billing'));assert(!H.recalled('suggestions','suggestion'));assert(!H.recalled('bill',''));assert(H.recalled("don't",'Don’t'))});
test('a phrase is found in another form',()=>{
  eq(H.gap('What time are you checking out tomorrow?','check out'),'What time are you ____ ____ tomorrow?');eq(H.gap('Check it.','check out'),'');
  assert(H.recalled('check out',"I'm checking out"));assert(H.recalled('check out','check out'));assert(!H.recalled('check out','check in'));assert(!H.recalled('check out','check'))});
test('answers of the model are checked',()=>{
  eq(H.readSense('{"vi":"trả phòng","phrase":"check out"}','out','I am checking out now.'),{vi:'trả phòng',phrase:'check out'});
  eq(H.readSense({vi:'trả phòng',phrase:'look after'},'out','I am checking out now.').phrase,'');eq(H.readSense('{"vi":""}','a','a'),null);eq(H.readSense('no','a','a'),null);eq(H.readSense({vi:'Bill'},'bill','x'),null);
  eq(H.readVi('{"vi":" Xin  chào "}','Hello there'),'Xin chào');eq(H.readVi({vi:'hello there!'},'Hello there'),'');eq(H.readVi('x','Hi'),'')});
test('saved words survive damaged data and stay limited',()=>{
  eq(H.readWords('x'),[]);eq(H.readWords([null,3,{w:''},{w:'a',due:'q',box:-2,vi:5},{w:'a'}]),[{w:'a',ipa:'',vi:'',s:'',at:0,box:0,due:0}]);
  let l=H.readWords(Array.from({length:400},(_,i)=>({w:'w'+i,vi:'n',box:2,due:99})));eq(l.length,H.MAX);
  l=H.addWord(l,{w:'w5',vi:'',s:'New w5.',at:7},10);eq(l.length,H.MAX);eq(l[0],{w:'w5',ipa:'',vi:'n',s:'New w5.',at:7,box:0,due:10})});
