/* node --test tests/talk/ : what the backup keeps, offers and restores */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path');
const L=require(path.join(process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),'talk-backup.js')),eq=assert.deepEqual,J=JSON.stringify;
const FULL={'studio:talkfix':J([{id:'a'},{id:'b'}]),'studio:talkhist':J({hotel:[{at:1},{at:2}],cafe:[{at:3}]}),'studio:talkday':J({20000:{talk:90}}),'studio2:abcdefghijk':J({raw:'0:01 hi',d:{1:90},s:{}}),'studio:rate':'1'};
/* like localStorage; full: how many characters fit */
const store=(o,full=1e9)=>{const m=new Map(Object.entries(o));return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>{m.delete(k)},
  setItem(k,v){let n=k.length+v.length;for(const [a,b] of m)if(a!==k)n+=a.length+b.length;if(n>full)throw new Error('QuotaExceededError');m.set(k,v)},all:()=>Object.fromEntries(m)}};

test('which keys are kept',()=>{
  for(const k of ['studio:talkfix','studio:tm:abc_-123','studio2:abc_-123','studio:rate','studio:talkpattern'])assert.ok(L.kept(k),k);
  for(const k of ['studio:dict3','studio:lv:abc','studio:talkopen','studio:bkid','other','studio:','studio3:a','xstudio:a','studio:a b','studio:<b>'])assert.ok(!L.kept(k),k)});
test('counts, also from damaged data',()=>{
  eq(L.sum(FULL),{fix:2,talks:3,min:2,videos:1,scored:1});eq(L.sum({}),{});
  for(const j of ['{','null','5','"x"','[null]','{"a":null}'])L.sum(Object.fromEntries(['talkfix','talkhist','talkday','talkburst','talkfast','talknew'].map(k=>['studio:'+k,j]).concat([['studio2:x',j]])));
  assert.ok(L.practised(L.sum({'studio:talknew':'[1]'})),'exercises added later count too');
  assert.ok(!L.practised(L.sum({'studio:talkmic':'{"at":1}','studio:talkcat':'"work"','studio:talkvoice':'"x"','studio:rate':'1'})));
  assert.ok(!L.practised(L.sum({'studio2:x':J({raw:'t',d:{},s:{}})})),'an opened video is no practice');assert.ok(L.worth(L.sum({'studio2:x':J({raw:'t'})})))});
test('choosing in Đổi câu và số is no practice, answering is',()=>{
  const s=v=>L.sum({'studio:talkpattern':J(v)});assert.ok(!L.practised(s({items:{},runs:[],pick:{g:'do',k:'',dir:'say'}})));
  assert.equal(s({items:{doq:{box:1,due:5,n:1}},runs:[],pick:{}}).drills,1);assert.equal(s({items:{doq:{box:1,due:5,n:1}},runs:[{at:1},{at:2}],pick:{}}).drills,2);assert.ok(L.practised(L.sum({'studio:talkredo':J({1:[{at:1,r:[1]}]})})));
  for(const k of ['studio:talkredo','studio:talkpattern','studio:talkvoice'])assert.ok(L.kept(k),k)});
test('texts',()=>{
  assert.equal(L.describe({fix:42,talks:18}),'42 câu sai, 18 cuộc');assert.equal(L.describe({videos:2}),'2 video có lời thoại');assert.equal(L.describe({}),'chưa có bài luyện nào');
  const n=new Date(2026,11,25,22,0).getTime();assert.equal(L.when(new Date(2026,11,25,21,4).getTime(),n),'lúc 21:04');assert.equal(L.when(new Date(2026,11,2,9,5).getTime(),n),'ngày 2/12 lúc 09:05');assert.equal(L.when(new Date(2025,11,25,9,5).getTime(),n),'ngày 25/12/2025 lúc 09:05')});
test('restoring takes only known keys with whole values',()=>{
  const doc=data=>({app:'shadow-studio',v:1,data});
  eq(L.clean(doc({...FULL,'studio:bkid':'"x"','studio:dict3':'{}','token':'"x"','studio:talkmine':'[{','studio:tail':5})),{data:FULL,bad:3});
  for(const bad of [null,5,'x',[],{},doc(null),doc([]),doc({}),doc({'studio:rate':'1'}),{...doc(FULL),app:'x'},{...doc(FULL),v:2}])assert.equal(L.clean(bad),null)});

