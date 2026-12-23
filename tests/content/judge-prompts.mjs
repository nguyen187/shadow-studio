import {read} from './lib.mjs';
export const pasted=new Function(read('talk-local.js')+';return {tLocalJudge,tSafe}')();
// Goal check variants. `current` must stay equal to tJudge in talk.js.
const fmt=open=>{const props={};open.forEach(i=>props['g'+i]={type:'boolean'});return{type:'object',properties:props,required:Object.keys(props)}};
export const J={
 current:(s,open,said)=>({format:fmt(open),messages:[{role:'system',content:`These are all the lines one speaker (a ${s.me}) said, in broken English. For each goal answer true only if one of these lines clearly does it, otherwise false.\n`+open.map(i=>`g${i}: the speaker ${s.goals[i][1]}`).join('\n')},{role:'user',content:said.map(t=>'- '+t).join('\n')}]})};
const list=said=>said.map(t=>'- '+t).join('\n'),goals=(s,open)=>open.map(i=>`g${i}: the speaker ${s.goals[i][1]}`).join('\n');
const SYS='You check what a learner of English has already done in a conversation. The learner speaks broken English with missing words, wrong tenses and no punctuation, so go by what they mean, not by grammar. A question may have no question word order. For each goal answer true if any of the lines does it, even in simple or broken words. Answer false if no line does it. Greetings and small talk on other topics do not count.';
// two worked examples about goals that no scenario has
const EX=[['g0: the speaker asked about the size of the shirt\ng1: the speaker asked to try the shirt on','- hello i look for a blue shirt\n- have bigger one or not',{g0:true,g1:false}],
 ['g0: the speaker said what sport they like\ng1: the speaker said how often they play\ng2: the speaker invited the other person to play','- the weather is good today\n- i play football two time a week',{g0:true,g1:true,g2:false}],
 ['g0: the speaker offered to carry the box\ng1: the speaker asked where to put the box','- good morning\n- is it your first day',{g0:false,g1:false}],
 ['g0: the speaker offered to carry the box\ng1: the speaker asked where to put the box','- good morning\n- i take this for you\n- it put on the table here',{g0:true,g1:true}]];
const user=(g,l)=>`Goals:\n${g}\n\nLines:\n${l}`;
J.plain=(s,open,said)=>({format:fmt(open),messages:[{role:'system',content:SYS},{role:'user',content:user(goals(s,open),list(said))}]});
J.shots=(s,open,said)=>({format:fmt(open),messages:[{role:'system',content:SYS},...EX.flatMap(([g,l,a])=>[{role:'user',content:user(g,l)},{role:'assistant',content:JSON.stringify(a)}]),{role:'user',content:user(goals(s,open),list(said))}]});
// earlier lines were already checked: only the last three can bring something new
J.shots3=(s,open,said)=>J.shots(s,open,said.slice(-3));
// Name the goal of the newest line instead of one yes/no for each goal: gemma3 answers a row of booleans nearly all the same way.
const bools=(open,f)=>Object.fromEntries(open.map(i=>['g'+i,!!f(i)])),AB='ABC';
const letters=(s,open)=>open.map(i=>`${AB[i]}: the speaker ${s.goals[i][1]}`).join('\n')+'\nnone: something else, for example a greeting, small talk or another question';
const PICK='A learner of English speaks broken English: words are missing, tenses are wrong and questions have no question word order. Go by what they mean. Say which of the listed things the NEW line does. Most lines do only one thing or none. Do not guess: if the line is about something else, answer none.';
const PX=[['A: the speaker asked about the size of the shirt\nB: the speaker asked to try the shirt on\nnone: something else','have bigger one or not','A'],
 ['A: the speaker asked about the size of the shirt\nB: the speaker asked to try the shirt on\nnone: something else','this shop is very big','none'],
 ['A: the speaker said what sport they like\nB: the speaker said how often they play\nC: the speaker invited the other person to play\nnone: something else','two time a week','B'],
 ['B: the speaker said how often they play\nC: the speaker invited the other person to play\nnone: something else','i am tired after work','none'],
 ['B: the speaker said how often they play\nC: the speaker invited the other person to play\nnone: something else','you go play with me on sunday','C']];
const pu=(g,l,b)=>`${g}\n\n${b?'Before: '+b+'\n':''}NEW: ${l}`;
const pick=ctx=>(s,open,said)=>({format:{type:'object',properties:{does:{type:'string',enum:[...open.map(i=>AB[i]),'none']}},required:['does']},read:j=>bools(open,i=>j.does===AB[i]),
  messages:[{role:'system',content:PICK},...PX.flatMap(([g,l,a])=>[{role:'user',content:pu(g,l)},{role:'assistant',content:JSON.stringify({does:a})}]),{role:'user',content:pu(letters(s,open),said.at(-1),ctx&&said.slice(-1-ctx,-1).join(' / '))}]});
