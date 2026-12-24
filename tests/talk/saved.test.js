/* node --test tests/talk/ : saved values of the wrong shape must not break the tab */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path');
const L=require(path.join(process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),'talk-logic.js')),eq=assert.deepEqual;
const JUNK=[null,undefined,5,'x',true,[],{},[null],[1,'a',[]],{a:null},{a:[null]},{a:'x'}];
test('junk gives an empty value, never an error',()=>{for(const j of JUNK){eq(L.readRuns(j),[]);eq(L.readHist(j),{});eq(L.readFix(j),[]);eq(L.readMine(j),[]);assert.equal(L.readOpen(j),null)}});
test('good entries survive next to bad ones',()=>{
  eq(L.readHist({hotel:[null,{at:1,react:2},{at:2,react:'a'},{at:3}],de:'x'}),{hotel:[{at:1,react:2},{at:3}]});
  eq(L.readRuns([null,{at:1,react:null,qs:['a',3]}]),[{at:1,react:null,qs:['a']}]);
  const f={id:'a',better:'A b.',said:'a',box:2,due:9,why:'',vi:'v'};eq(L.readFix([f,{id:'b'},{...f,id:'c',box:'x',due:null}]),[f,{...f,id:'c',box:0,due:0}]);
  const m={id:'m',who:'w',where:'h',vi:'',goals:['g',' ']};eq(L.readMine([{id:'x',who:'a',where:'b'},{...m,en:['one','two']},{...m,en:['one']}]),[{...m,goals:['g']},{...m,goals:['g'],en:['one']}]);
  eq(L.skipped([f,null,{id:'b'}],L.isFix),[null,{id:'b'}]);eq(L.skipped({},L.isFix),[])});
test('an unfinished conversation is whole or not offered',()=>{
  const o={at:1,sc:{id:'a',vi:'b',role:'c',me:'d',goals:[['g','said g']]},msgs:[{role:'system',content:'s'},{role:'assistant',content:'hi'},{role:'user',content:'yo'},{role:'assistant',content:'ok'}],turns:[{said:'yo',react:1}],done:[true]};
  const r=L.readOpen(o);eq([r.done,r.touched,r.target,r.retry],[[true],[],0,null]);eq(L.readOpen({...o,draft:'old'}).retry,{said:'old'});eq(L.readOpen({...o,retry:{said:'x',react:2}}).retry.react,2);
  for(const bad of [{turns:undefined},{turns:[]},{turns:[{}]},{msgs:o.msgs.slice(0,3)},{msgs:o.msgs.slice(1)},{sc:{...o.sc,goals:undefined}},{sc:{...o.sc,goals:[]}},{sc:null},{at:'x'}])assert.equal(L.readOpen({...o,...bad}),null,JSON.stringify(bad))});
test('an ended conversation keeps the last sentence, though nobody answered it',()=>{
  const o={at:1,sc:{id:'a',vi:'b',role:'c',me:'d',goals:[['g','said g']]},msgs:[{role:'system',content:'s'},{role:'assistant',content:'hi'},{role:'user',content:'yo'}],turns:[{said:'yo',react:1}],done:[false]};
  assert.equal(L.readOpen(o),null);const r=L.readOpen({...o,over:true});eq([r.over,r.turns.length],[true,1])});
test('own situations: notes and phrases are kept only when usable, a draft only when whole',()=>{
  const m={id:'m',who:'w',where:'h',vi:'',goals:['g']},p=['Could I…','Tôi có thể…'];
  eq(L.readMine([{...m,notes:'cv',ph:[p,['x'],null,p]},{...m,notes:5,ph:'a'}]),[{...m,notes:'cv',ph:[p]},m]);
  const d={vi:' Xin  nghỉ ',who:'sếp',where:'văn phòng',goals:['xin nghỉ','',3]};
  eq(L.draftMine(JSON.stringify(d)),{vi:'Xin nghỉ',who:'sếp',where:'văn phòng',goals:['xin nghỉ']});
  for(const bad of [null,'x','[]',{...d,who:''},{...d,goals:[]},{...d,goals:'a'}])assert.equal(L.draftMine(bad),null)});
