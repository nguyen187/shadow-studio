// Asks Claude through `claude -p` with the flags of serve.py. Counts toward the account's usage: every call is counted and capped.
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
const SYSTEM='Each message gives you <instructions>, then a text or a conversation. Follow the instructions exactly and write only the answer they ask for.';
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('CLAUDE')||k==='CLAUDE_CONFIG_DIR'));
Object.assign(env,{CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',CLAUDE_CODE_DISABLE_AUTO_MEMORY:'1'});
const MAX=+process.env.MAX_CALLS||20;export let calls=0;export const times=[];
export function claude(messages,format,model,think=false){
  if(++calls>MAX)throw new Error('call limit reached: '+MAX);
  const talk=messages.filter(m=>m.role!=='system'),sys=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n\n')+'\n\nAnswer with one JSON object only, no other text, matching this JSON schema: '+JSON.stringify(format);
  const prompt=`<instructions>\n${sys}\n</instructions>\n\n`+(talk.length===1?talk[0].content:'The conversation so far (OTHER = the other person, YOU = you):\n'+talk.map(m=>(m.role==='assistant'?'YOU: ':'OTHER: ')+m.content).join('\n')+'\n\nWrite only your next reply.');
  return new Promise((res,rej)=>{const t=performance.now(),p=spawn('claude',['-p','--output-format','json','--tools','','--no-session-persistence','--setting-sources','','--strict-mcp-config','--disable-slash-commands','--system-prompt',SYSTEM,'--model',...model],{env:think?env:{...env,MAX_THINKING_TOKENS:'0'},cwd:tmpdir()});
    let o='';p.stdout.on('data',d=>o+=d);p.on('error',rej);p.on('close',()=>{times.push(performance.now()-t);try{const j=JSON.parse(o),r=Array.isArray(j)?j.find(x=>x.type==='result'):j;if(r.is_error)throw new Error('claude: '+r.result);res(JSON.parse(r.result.match(/\{[\s\S]*\}/)[0]))}catch(e){rej(e)}});
    p.stdin.end(prompt)})}
export const judge=m=>claude(m.messages,m.format,['sonnet']);   // serve.py uses sonnet for everything
export const fix=(messages,format)=>claude(messages,format,['sonnet','--effort','low']);
