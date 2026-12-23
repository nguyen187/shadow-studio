// Shared by check.mjs and fix.mjs: loads the scenarios and talks to the local Ollama model like serve.py does.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
export const read=f=>readFileSync(root+f,'utf8');
export function scenarios(){const window={};new Function('window',read('talk-scenarios.js'))(window);return window.TALK_SCENARIOS}
export const MODEL=process.env.MODEL||'gemma3:4b';
export const times=[];
export async function ask(messages,extra={}){
  const body={model:MODEL,messages,stream:false,keep_alive:'15m',options:{temperature:extra.temperature??0.7,num_predict:300,num_ctx:8192}};
  if(extra.format)body.format=extra.format;
  const t=performance.now(),r=await fetch('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)throw new Error('ollama '+r.status+' '+await r.text());
  const j=await r.json();times.push(performance.now()-t);return j.message.content}
export const pct=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.min(s.length-1,Math.floor(s.length*p))]:0};
export const ms=a=>`median ${Math.round(pct(a,.5))} ms, p90 ${Math.round(pct(a,.9))} ms, n=${a.length}`;
/* the app's own word comparison (index.html): a correction is only shown when this finds a difference */
export const compare=(()=>{const h=read('index.html'),a=h.search(/const ONES\b/),b=h.indexOf('function compare(ref,got){'),e=h.indexOf('\n}\n',b)+3;
  return new Function('esc',h.slice(a,e)+';return compare')(x=>x)})();
export const shown=(better,said)=>{const r=better?compare(better,said):null;return !!r&&!(r.score===100&&!r.extra)};
/* the prompts of the partner and the hint, cut out of talk.js so that a test never uses an old copy */
const cut=(from,to)=>{const t=read('talk.js'),a=t.indexOf(from),b=t.indexOf(to,a);if(a<0||b<0)throw new Error('talk.js no longer contains '+from);return t.slice(a,b)};
export const LEVELS=new Function(cut('const TLV=','\n')+';return TLV')();
export const partner=(s,lv,tw)=>new Function('s','lv','L','tw','return '+cut('`You are ${s.role}',"}]});"))(s,lv,LEVELS[lv],tw);
export const BYE=new Function('return '+cut("'\\n\\n(Note for you","}];"))();
export const hint=(s,g)=>new Function('s','g','return '+cut('`Write one short, simple English sentence',"},{role:'user'"))(s,g);
