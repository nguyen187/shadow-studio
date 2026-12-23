// Asks Claude through `claude -p` with the flags of serve.py. Counts toward the account's usage: every call is counted and capped.
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {readFileSync,writeFileSync} from 'node:fs';
const SYSTEM='Each message gives you <instructions>, then a text or a conversation. Follow the instructions exactly and write only the answer they ask for.';
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('CLAUDE')||k==='CLAUDE_CONFIG_DIR'));
Object.assign(env,{CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',CLAUDE_CODE_DISABLE_AUTO_MEMORY:'1'});
/* COUNT_FILE keeps the count over several runs. After a usage limit nothing more is asked. */
const MAX=+process.env.MAX_CALLS||20,FILE=process.env.COUNT_FILE;export let calls=0;export const times=[];let stop='';
try{if(FILE)calls=+readFileSync(FILE,'utf8')||0}catch(e){}
const count=()=>{if(stop)throw new Error('stopped: '+stop);if(calls>=MAX)throw new Error('call limit reached: '+MAX);calls++;if(FILE)writeFileSync(FILE,String(calls))};
const failed=t=>{if(/limit|credit balance|429/i.test(t))stop=t;return new Error('claude: '+t)};
const asText=talk=>talk.length===1?talk[0].content:'The conversation so far (OTHER = the other person, YOU = you):\n'+talk.map(m=>(m.role==='assistant'?'YOU: ':'OTHER: ')+m.content).join('\n')+'\n\nWrite only your next reply.';
export function claude(messages,format,model,think=false){
  count();
  const talk=messages.filter(m=>m.role!=='system'),sys=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n\n')+'\n\nAnswer with one JSON object only, no other text, matching this JSON schema: '+JSON.stringify(format);
  const prompt=`<instructions>\n${sys}\n</instructions>\n\n`+asText(talk);
  return new Promise((res,rej)=>{const t=performance.now(),p=spawn('claude',['-p','--output-format','json','--tools','','--no-session-persistence','--setting-sources','','--strict-mcp-config','--disable-slash-commands','--system-prompt',SYSTEM,'--model',...model],{env:think?env:{...env,MAX_THINKING_TOKENS:'0'},cwd:tmpdir()});
    let o='';p.stdout.on('data',d=>o+=d);p.on('error',rej);p.on('close',()=>{times.push(performance.now()-t);try{const j=JSON.parse(o),r=Array.isArray(j)?j.find(x=>x.type==='result'):j;if(r.is_error)throw failed(String(r.result));res(JSON.parse(r.result.match(/\{[\s\S]*\}/)[0]))}catch(e){rej(e)}});
    p.stdin.end(prompt)})}
export const judge=m=>claude(m.messages,m.format,['sonnet']);   // serve.py uses sonnet for everything
export const fix=(messages,format)=>claude(messages,format,['sonnet','--effort','low']);
/* A spoken reply, as serve.py gets it from a process that is already waiting. first: ms from the question to the end of the first sentence. */
export async function reply(messages){
  count();const sys=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n\n'),prompt=`<instructions>\n${sys}\n</instructions>\n\n`+asText(messages.filter(m=>m.role!=='system'));
  const p=spawn('claude',['-p','--output-format','stream-json','--verbose','--include-partial-messages','--tools','','--no-session-persistence','--setting-sources','','--strict-mcp-config','--disable-slash-commands','--system-prompt',SYSTEM,'--model','sonnet','--input-format','stream-json'],{env:{...env,MAX_THINKING_TOKENS:'0'},cwd:tmpdir()});
  await new Promise(r=>setTimeout(r,3000));
  return new Promise((res,rej)=>{const t=performance.now();let buf='',text='',first=0,end=null;p.on('error',rej);
    p.stdout.on('data',d=>{buf+=d;const ls=buf.split('\n');buf=ls.pop();for(const l of ls){let m;try{m=JSON.parse(l)}catch(e){continue}
      if(m.type==='stream_event'&&m.event?.delta?.text){text+=m.event.delta.text;if(!first&&/[.!?]['’)]*\s/.test(text))first=performance.now()-t}
      else if(m.type==='result'){end=m;p.kill()}}});
    p.on('close',()=>{const all=performance.now()-t;if(!end||end.is_error)return rej(failed(String(end?.result||'no answer')));res({text:text||end.result,first:first||all,all})});
    p.stdin.write(JSON.stringify({type:'user',message:{role:'user',content:prompt}})+'\n')})}