J.pick=pick(0);J.pickctx=pick(2);
// the learner's own words as proof; words that nobody said count as no
const nrm=x=>String(x).toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
J.quote=(s,open,said)=>({format:{type:'object',properties:Object.fromEntries(open.map(i=>['g'+i,{type:'string'}])),required:open.map(i=>'g'+i)},read:j=>{const all=said.map(nrm);return bools(open,i=>{const q=nrm(j['g'+i]);return q.length>3&&q!=='none'&&all.some(l=>l.includes(q))})},
  messages:[{role:'system',content:'A learner speaks broken English: go by what they mean. For each goal copy the one line that does it, word for word, or write none if no line does it. One line is normally the proof for only one goal.'},
   {role:'user',content:user('g0: the speaker said what sport they like\ng1: the speaker said how often they play\ng2: the speaker invited the other person to play','- the weather is good today\n- i like football very much')},{role:'assistant',content:'{"g0":"i like football very much","g1":"none","g2":"none"}'},
   {role:'user',content:user('g0: the speaker offered to carry the box\ng1: the speaker asked where to put the box','- good morning\n- i take this for you\n- it put on the table here')},{role:'assistant',content:'{"g0":"i take this for you","g1":"it put on the table here"}'},
   {role:'user',content:user(goals(s,open),list(said))}]});
// First say in good English what the new line means, then choose; all goals stay in the list, so a line about a finished goal has a place to go.
const OTHER='D: greeted, thanked or made small talk\nE: said or asked something else';
const all3=s=>s.goals.map((g,i)=>`${AB[i]}: ${g[1]}`).join('\n')+'\n'+OTHER;
const NX_A='A: asked about the size of the shirt\nB: asked to try the shirt on\nC: said which color they want\n'+OTHER,NX_B='A: said what sport they like\nB: said how often they play\nC: invited the other person to play\n'+OTHER;
const NX=[[NX_A,'have bigger one or not','They ask if there is a bigger size.','A'],[NX_A,'this shirt make from what','They ask what the shirt is made of.','E'],[NX_A,'this shop is very big','They say the shop is big.','D'],
 [NX_B,'two time a week','They say they do it twice a week.','B'],[NX_B,'i am tired after work','They say they are tired after work.','E'],[NX_B,'you go play with me on sunday','They invite the other person to play on Sunday.','C'],[NX_A,'i want put it on first ok','They ask to try it on.','B']];
const NS='A learner of English said the NEW line in a conversation. It is broken English: words are missing, tenses are wrong, and questions may have no question word order. First write in "means" what they want to say, in one short correct sentence. Then write in "does" the letter of what the line does. Use A, B or C only if the meaning really matches it. Lines on a similar topic that do something different are E.';
const NF={type:'object',properties:{means:{type:'string'},does:{type:'string',enum:['A','B','C','D','E']}},required:['means','does']};
J.means=(s,open,said)=>({format:NF,read:j=>bools(open,i=>j.does===AB[i]),messages:[{role:'system',content:NS},...NX.flatMap(([g,l,m,a])=>[{role:'user',content:`${g}\n\nNEW: ${l}`},{role:'assistant',content:JSON.stringify({means:m,does:a})}]),{role:'user',content:`${all3(s)}\n\nNEW: ${said.at(-1)}`}]});
// the same without the restatement
J.five=(s,open,said)=>({format:{type:'object',properties:{does:NF.properties.does},required:['does']},read:j=>bools(open,i=>j.does===AB[i]),messages:[{role:'system',content:NS.replace(/First write.*?sentence\. Then write/,'Write')},...NX.flatMap(([g,l,m,a])=>[{role:'user',content:`${g}\n\nNEW: ${l}`},{role:'assistant',content:JSON.stringify({does:a})}]),{role:'user',content:`${all3(s)}\n\nNEW: ${said.at(-1)}`}]});
// The version recommended for the local model: several letters allowed, the last n lines.
const MS='A learner of English talks in broken English: words are missing, tenses are wrong, and questions may have no question word order. Go by what they mean. List the letters of everything the NEW words do. Use A, B or C only if the meaning really matches it: something else on a similar topic is E.';
const MX=[[NX_A,'have bigger one or not',['A']],[NX_A,'this shirt make from what',['E']],[NX_A,'hello this shop is very big',['D']],[NX_B,'two time a week',['B']],[NX_B,'i am tired after work',['E']],[NX_B,'i like tennis you go play with me on sunday',['A','C']],[NX_A,'i want put it on first ok',['B']],[NX_A,'how much money is it',['E']]];
const multi=n=>(s,open,said)=>({format:{type:'object',properties:{does:{type:'array',items:{type:'string',enum:['A','B','C','D','E']}}},required:['does']},read:j=>bools(open,i=>j.does.includes(AB[i])),
  messages:[{role:'system',content:MS},...MX.flatMap(([g,l,a])=>[{role:'user',content:`${g}\n\nNEW: ${l}`},{role:'assistant',content:JSON.stringify({does:a})}]),{role:'user',content:`${all3(s)}\n\nNEW: ${said.slice(-n).join('. ')}`}]});