const S=L.sum(FULL),A={id:'aaaaaaaa',sum:S},B={id:'bbbbbbbb',sum:S},EMPTY={id:'cccccccc',sum:{videos:1}};
test('what happens when the page opens',()=>{
  const d=x=>{const r=L.decide({s:{},id:null,browsers:[],...x});return[r.fork,r.offer.map(b=>b.id)]};
  eq(d({}),[true,[]],'a new learner');
  eq(d({browsers:[A,EMPTY,B]}),[true,[A.id,B.id]],'Safari deleted everything');
  eq(d({browsers:[A],id:B.id}),[false,[A.id]],'no answer yet, nothing practised');
  eq(d({browsers:[A,B],id:B.id,s:{fix:1},asked:true}),[false,[A.id]],'practised without answering: still offered, and saved apart');
  eq(d({browsers:[A],id:B.id,answered:true}),[false,[]],'said no');
  eq(d({browsers:[A,B],id:B.id,s:S}),[false,[]],'normal');
  eq(d({browsers:[A],s:S}),[true,[]],'first start after the update, or a second browser with its own data');
  eq(d({browsers:[A],id:A.id}),[true,[A.id]],'only the data is gone: a new id, so the backup is not overwritten');
  eq(d({browsers:[A],id:A.id,s:{videos:1},answered:true}),[true,[A.id]]);
  eq(d({browsers:[A],id:A.id,s:S,busy:'1',answered:true}),[true,[A.id]],'a restore stopped half-way')});
test('a closing page sends only what changed',()=>{
  const back=(a,{keys,size})=>{const o={...a};for(const k in keys){const c=keys[k];if(!c)delete o[k];else{const x=a[k]||'';o[k]=x.slice(0,c[0])+c[2]+x.slice(x.length-c[1])}}assert.equal(Object.values(o).join('').length,size);return o};
  const long=J(Array.from({length:3000},(_,i)=>'câu '+i));
  for(const [a,b] of [[{k:long},{k:'["mới",'+long.slice(1)}],[{k:'aa'},{k:'aaa'}],[{k:'aaa'},{k:'aa'}],[{k:'abab'},{k:'ab'}],[{k:'😀'},{k:'😁'}],[{k:'x',l:'y'},{l:'y',m:'z'}],[{k:''},{k:'q'}],[{},{}]])eq(back(a,L.changes(a,b)),b);
  assert.ok(J(L.changes({k:long},{k:'["mới",'+long.slice(1)})).length<100)});
test('putting values in place: all or nothing',()=>{
  const now={'studio:talkfix':'[1]','studio:lv:x':'z'.repeat(400),'studio:bkid':'me','other':'1','studio:tail':'2'};
  let s=store(now);assert.equal(L.swap(s,FULL),true);eq(s.all(),{'studio:lv:x':now['studio:lv:x'],'studio:bkid':'me',other:'1',...FULL});
  s=store(now,520);assert.equal(L.swap(s,FULL),true);eq(s.all(),{'studio:bkid':'me',other:'1',...FULL},'caches make room');
  const small={'studio:talkfix':'[1]','studio:bkid':'me'};s=store(small,60);assert.equal(L.swap(s,FULL),false);eq(s.all(),small)});
test('browser names',()=>{
  assert.equal(L.browser('Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'),'Safari');
  assert.equal(L.browser('Mozilla/5.0 AppleWebKit/537.36 Chrome/140.0 Safari/537.36'),'Chrome');assert.equal(L.browser('x Chrome/140.0 Safari/537.36 Edg/140'),'Edge')});
test('rounds of Bạn hỏi are kept and counted',()=>{assert.ok(L.kept('studio:talkask'));eq(L.sum({'studio:talkask':J({items:{gym:{n:2,at:1}},runs:[{at:1},{at:2}]})}),{drills:2})});
test('rounds of Nói vòng are kept and counted, a chosen level alone is not practice',()=>{assert.ok(L.kept('studio:talkround'));eq(L.sum({'studio:talkround':J({items:{key:{box:0,due:null}},runs:[{at:1},{at:2}],lv:2})}),{drills:2});eq(L.sum({'studio:talkround':J({items:{},runs:[],lv:2,cat:''})}),{})});
