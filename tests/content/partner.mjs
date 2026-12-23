// Plays the partner on Claude, one turn at a time, so that a person can read each reply and choose the next line. Every call counts toward the account.
//   COUNT_FILE=/tmp/n MAX_CALLS=60 node tests/content/partner.mjs STATE.json < lines
// lines:  start NAME SCENARIO easy|mid|hard [number of the twist]      NAME [0|1|2] what the learner says (the number: the goal this line reaches)
//         hint NAME      show NAME
import {readFileSync,writeFileSync} from 'node:fs';
import {scenarios,partner,hint,BYE,ms} from './lib.mjs';
import {reply,judge,calls} from './claude.mjs';
const file=process.argv[2],all=scenarios();let S={};try{S=JSON.parse(readFileSync(file,'utf8'))}catch(e){}
const jobs=[],first=[];
for(const l of readFileSync(0,'utf8').split('\n').map(x=>x.trim()).filter(Boolean)){const [a,b,...r]=l.split(' ');
  if(a==='start'){const s=all.find(x=>x.id===r[0]),tw=s.twists[+(r[2]||0)];S[b]={id:s.id,lv:r[1],tw:r[1]==='hard'?tw:'',done:[false,false,false],msgs:[{role:'system',content:partner(s,r[1],tw)},{role:'assistant',content:s.open}],first:[],hints:[]};continue}
  if(a==='show'){const c=S[b];console.log(`\n== ${b} ${c.id} ${c.lv} ${c.tw}\n`+c.msgs.slice(1).map(m=>(m.role==='user'?'  ME  ':'  AI  ')+m.content).join('\n')+c.hints.map(h=>'\n  HINT '+h).join(''));continue}
  const c=S[a==='hint'?b:a],s=all.find(x=>x.id===c.id);
  if(a==='hint')jobs.push(async()=>{const g=s.goals.find((x,i)=>!c.done[i]),j=await judge({messages:[{role:'system',content:hint(s,g)},{role:'user',content:`${s.role.split(',')[0]} says: ${c.msgs.at(-1).content}`}],format:{type:'object',properties:{reply:{type:'string'}},required:['reply']}});c.hints.push(`[${g?.[1]}] ${j.reply}`);console.log(`${b} HINT [${g?.[1]}] ${j.reply}`)});
  else jobs.push(async()=>{const goal=/^[012]$/.test(b),said=(goal?r:[b,...r]).join(' ');if(goal)c.done[+b]=true;
    const over=c.done.every(Boolean),msgs=[...c.msgs,{role:'user',content:said+(over?BYE:'')}],a2=await reply(msgs);
    c.msgs.push({role:'user',content:said},{role:'assistant',content:a2.text});c.first.push(a2.first);first.push(a2.first);
    console.log(`${a}${over?' (goodbye)':''} [${a2.text.split(/\s+/).length} words, ${(a2.text.match(/\?/g)||[]).length} ?, ${Math.round(a2.first)} ms]\n   ${said}\n   -> ${a2.text}`)})}
const work=async()=>{for(let j;j=jobs.shift();)try{await j()}catch(e){console.log('ERROR '+e.message);if(/limit|stopped/.test(e.message))jobs.length=0}};
await Promise.all([work(),work()]);writeFileSync(file,JSON.stringify(S,null,1));
if(first.length)console.log(`first sentence: ${ms(first)}`);console.log('calls so far: '+calls);