J.multi=multi(1);J.multi2=multi(2);
// "something else" comes first in the list
const ren={A:'C',B:'D',C:'E',D:'A',E:'B'},FO='A: greeted, thanked or made small talk\nB: said or asked something else, also about a similar topic\n';
const front=t=>FO+t.split('\n').slice(0,-2).map(x=>ren[x[0]]+x.slice(1)).join('\n');
const MS2='A learner of English talks in broken English: words are missing, tenses are wrong, and questions may have no question word order. Go by what they mean. List the letters of everything the NEW words do. Use C, D or E only if the meaning really matches it: something else on a similar topic is B.';
J.front=(s,open,said)=>({format:{type:'object',properties:{does:{type:'array',items:{type:'string',enum:['A','B','C','D','E']}}},required:['does']},read:j=>bools(open,i=>j.does.includes(ren[AB[i]])),
  messages:[{role:'system',content:MS2},...MX.flatMap(([g,l,a])=>[{role:'user',content:`${front(g)}\n\nNEW: ${l}`},{role:'assistant',content:JSON.stringify({does:a.map(x=>ren[x])})}]),{role:'user',content:`${front(all3(s))}\n\nNEW: ${said.at(-1)}`}]});
// The answer is the goal's own words, not a letter: letters pull gemma3 towards the second option.
const long=g=>g.replace(/, for example .*$/,''),cut=g=>g.replace(/,? (?:for example|or) .*$/,'').replace(/,.*$/,''),SM='greeted or made small talk',EL='something else';
const TT=n=>'A learner of English talks in broken English: words are missing, tenses are wrong, and questions may have no question word order. Go by what they mean. From the list, pick what the NEW words do'+(n?', one or more':'')+'. Pick a thing only if the meaning really matches it: something else on a similar topic is "something else".';
const TA=['asked about the size of the shirt','asked to try the shirt on','said which color they want'],TB=['said what sport they like, for example tennis','said how often they play, for example every week','invited the other person to play'];
const TX=[[TA,'have bigger one or not',[0]],[TA,'this shirt make from what',[]],[TA,'hello this shop is very big',null],[TB,'two time a week',[1]],[TB,'i am tired after work',[]],[TB,'i like tennis you go play with me on sunday',[0,2]],[TA,'i want put it on first ok',[1]],[TA,'how much money is it',[]]];
const TX2=[...TX,[TB,'yes i know this place it is near my house',[]],[TA,'ok wait i think a little',null]];
const tl=gs=>gs.map(g=>'- '+g).join('\n')+`\n- ${SM}\n- ${EL}`;
const text=(n,TX,cut)=>(s,open,said)=>{const gs=s.goals.map(g=>g[1]),k=gs.map(cut);return{format:{type:'object',properties:{does:{type:'array',items:{type:'string',enum:[...k,SM,EL]}}},required:['does']},read:j=>bools(open,i=>j.does.includes(k[i])),
  messages:[{role:'system',content:TT(1)},...TX.flatMap(([g,l,a])=>[{role:'user',content:`${tl(g)}\n\nNEW: ${l}`},{role:'assistant',content:JSON.stringify({does:a?a.length?a.map(i=>cut(g[i])):[EL]:[SM]})}]),{role:'user',content:`${tl(gs)}\n\nNEW: ${said.slice(-n).join('. ')}`}]}};
J.text=text(1,TX,cut);J.text2=text(2,TX,cut);J.textS=text(1,TX2,cut);J.textL=text(1,TX,long);
// Recommended for gemma3: tick only what two differently built questions agree on. The second is asked only when the first one ticks something open.
export async function judge(name,s,open,said,askJson){
  const one=async(n,open)=>{const m=J[n](s,open,said),j=await askJson(m);return m.read?m.read(j):j};
  if(name==='paste'){const r=await pasted.tLocalJudge(s.goals,open,said.at(-1),(messages,x)=>askJson({messages,format:x.format}).then(JSON.stringify));return bools(open,i=>r.includes(i))}
  if(name!=='both')return one(name,open);
  const a=await one('textL',open),left=open.filter(i=>a['g'+i]);if(!left.length)return a;
  const b=await one('multi',left);return bools(open,i=>a['g'+i]&&b['g'+i])}
