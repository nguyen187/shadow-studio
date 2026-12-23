import {pasted} from './judge-prompts.mjs';
// Correction prompt variants. `current` must stay equal to tFix in talk.js.
const F={temperature:0,format:{type:'object',properties:{better:{type:'string'}},required:['better']}};
const SYS='You fix sentences spoken by a learner of English. They come from speech recognition, so ignore punctuation and capital letters. Short answers and fragments are normal in conversation. If the grammar and word choice are acceptable, return the same sentence. If there is a real mistake, return it corrected with the fewest changes and the same meaning. Never answer the sentence.';
const TFIX=[["I'd like a table for two please","I'd like a table for two please"],["she don't like coffee","She doesn't like coffee."],["yes tomorrow is fine","yes tomorrow is fine"],["I work here since three year","I have worked here for three years."],["two nights from friday","two nights from friday"]];
const shots=(S,out)=>S.flatMap(([a,b])=>[{role:'user',content:a},{role:'assistant',content:JSON.stringify(out(a,b))}]);
const better=(sys,S)=>async(said,ask)=>JSON.parse(await ask([{role:'system',content:sys},...shots(S,(a,b)=>({better:b})),{role:'user',content:said}],F)).better;
// more shots, covering the usual Vietnamese-speaker mistakes, half of them unchanged
export const S2=[
 ["i'd like a table for two please","i'd like a table for two please"],["she don't like coffee","she doesn't like coffee"],
 ["yes tomorrow is fine","yes tomorrow is fine"],["i work here since three year","i have worked here for three years"],
 ["two nights from friday","two nights from friday"],["i very love this song","i really love this song"],
 ["we migrated the old tables last month","we migrated the old tables last month"],["he is engineer","he is an engineer"],
 ["is it far from here","is it far from here"],["yesterday i meet my boss","yesterday i met my boss"],
 ["the food delicious","the food is delicious"],["i've already tried that twice","i've already tried that twice"],
 ["i work like a nurse","i work as a nurse"],["maybe a little later","maybe a little later"],
 ["what time the train leave","what time does the train leave"],["i need three chair","i need three chairs"],["my sister lives near the airport","my sister lives near the airport"]];
const F2={temperature:0,format:{type:'object',properties:{ok:{type:'boolean'},better:{type:'string'}},required:['ok','better']}};
const okfirst=(sys,S)=>async(said,ask)=>{const j=JSON.parse(await ask([{role:'system',content:sys},...shots(S,(a,b)=>({ok:a===b,better:b})),{role:'user',content:said}],F2));return j.ok?said:j.better};
const F3={temperature:0,format:{type:'object',properties:{real:{type:'boolean'}},required:['real']}};
const verify=v=>async(said,ask)=>{const b=await v(said,ask);if(!b||b.toLowerCase().replace(/[^a-z0-9 ]/g,'')===said.toLowerCase().replace(/[^a-z0-9 ]/g,''))return said;
  const j=JSON.parse(await ask([{role:'system',content:'A learner of English said sentence A. A teacher changed it to B. Ignore punctuation and capital letters. Answer real=true only if A has a clear grammar mistake and B fixes it with the same meaning. If A was already acceptable in conversation, or B only changes the style, or B changes the meaning, answer real=false.'},{role:'user',content:`A: ${said}\nB: ${b}`}],F3));return j.real?b:said};
export const V={current:better(SYS,TFIX),shots:better(SYS,S2),okfirst:okfirst(SYS+' First say ok: true if it is acceptable, false if there is a real mistake.',S2)};
V.shots_verify=verify(V.shots);

// S3: short instruction + shots that also teach "since", "for + time" and long correct sentences
export const S3=[...S2,["my car dead since monday","my car has been dead since monday"],["he told me the price was too high","he told me the price was too high"],
 ["she give me two book last night","she gave me two books last night"],["sorry can you speak a bit slower","sorry can you speak a bit slower"]];
