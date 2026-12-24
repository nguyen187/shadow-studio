/* Tab Hội thoại: the parts that only compute (no page, no microphone), so tests/talk can run them in node.
   Loaded before talk.js as a classic script; everything is in window.TalkLogic. */
{
/* ---------- text of the partner ---------- */
const tStrip=x=>x.replace(/\*[^*]*\*|\([^)]*\)/g,' ').replace(/^\s*(?:(?:Mr|Mrs|Ms|Dr)\.? )?[A-Z][\w ]{0,15}:\s/,'').replace(/[*_#"“”]/g,'').replace(/\p{Extended_Pictographic}|\uFE0F/gu,'').replace(/\s+/g,' ').trim();
const tHold=x=>{if((x.split('*').length-1)%2)x=x.slice(0,x.lastIndexOf('*'));const p=x.lastIndexOf('(');return p>x.lastIndexOf(')')?x.slice(0,p):x};   // hold back an unfinished *action* or (note)
/* End of the first whole sentence at or after i, or -1. */
function tSentence(t,i){const re=/[.!?…]+['’)]*\s+/g;re.lastIndex=i;for(let m;m=re.exec(t);){if(!/(?:^|[\s(])(?:Mr|Mrs|Ms|Dr|St|No|vs|etc|[A-Za-z]|[a-z]\.[a-z])\.\s*$/.test(t.slice(i,re.lastIndex)))return re.lastIndex}return-1}

/* ---------- end of the learner's turn ---------- */
const OPEN_WORDS=new Set('a an the my your his our their its and but or nor because cause if unless although though while whereas than as so to of into onto between without until um uh umm uhm er erm ah hmm hm mm mhm very i we they who whose which every am gonna wanna want need think guess maybe perhaps would should could must might may cannot'.split(' '));
const PREP=/^(with|for|from|at|in|on|about|by|like|is|are|was|were|can|will|do|does|did|have|has)$/;   // these may end a question or a short answer, not a statement
/* How long to wait in silence before the turn ends: short when the words could be a finished sentence, long when they cannot. */
const SHORT=1600,LONG=3000;
function endWait(text){
  const t=text.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim(),w=t.split(' '),z=w[w.length-1];if(!t)return LONG;
  if(/(^| )(let me (think|see)|let's see|you know|i mean|how (do|can|should) i say|hold on|(just )?a (moment|second|minute)|well|actually|basically|first|second)$/.test(t)&&!/(^| )(very|as|pretty|quite|really|works?|do|go|went) (well|first)$/.test(t))return LONG;
  if(/( think| guess| hope) so$|^(i|we|you|they|yes i|yes we|no i|no we|of course i) (would|should|could|must|might|may|can|will|do|did|am|are|have|was|were)( not)?$|^me and you$|(^| )(you|do|if you) want$/.test(t))return SHORT;
  if(OPEN_WORDS.has(z)||/'(m|ll|ve|d|re)$/.test(z)||/^(it|that|there|he|she|what|where|who|how|let|here)'s$/.test(z))return LONG;
  if(PREP.test(z)&&!/(^|and |so |but |well |yes |no )(what|where|who|which|how|when|do|does|did|is|are|can|could|would|have|has|will|yes|no|it|he|she|there|this|that|they)\b/.test(t))return LONG;
  return SHORT}

/* ---------- sound of the learner ----------
   Fed with microphone levels, it keeps the sounds that lasted. Reaction time = from the end of the partner's voice to the
   start of the sound that became the first words, so clicks, coughs and the partner's own echo do not count. */
const GAP=600,MIN=140,WORD=100,HOLE=150,LAG=400;   // ms: a longer pause starts a new sound; shorter sounds are noise; nobody says a word faster; a gap over HOLE in a sound still under MIN after 500 ms means typing or a breath; the first word is recognised at least this long after it starts
/* cal: {thr, ratio} from the microphone check. lead: ms ignored after opening at t0. noise: the room level so far. */
function Sound(t0,{cal,lead=250,noise=0.004}={}){
  const S={t0,noise,list:[],loudAt:0,onset:0,loud:false,seen:0},levels=[],base=cal?cal.thr:0.008,ratio=cal?cal.ratio:3;let first=false;
  S.level=(t,q)=>{
    levels.push(q);if(levels.length>60)levels.shift();S.seen=Math.max(S.seen,q);
    if(levels.length>=10){const s=[...levels].sort((a,b)=>a-b)[levels.length>>3];S.noise=s>S.noise?S.noise*0.9+s*0.1:s}   // the quiet moments of the last 3 s are the room
    S.loud=t-t0>lead&&q>Math.max(base,S.noise*ratio);if(!S.loud)return false;
    let s=S.list[S.list.length-1];const gap=s?t-s.last:Infinity,hole=gap>HOLE&&gap<=GAP&&s.ms<MIN;
    if(gap>GAP||hole&&(s.hole||t-s.at>500))S.list.push(s={at:t-40,ms:0,last:t,hole});   // typing does not join the speech after it
    s.ms+=Math.min(60,t-s.last);s.last=t;if(s.ms>=MIN)S.loudAt=t;return true};
  S.real=()=>S.list.filter(s=>s.ms>=MIN);
  /* The first recognised words came at t: which sound were they? 0 = cannot tell, better no time than a wrong one. */
  S.words=(t,n)=>{if(first)return S.onset;first=true;const need=LAG+WORD*(n-1);let next=t,at=0;
    for(const s of S.real().reverse()){if(next-s.last>2000)break;at=next=s.at;if(t-at>=need)break}return S.onset=at};   // no earlier sound: it must be this one, even if the words came quickly
  /* Speaking time and long pauses of the turn, from its first to its last sound; null when they were not measured. */
  S.fluency=(words,textAt)=>{const r=S.real().filter(s=>s.at>=S.onset&&s.at<=textAt);if(!S.onset||!r.length)return null;
    const pauses=[];for(let i=1;i<r.length;i++){const g=r[i].at-r[i-1].last;if(g>1000)pauses.push(Math.round(g))}
    const ms=r[r.length-1].last-S.onset-pauses.reduce((a,b)=>a+b,0);return ms>0&&words/ms*6e4<=300?{words,ms:Math.round(ms),pauses}:null};   // over 300 words a minute: the sound was only partly measured
  return S}
/* Several turns together. Under 4 s of speech is too little for a speed. */
function fluencySum(list){const l=list.filter(Boolean);if(!l.length)return null;const ms=l.reduce((a,x)=>a+x.ms,0),words=l.reduce((a,x)=>a+x.words,0),p=l.flatMap(x=>x.pauses);
  return{turns:l.length,wpm:ms>=4000?Math.round(words/ms*6e4):null,pauses:p.length,longest:p.length?Math.max(...p):0}}

/* ---------- microphone check ---------- */
const pct=(a,p)=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(s.length*p))]};
/* The sound limit between the room and the learner's voice, or null when the two are too close (or nothing was measured). */
function calibrate(room,voice){if(!(voice>0.001)||voice<room*2)return null;
  const thr=Math.min(0.05,Math.max(0.002,Math.min(voice*0.5,Math.max(room*1.5,Math.sqrt(Math.max(room,1e-4)*voice)))));return{thr,ratio:Math.min(3,Math.max(1.5,thr/Math.max(room,1e-4)))}}

/* ---------- saved corrections ---------- */
/* Right when every word that was wrong the first time is right now, and the rest is nearly right. compare: index.html */
/* An auxiliary that the right sentence does not have changes the tense: "has cooked … last night" is not "cooked … last night". */
const AUX=/^(am|is|are|was|were|be|been|being|has|have|had|do|does|did|will|would)$/,LONG_OF={"'s":['is','has'],"'m":['am'],"'re":['are'],"'ve":['have'],"'d":['had','would'],"'ll":['will']};
const auxOf=t=>plain(t).split(' ').flatMap(w=>{const m=/('s|'m|'re|'ve|'d|'ll)$/.exec(w);return m?LONG_OF[m[1]]:w==="won't"?['will']:[w.replace(/n't$/,'')]}).filter(w=>AUX.test(w));
const moreAux=(better,said)=>{const has=new Set(auxOf(better));return plain(said).split(' ').some(w=>{const a=auxOf(w);return a.length>0&&!a.some(x=>has.has(x))&&!/'s$/.test(w)})};
function grade(compare,better,wrong,said){const r=compare(better,said),was=compare(better,wrong),key=was.st.map((s,i)=>s==='ok'?-1:i).filter(i=>i>=0);
  return{r,ok:r.score>=80&&key.every(i=>r.st[i]==='ok')&&(!was.extra||!r.extra)&&!moreAux(better,said)}}
const DAYS=[1,3,7,16,35,60];   // days until the next review after the 1st, 2nd… right answer in a row
/* {box, due} after an answer. again: it was wrong earlier in this round. Practising before the due day changes nothing. */
function schedule({box,due},ok,again,day){if(!ok)return{box:0,due:day};if(due>day)return{box,due};
  const b=again?1:Math.min(box+1,DAYS.length);return{box:b,due:day+DAYS[b-1]}}

/* ---------- reflex drill ---------- */
const plain=t=>String(t).toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim(),parse=x=>{if(typeof x!=='string')return x;try{return JSON.parse(x)}catch(e){return null}};
/* Both sentences sound the same: the spelling was chosen by the recognition, not by the speaker ("near hear"). */
const SOUND=[['to','too','two'],['here','hear'],['their','there',"they're"],['your',"you're"],['know','no'],['write','right'],['where','wear'],['weather','whether'],['buy','by','bye'],['for','four'],['our','hour'],['which','witch'],['piece','peace'],['see','sea'],['would','wood'],['new','knew'],['whole','hole'],['weak','week'],['sun','son'],['meet','meat'],['its',"it's"],['pho','foe']];
const sameSound=(a,b)=>{const x=plain(a).split(' '),y=plain(b).split(' ');return x.length===y.length&&x.every((w,i)=>w===y[i]||SOUND.some(g=>g.includes(w)&&g.includes(y[i])))};
/* The model's questions, cleaned: no empty, repeated or overlong ones. null when fewer than 5 are usable. */
function questionList(raw,max=8){const j=parse(raw),seen=new Set(),out=[];for(const x of j&&Array.isArray(j.questions)?j.questions:[]){
    if(typeof x!=='string')continue;const q=x.replace(/^\s*(\d+[.)]|[-•*])\s*/,'').replace(/\s+/g,' ').trim(),p=plain(q);if(!p||q.length>140||seen.has(p))continue;seen.add(p);out.push(/[?!.]$/.test(q)?q:q+'?')}
  return out.length>=5?out.slice(0,max):null}
/* The model's corrections matched to the answers by number. One that is missing, doubled, empty or closer to another answer
   counts as missing, never as a correction of the wrong answer. fixes[i]: null = nothing to fix or missing. */
function pickFixes(raw,said,compare){
  const j=parse(raw),list=j&&Array.isArray(j.answers)?j.answers:[],by=new Map(),W=said.map(s=>new Set(plain(s).split(' ')));
  for(const x of list)if(x&&Number.isInteger(x.n)&&typeof x.better==='string'&&plain(x.better))by.set(x.n,by.has(x.n)?null:x);
  const alike=(b,w)=>{const s=new Set(plain(b).split(' '));let n=0;for(const x of s)if(w.has(x))n++;return n/Math.max(1,s.size+w.size-n)};let missing=0;
  const fixes=said.map((s,i)=>{const x=by.get(i+1),a=x?alike(x.better,W[i]):0;if(!x||a<0.2||W.some((w,k)=>k!==i&&alike(x.better,w)>a)){missing++;return null}
    const r=compare(x.better,s);return r.score===100&&!r.extra||sameSound(x.better,s)?null:{better:x.better.trim(),why:String(x.why||'').trim(),vi:String(x.vi||'').trim(),...(x.type?{type:String(x.type).trim()}:{})}});
  return{fixes,missing}}
const LOW=1,HIGH=6,tenth=x=>Math.round(Math.min(HIGH,Math.max(LOW,x))*10)/10;
/* Seconds allowed for the next answer: about 8% less after an answer in time, 10% more after a slow one. react null: not measured. */
const nextTarget=(t,react)=>react==null?tenth(t):tenth(react<=t?Math.min(t*0.92,t-0.1):Math.max(t*1.1,t+0.1));
const startTarget=reacts=>{const l=reacts.slice(-5);return l.length?tenth(l.reduce((a,b)=>a+b,0)/l.length):4};

/* ---------- saved values ----------
   Each takes whatever was in localStorage and returns only the usable part, so one bad entry cannot break the tab. */
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),num=x=>typeof x==='number'&&isFinite(x),word=x=>typeof x==='string'&&!!x.trim(),list=x=>Array.isArray(x)?x:[],time=x=>x==null||num(x);
const run=x=>obj(x)&&num(x.at)&&time(x.react);
const readRuns=v=>list(v).filter(run).map(x=>({...x,qs:list(x.qs).filter(word)}));
const readHist=v=>{const o={};if(obj(v))for(const k in v){const l=list(v[k]).filter(run);if(l.length)o[k]=l}return o};
/* [English, Vietnamese] phrases: no empty, repeated or overlong ones. */
function pairs(l){const seen=new Set();return list(l).filter(p=>Array.isArray(p)&&word(p[0])&&word(p[1])&&p[0].length<=90&&p[1].length<=120&&!seen.has(plain(p[0]))&&seen.add(plain(p[0]))).slice(0,6)}
const isFix=x=>obj(x)&&word(x.id)&&word(x.better)&&word(x.said),isMine=x=>obj(x)&&word(x.id)&&word(x.who)&&word(x.where)&&list(x.goals).some(word);
const readFix=v=>list(v).filter(isFix).map(x=>({...x,box:num(x.box)?x.box:0,due:num(x.due)?x.due:0,why:word(x.why)?x.why:'',vi:word(x.vi)?x.vi:''}));
const readMine=v=>list(v).filter(isMine).map(x=>{const goals=x.goals.filter(word),{en,notes,ph,...m}=x,p=pairs(ph);return{...m,...(word(notes)?{notes}:{}),...(p.length?{ph:p}:{}),vi:word(x.vi)?x.vi:'',goals,...(list(en).length===goals.length&&en.every(word)?{en}:{})}});
/* A situation written by the model from one line, cleaned; null when it cannot be used. */
function draftMine(raw){const j=parse(raw),s=(x,n)=>word(x)?x.replace(/\s+/g,' ').trim().slice(0,n):'';if(!obj(j))return null;
  const d={vi:s(j.vi,60),who:s(j.who,120),where:s(j.where,200),goals:list(j.goals).map(g=>s(g,100)).filter(Boolean).slice(0,3)};return d.who&&d.where&&d.goals.length?d:null}
/* What the readers skipped, so that saving a list does not throw it away. */
const skipped=(v,ok)=>list(v).filter(x=>!ok(x));
function readOpen(v){if(!obj(v)||!num(v.at)||!obj(v.sc))return null;const {sc,msgs,turns}=v,said=list(msgs).filter(m=>obj(m)&&m.role==='user').length;
  if(![sc.id,sc.vi,sc.role,sc.me].every(word)||!list(sc.goals).length||!sc.goals.every(g=>Array.isArray(g)&&word(g[0])&&word(g[1])))return null;
  if(!list(msgs).length||!msgs.every(m=>obj(m)&&word(m.content)&&/^(system|user|assistant)$/.test(m.role))||msgs[0].role!=='system'||msgs[msgs.length-1].role==='user'&&!v.over)return null;
  const turn=x=>obj(x)&&word(x.said)&&time(x.react)&&(x.better==null||typeof x.better==='string');if(!Array.isArray(turns)||turns.length!==said||!turns.every(turn))return null;
  return{...v,rate:num(v.rate)?v.rate:0.95,target:num(v.target)?v.target:0,turns:turns.map(x=>({...x,fl:obj(x.fl)&&num(x.fl.ms)&&num(x.fl.words)&&Array.isArray(x.fl.pauses)?x.fl:null})),done:sc.goals.map((g,i)=>!!list(v.done)[i]),touched:list(v.touched),retry:turn(v.retry)?v.retry:word(v.draft)?{said:v.draft}:null}}

/* ---------- listening again ---------- */
/* The part of a recording to play, in ms from its start (at): from just before the first sound to just after the last one.
   Words are recognised up to 1.5 s late, so speech too quiet to count as a sound is not cut either. to 0 = until the end. */
function clipRange(at,sound,firstAt,lastAt){const s=Math.min(sound||Infinity,firstAt?firstAt-1500:Infinity);
  return{from:s<Infinity?Math.max(0,Math.round(s-at-300)):0,to:lastAt?Math.max(0,Math.round(lastAt-at+500)):0}}
/* A finished conversation as lines in the order they were said. */
function talkLines(msgs,turns){const out=[];let i=0;for(const m of msgs){
  if(m.role==='assistant'){if(word(m.content))out.push({text:m.content})}
  else if(m.role==='user'&&turns[i]){const t=turns[i++],c=t.clip;out.push({me:true,text:t.said,react:t.react??null,better:t.better||'',clip:obj(c)&&word(c.id)&&num(c.from)&&num(c.to)?{id:c.id,from:c.from,to:c.to}:null,...(obj(t.fl)?{fl:t.fl}:{})})}}
  return out}

const L={sameSound,pairs,draftMine,clipRange,talkLines,readRuns,readHist,readFix,readMine,readOpen,isFix,isMine,skipped,questionList,pickFixes,nextTarget,startTarget,tStrip,tHold,tSentence,endWait,SHORT,LONG,Sound,fluencySum,pct,calibrate,grade,schedule,DAYS};
if(typeof window!=='undefined')window.TalkLogic=L;else module.exports=L;
}
