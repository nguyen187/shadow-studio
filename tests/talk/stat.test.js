/* node --test tests/talk/ : practice days, streak, comparison and what to do next */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path'),S=require(path.join(__dirname,'..','..','talk-stat.js')),eq=assert.deepEqual,D=864e5;
test('damaged saved days are skipped',()=>{for(const j of [null,5,'x',[],[1]])eq(S.readDays(j),{});eq(S.readDays({20000:{talk:5,x:9,fast:'a',book:-1},20001:null,20002:{},abc:{talk:1}}),{20000:{talk:5}})});
test('streak: today may still be empty, a short day does not count',()=>{const o=x=>({talk:x});
  assert.equal(S.streak({},100),0);assert.equal(S.streak({98:o(99),99:o(99)},100),2);assert.equal(S.streak({98:o(99),99:o(99),100:o(60)},100),3);assert.equal(S.streak({98:o(99),99:o(10)},100),0);assert.equal(S.streak({97:o(99),99:{fast:30,book:30}},100),1)});
test('weeks: each run in the right week, nothing measured is null',()=>{const now=1e12,w=S.weeks([{at:now-D,turns:4,bad:1,react:2,wpm:100},{at:now-2*D,turns:6,bad:0,react:null},{at:now-8*D,turns:5,bad:5,react:4},{at:now-20*D,turns:9,bad:9,react:9}],now);
  eq(w,{now:{n:2,turns:10,react:2,wpm:100,bad:0.1},old:{n:1,turns:5,react:4,wpm:null,bad:1}});eq(S.weeks([],now).now,{n:0,turns:0,react:null,wpm:null,bad:null})});
test('next talk: unfinished first, but not twice on one day, then new, then oldest',()=>{const g=[1,2,3],l=['a','b','c'].map(id=>({id,goals:g})),at=d=>d*D+D/2,t=S.dayOf(at(50));
  assert.equal(S.nextTalk(l,{},t).s.id,'a');assert.equal(S.nextTalk(l,{a:[{at:at(49),done:1}]},t).s.id,'a');assert.equal(S.nextTalk(l,{a:[{at:at(50),done:1}]},t).s.id,'b');
  assert.equal(S.nextTalk(l,{a:[{at:at(40),done:3}],b:[{at:at(30),done:3}],c:[{at:at(45),done:3}]},t).s.id,'b');assert.equal(S.nextTalk([],{},t),null)});
test('next talk: a situation missed twice in a row does not come back every day',()=>{const l=['a','b'].map(id=>({id,goals:[1,2,3]})),at=d=>d*D+D/2,t=S.dayOf(at(50));
  assert.equal(S.nextTalk(l,{a:[{at:at(48),done:1},{at:at(49),done:2}]},t).s.id,'b');assert.equal(S.nextTalk(l,{a:[{at:at(47),done:3},{at:at(49),done:2}]},t).s.id,'a')});
test('play again: the last conversation before today, once, only with corrections',()=>{const at=d=>d*D+D/2,t=S.dayOf(at(50)),talk=(d,better)=>({at:at(d),lines:[{text:'x',better}]});
  assert.equal(S.nextRedo([talk(50,'y'),talk(49,'y'),talk(48,'y')],{},t).at,at(49));assert.equal(S.nextRedo([talk(49,'y'),talk(48,'y')],{[at(49)]:[{}]},t),null);assert.equal(S.nextRedo([talk(49)],{},t),null);assert.equal(S.nextRedo([talk(40,'y')],{},t),null);assert.equal(S.nextRedo([],{},t),null)});
test('the plan of another day or a damaged one is not used',()=>{eq(S.readPlan({day:5,k:'ask',rev:['book','x']},5),{k:'ask',rev:['book']});for(const v of [null,3,{},{day:4,k:'ask',rev:[]},{day:5,k:'zz',rev:[]},{day:5,k:'ask'}])assert.equal(S.readPlan(v,5),null)});
test('reflex exercises take turns',()=>{const k=['burst','fast','retell'],o=x=>({[x]:90});assert.equal(S.nextReflex(k,{10:o('burst'),11:o('fast')},12),'retell');assert.equal(S.nextReflex(k,{9:o('retell'),10:o('burst'),11:o('fast')},12),'retell');assert.ok(k.includes(S.nextReflex(k,{},12)));assert.equal(S.nextReflex([],{},12),undefined)});
test('Bạn hỏi and Nói vòng count as practice',()=>eq(S.readDays({20000:{ask:70,round:9}}),{20000:{ask:70,round:9}}));
