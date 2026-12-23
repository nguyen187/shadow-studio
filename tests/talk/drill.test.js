/* node --test tests/talk/ */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),L=require(path.join(ROOT,'talk-logic.js')),eq=assert.deepEqual;
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),compare=vm.runInNewContext('const esc=s=>s;'+html.slice(html.indexOf('const ONES='),html.indexOf('/* ---------- transcript parsing'))+';compare');
const Q=['Do you cook?','Where do you live?','Why do you run?','When do you sleep?','What do you eat?'];
test('question list',()=>{
  eq(L.questionList(JSON.stringify({questions:Q})),Q);eq(L.questionList({questions:['1. Do you cook','do you COOK?','',null,'x '.repeat(90),...Q.slice(1)]}),['Do you cook?',...Q.slice(1)]);
  assert.equal(L.questionList({questions:[...Q,...Q.map(q=>'Now '+q)]}).length,8);
  for(const bad of ['nope','{}',null,{questions:'a'},{questions:Q.slice(1)}])assert.equal(L.questionList(bad),null)});
const said=['I go to work by bus','I am agree with you','I have two childs'],good=['I go to work by bus.','I agree with you.','I have two children.'],pack=a=>({answers:a}),pick=raw=>{const r=L.pickFixes(raw,said,compare);return[r.fixes.map(f=>f&&f.better),r.missing]};
test('corrections go to their own answers',()=>{
  eq(pick(JSON.stringify(pack(good.map((better,i)=>({n:i+1,better}))))),[[null,good[1],good[2]],0]);
  eq(pick(pack([{n:3,better:good[2]},{n:1,better:good[0]},{n:2,better:good[1]}])),[[null,good[1],good[2]],0])});   // any order
test('a wrong list never mixes answers up',()=>{
  eq(pick(pack([{n:1,better:good[1]},{n:2,better:good[2]}])),[[null,null,null],3]);            // shifted by one
  eq(pick(pack([{n:2,better:good[1]}])),[[null,good[1],null],2]);                              // too short
  eq(pick(pack([{n:2,better:good[1]},{n:2,better:'I agree.'},{n:3,better:' '},{n:9,better:'x'}])),[[null,null,null],3]);
  eq(pick(pack([{n:1,better:'What a lovely day!'}])),[[null,null,null],3]);eq(pick('broken'),[[null,null,null],3]);eq(pick(pack([null,{n:'2',better:good[1]}])),[[null,null,null],3])});
test('time target steps',()=>{
  assert.equal(L.startTarget([]),4);assert.equal(L.startTarget([9,9,2,2,2,3,3]),2.4);assert.equal(L.startTarget([0.3]),1);assert.equal(L.startTarget([20]),6);
  assert.equal(L.nextTarget(4,3),3.7);assert.equal(L.nextTarget(4,4),3.7);assert.equal(L.nextTarget(4,4.1),4.4);assert.equal(L.nextTarget(4,null),4);assert.equal(L.nextTarget(4,Infinity),4.4);
  assert.equal(L.nextTarget(1.1,0.5),1);assert.equal(L.nextTarget(1,0.5),1);assert.equal(L.nextTarget(1,2),1.1);assert.equal(L.nextTarget(6,9),6)});
