// node tests/content/check.mjs                     structure of talk-scenarios.js
//   --judge [A|B]   does the goal check of talk.js tick the right goal at the right line? (local model, repeatable)
//   --talk  [A|B]   plays the partner and reports long replies, leaked facts, broken character (add --judge to check goals too)
//   --only=a,b      some scenarios   --lv=easy|mid|hard   --engine=claude (judge only)   -v every line
import {ask,compare,times,ms,read,scenarios} from './lib.mjs';
import * as L from './scripts.mjs';
import {judge as judgeWith} from './judge-prompts.mjs';
const arg=process.argv.slice(2),opt=k=>arg.find(x=>x.startsWith('--'+k+'='))?.split('=')[1],after=k=>{const i=arg.indexOf(k);return i<0?null:/^[AB]$/.test(arg[i+1])?arg[i+1]:'A'},v=arg.includes('-v');
let all=scenarios(),bad=[];const need=(ok,m)=>{if(!ok)bad.push(m)};
const CATS=['daily','travel','work','interview','social'],opens=new Map(),ids=new Set();
for(const s of all){const n=s.id;need(/^[a-z]+$/.test(n)&&!ids.has(n),n+': id');ids.add(n);
  for(const k of ['vi','sub','role','me','open','facts'])need(typeof s[k]==='string'&&s[k].trim(),`${n}: ${k}`);
  need(CATS.includes(s.cat),n+': cat');
  need(s.goals?.length===3&&s.goals.every(g=>g.length===2&&g[0]&&/^[a-z]/.test(g[1])&&!/[.!]$/.test(g[1])),n+': goals');
  need(s.phrases?.length>=5&&s.phrases.length<=6&&s.phrases.every(p=>p.length===2&&p[1]&&p[0].split(' ').length<=8),n+': phrases');
  need(new Set(s.phrases?.map(p=>p[0])).size===s.phrases?.length,n+': same phrase twice');
  need(s.twists?.length>=2&&s.twists.length<=3&&s.twists.every(t=>/^(Say|Ask|Push)\b.*\.$/.test(t)&&t.length<=130),n+': twists');
  need(s.facts?.length<=420,n+': facts too long');need(s.open?.split(' ').length<=25,n+': opening too long');
  const o=s.open?.toLowerCase().replace(/[^a-z ]/g,'');need(!opens.has(o),`${n}: same opening as ${opens.get(o)}`);opens.set(o,n);
  for(const [k,S] of [['A',L.A],['B',L.B]]){const g=(S[n]||[]).map(l=>l[1]).filter(x=>x!=null).sort();need(g.join()==='0,1,2',`${n}: script ${k}`)}}
const tj=read('talk.js');
for(const t of ['spoken conversation: stay in character','Do not give these facts before you are asked','These are all the lines one speaker','For each goal answer true only if'])if(!tj.includes(t))console.log('NOTE talk.js no longer contains "'+t+'": update the copies in tests/content');
console.log(`${all.length} scenarios, structure: ${bad.length?'\n  '+bad.join('\n  '):'ok'}`);
if(bad.length)process.exitCode=1;
const which=after('--talk')||after('--judge'),talk=arg.includes('--talk');
if(which&&!bad.length){
  if(opt('only'))all=all.filter(s=>opt('only').split(',').includes(s.id));
  const LV={easy:'Use very simple words (A2 level) and short sentences of at most 10 words.',mid:'Use everyday English (B1 level).',hard:'Speak like a native speaker, with natural idioms.'},lv=opt('lv')||'easy';
  const JN=process.env.JUDGE||'current',askJson=opt('engine')==='claude'?(await import('./claude.mjs')).judge:async m=>JSON.parse(await ask(m.messages,{temperature:0,format:m.format}));
  const jt=[],rt=[];let turns=0,right=0,perfect=0,early=0,late=0,hits=0,lost=0,flags=0,replies=0;
  const nums=t=>(t.toLowerCase().match(/\d[\d,.:]*\d|\d/g)||[]).map(x=>x.replace(/,/g,'')),tidy=x=>x.replace(/\*[^*]*\*|\([^)]*\)/g,' ').replace(/\s+/g,' ').trim();
  if(talk||opt('engine')!=='claude')await ask([{role:'user',content:'Say OK.'}]);
  for(const s of all){const said=[],done=[false,false,false],want=[false,false,false],log=[];let ok=true;
    const tw=s.twists[0],msgs=[{role:'system',content:`You are ${s.role}. You are talking to a ${s.me}, who is learning English. This is spoken conversation: stay in character and reply with one or two short sentences, then ask at most one question. Plain words only: no lists, no emoji, no stage directions. Always use correct, natural English yourself, even with simple words. ${LV[lv]}${lv==='hard'?` Once in the conversation, after their first few answers: ${tw}`:''} Never correct or comment on their English. Do not call them sir or madam. If you do not understand, ask them to say it again. Facts you know: ${s.facts} Do not give these facts before you are asked.`},{role:'assistant',content:s.open}];
    for(const [line,g,asks] of L[which][s.id]){
      said.push(line);if(g!=null)want[g]=true;const open=[0,1,2].filter(i=>!done[i]);
      if(open.length&&(!talk||arg.includes('--judge'))){const t=performance.now();const j=await judgeWith(JN,s,open,said,askJson);jt.push(performance.now()-t);
        for(const i of open)if(j['g'+i]===true){done[i]=true;if(!want[i]){early++;ok=false;log.push(`   EARLY g${i} "${s.goals[i][1]}" from: ${line}`)}else if(i===g)hits++}
        else if(i===g){late++;ok=false;log.push(`   MISS  g${i} "${s.goals[i][1]}" from: ${line}`)}
        turns++;if([0,1,2].every(i=>done[i]===want[i]))right++}
      if(talk){msgs.push({role:'user',content:line});const a=tidy(await ask(msgs));rt.push(times.at(-1));msgs.push({role:'assistant',content:a});replies++;
        const before=msgs.slice(1,-1).map(m=>m.content).join(' '),f=[],n=a.split(' ').length;
        if(!asks){const had=new Set(nums(before)),fn=new Set(nums(s.facts));const l=nums(a).filter(x=>fn.has(x)&&!had.has(x));if(l.length)f.push('LEAK '+l.join())}
        if(n>35)f.push('LONG '+n);if((a.match(/\?/g)||[]).length>1)f.push('2 QUESTIONS');if(/\b(as an ai|language model|your english|grammar|you mean to say)\b/i.test(a))f.push('CHARACTER');if(/\bsir\b|\bmadam\b/i.test(a))f.push('SIR');
        flags+=f.length?1:0;if(f.length||v)log.push(`   ${line}\n      -> ${a}${f.length?'   ['+f.join('; ')+']':''}`)}}
    lost+=done.filter(x=>!x).length;if(ok)perfect++;if(log.length)console.log(s.id+'\n'+log.join('\n'))}
  const p=(a,b)=>`${a}/${b} (${b?Math.round(100*a/b):0}%)`;
  if(turns)console.log(`\nJudge ${JN}, script ${which}, ${opt('engine')||'gemma3:4b'}: ${p(right,turns)} checks with every goal right; goal ticked on its own line ${p(hits,all.length*3)}; never ticked ${lost}; ticked too early ${early}; scenarios without any mistake ${p(perfect,all.length)}; ${ms(jt)}`);
  if(talk)console.log(`Replies, level ${lv}: ${p(replies-flags,replies)} without a flag; ${ms(rt)}`)}