const SYS3='You check what a learner of English said in a conversation. The text comes from speech recognition: ignore punctuation, capital letters and contractions. If a native speaker could say it in a conversation, return it unchanged; short answers and fragments are fine. If it has a grammar mistake, fix every mistake but change as few words as possible, and keep all the information (times, numbers, names). Never improve the style, never answer.';
V.shots3=better(SYS,S3);V.sys3=better(SYS3,S3);V.sys3few=better(SYS3,TFIX);
// two answers must agree: the same prompt with the shots in another order
V.agree=async(said,ask)=>{const [a,b]=await Promise.all([V.sys3(said,ask),better(SYS3,[...S3].reverse())(said,ask)]);return a.toLowerCase().replace(/[^a-z0-9 ]/g,'')===b.toLowerCase().replace(/[^a-z0-9 ]/g,'')?a:said};
// Deterministic guard: a grammar fix changes small words and word forms. A new content word, or a lost one, means the model reworded it.
const IRR='go went gone|come came|buy bought|say said told tell|meet met|take took taken|get got|make made|do did done does|have has had|is are was were am be been|see saw seen|give gave given|leave left|lose lost|find found|send sent|write wrote written|run ran|break broke broken|speak spoke spoken|know knew known|think thought|feel felt|pay paid|begin began|eat ate|drink drank|sleep slept|build built|bring brought|teach taught|forget forgot forgotten|choose chose|wake woke|person people|child children|man men|woman women|good better best well|bad worse worst|many much|this these|that those|very really'.split('|').map(x=>x.split(' '));
const SMALL=new Set("a an the some any of to in on at for from by with about as like than and but so or if that it its there i you he she we they me him her us them my your his our their this these those is are was were am be been being do does did have has had will would can could should must may might need not no more most much many lot lots very really since ago already yet still also too up out back one piece who which what when where how why because although though during into onto over under between before after until while well just only go going get got let such other another each every both then here".split(' '));
const kin=(a,b)=>{let p=0;while(p<a.length&&a[p]===b[p])p++;return a===b||(p>=Math.max(3,Math.min(a.length,b.length)-2)&&Math.max(a.length,b.length)-p<=4)||IRR.some(g=>g.includes(a)&&g.includes(b))};
const words=x=>x.toLowerCase().replace(/[’]/g,"'").replace(/can't/g,'can not').replace(/won't/g,'will not').replace(/n't\b/g,' not').replace(/'s\b/g,' is').replace(/'m\b/g,' am').replace(/'re\b/g,' are').replace(/'ve\b/g,' have').replace(/'ll\b/g,' will').replace(/'d\b/g,' would').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
export const safe=(said,better)=>{const a=words(said),b=words(better),has=(l,...w)=>w.some(x=>l.includes(x)),NEG=['no','not','never'];
  return a.join()!==b.join()&&a.every(w=>SMALL.has(w)||b.some(x=>kin(w,x)))&&b.every(w=>SMALL.has(w)||a.some(x=>kin(w,x)))&&has(a,...NEG)===has(b,...NEG)&&(!has(a,'since')||has(b,'since','for'))};
const guard=v=>async(said,ask)=>{const b=await v(said,ask);return b&&safe(said,b)?b:said};
V.shots3_guard=guard(V.shots3);V.sys3_guard=guard(V.sys3);V.current_guard=guard(V.current);
// Claude, with the prompt talk.js gives it: node tests/content/fix.mjs test claude (one call of the account's usage per sentence)
V.claude=async said=>{const {fix}=await import('./claude.mjs');return (await fix([{role:'system',content:SYS+' Also give why: one short sentence in Vietnamese naming the mistake, or an empty string; and vi: a natural Vietnamese translation of the corrected sentence.'},...shots(TFIX,(a,b)=>({better:b})),{role:'user',content:said}],{type:'object',properties:{better:{type:'string'},why:{type:'string'},vi:{type:'string'}},required:['better']})).better};
V.paste=async(said,ask)=>{const b=await V.current(said,ask);return b&&pasted.tSafe(said,b)?b:said};
