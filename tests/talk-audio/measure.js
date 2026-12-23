/* How well does Sound (talk-logic.js) find the start and end of a learner's speech, and does endWait cut turns?
   Speech from the offline macOS voices, true times from the clean audio, levels and turn ending as in tMeter/tHear (talk.js).
   node tests/talk-audio/measure.js [tune|confirm|final|check] [path of another talk-logic.js to compare with]
   Nothing is played aloud; the audio is kept in the system's temporary folder. */
const fs=require('fs'),os=require('os'),path=require('path'),{execFile}=require('child_process');
const HZ=48000,WIN=2048,DIR=path.join(os.tmpdir(),'talk-audio-clips');
const set=['confirm','final','check'].includes(process.argv[2])?process.argv[2]:'tune',logics=[path.resolve(__dirname,'../../talk-logic.js'),...process.argv.slice(3).map(p=>path.resolve(p))];
const D={
  tune:{voices:['Samantha','Daniel','Karen','Rishi'],
    say:["I'd like a cup of coffee, please.","She works at a small company near the station.","My weekend was really good.","Can you help me with this?"],
    one:['Yes.','Sure.','Coffee.','Tomorrow.'],first:['Yes.','Well.','No, thanks.'],second:["I'd like a table for two.","I have a meeting at nine."],um:['Um.','Uh.'],umNext:["I think it's too expensive.","I usually get up at six."],
    cut:[['I went to the','market with my sister'],['I would like to','change my booking'],['My brother lives','in a small town'],['I usually get up','at six and make breakfast'],['Yes',"I'd like a table for two"],["It's too expensive",'because I am a student'],['I think that','we should leave now'],['Yesterday I met','an old friend']]},
  confirm:{voices:['Moira','Tessa','Kathy','Reed (English (US))','Tara'],
    say:["We are looking for a quiet room.","He told me the train was late again.","That sounds like a great idea.","Where should I put my bag?"],
    one:['No.','Okay.','Water.','Definitely.'],first:['No.','Okay.','Of course.'],second:["I need a bigger size.","We can meet after lunch."],um:['Um.','Er.'],umNext:["Maybe we could go by bus.","It was about two years ago."],
    cut:[['I bought it for','my mother last week'],['We want to','stay for three nights'],['The hotel was','very clean and quiet'],['I finished my work','and then went home'],['No','I have never been there'],['The food was good','but it was a bit cold'],['I am not sure if','he can come tonight'],['Last summer we visited','my uncle in Hue']]},
  final:{voices:['Flo (English (US))','Aman','Fred','Grandpa (English (UK))','Shelley (English (UK))'],
    say:["Could you speak a little slower?","It takes about an hour by bike.","Actually, I prefer tea.","Please send me the bill tomorrow."],
    one:['Maybe.','Eight.','Perfect.','Because.'],first:['Yeah.','Right.','Not really.'],second:["My flight leaves at seven.","Do you have it in blue?"],um:['Um.','Hmm.'],umNext:["It depends on the weather.","She is my best friend."],
    cut:[['We stayed at','a hotel near the beach'],['I study English','every night after dinner'],['Could I have','the menu please'],['He broke his phone','so he bought a new one'],['Yes','that works for me'],['I need to','call my boss first'],['The bus stops','in front of the bank'],['I like the red one','but it is too big']]},
  check:{voices:['Grandma (English (US))','Rocko (English (UK))','Junior','Sandy (English (US))','Eddy (English (UK))'],
    say:["It was raining all day yesterday.","Excuse me, is this seat free?","Two tickets for tonight, please.","Because I forgot my keys."],
    one:['Thanks.','Exactly.','Tea.','Upstairs.'],first:['Yes.','Good.','Not yet.'],second:["We need two more chairs.","It opens at ten."],um:['Um.','Er.'],umNext:["Perhaps the blue one.","That was my first job."],
    cut:[['We are going to','the beach on Sunday'],['My phone is','almost out of battery'],['I called the doctor','and he was very kind'],['She has a cat','but I like dogs'],['Sorry','I did not hear you'],['I want a','smaller size please'],['They moved here','two years ago'],['I can meet you','after work tomorrow']]}}[set];

/* ---------- audio ---------- */
const sh=(c,a)=>new Promise((ok,no)=>execFile(c,a,e=>e?no(e):ok()));
async function clip(voice,text){
  const f=path.join(DIR,(voice+'_'+text).replace(/[^a-z0-9]+/gi,'_'));
  if(!fs.existsSync(f+'.wav')){const w=f+'.'+process.pid;await sh('say',['-v',voice,'-o',w+'.aiff',text]);await sh('afconvert',['-f','WAVE','-d','LEI16@'+HZ,'-c','1',w+'.aiff',w+'.part']);fs.renameSync(w+'.part',f+'.wav');fs.unlinkSync(w+'.aiff')}
  const b=fs.readFileSync(f+'.wav');let p=12;while(b.toString('latin1',p,p+4)!=='data')p+=8+b.readUInt32LE(p+4);
  const n=b.readUInt32LE(p+4)>>1,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=b.readInt16LE(p+8+2*i)/32768;
  /* True start and end: the first and last 5 ms louder than 3% (-30 dB) of the loud parts. */
  const H=HZ/200,r=[];for(let i=0;i+H<=n;i+=H){let q=0;for(let j=i;j<i+H;j++)q+=x[j]*x[j];r.push(Math.sqrt(q/H))}
  const loud=[...r].sort((a,b)=>a-b)[Math.floor(r.length*0.9)],on=r.findIndex(v=>v>loud*0.03);let off=r.length-1;while(r[off]<=loud*0.03)off--;
  const y=x.slice(on*H,(off+1)*H),l=[];for(let i=0;i+WIN<=y.length;i+=WIN){let q=0;for(let j=i;j<i+WIN;j++)q+=y[j]*y[j];l.push(Math.sqrt(q/WIN))}
  l.sort((a,b)=>a-b);const med=l[l.length>>1]||loud;for(let i=0;i<y.length;i++)y[i]/=med;   // typical level 1
  return{x:y,ms:y.length/HZ*1000,text}}
let seed=1;const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},U=(a,b)=>a+rnd()*(b-a),pick=a=>a[Math.floor(rnd()*a.length)];
function noise(sec,low){const x=new Float32Array(sec*HZ);let a=0,q=0;for(let i=0;i<x.length;i++){a+=low*(rnd()*2-1-a);x[i]=a;q+=a*a}q=Math.sqrt(q/x.length);for(let i=0;i<x.length;i++)x[i]/=q;return x}
const FAN=noise(20,0.05),HISS=noise(5,0.5);
const shape=(ms,env)=>{const n=ms*HZ/1000|0,o=rnd()*HZ*4|0,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=HISS[(o+i)%HISS.length]*env(i/n);return x};
const cough=()=>shape(U(220,380),p=>p<0.08?p/0.08:Math.exp(-3.5*(p-0.08))),breath=()=>shape(U(300,600),p=>Math.sin(Math.PI*p)),click=()=>shape(25,p=>Math.exp(-5*p));

/* ---------- one turn ---------- */
/* parts: [{x, at (ms after the partner's end), gain}], words: [{w, end}]. Copies the 50 ms tick of tHear without the recogniser restarts. */
function turn(L,{parts,words,room,cal,lead,start,delay}){
  const o=rnd()*FAN.length|0,t0=25,S=L.Sound(t0,{cal,lead,noise:start});
  const read=t=>{let q=0;const e=Math.round(t*HZ/1000),near=parts.filter(p=>{const a=p.at*HZ/1000|0;return a<e&&a+p.x.length>e-WIN});for(let i=e-WIN;i<e;i++){let v=FAN[((o+i)%FAN.length+FAN.length)%FAN.length]*room;for(const p of near){const j=i-(p.at*HZ/1000|0);if(j>=0&&j<p.x.length)v+=p.x[j]*p.gain}q+=v*v}return Math.sqrt(q/WIN)};
  let text='',textAt=0,firstAt=0,wait=L.LONG,t=t0,nextSr=U(0,250);const due=words.map(w=>w.end+delay+U(-80,80));
  for(;;){t+=50+U(0,8)+(rnd()<0.03?U(20,120):0);
    if(t>=nextSr){nextSr=t+U(120,280);let n=0;while(n<due.length&&due[n]<=t)n++;const x=words.slice(0,n).map(w=>w.w).join(' ');if(x!==text){text=x;textAt=t;wait=L.endWait(x);if(!firstAt){firstAt=t;S.words(t,n)}}}
    S.level(t,read(t));const quiet=t-Math.max(textAt,S.loudAt),w=S.loudAt>textAt+400?L.LONG:wait;
    if((text&&(quiet>w||t-textAt>6000))||t>30000)break}
  return{onset:S.onset,end:t,cut:text.split(' ').length<words.length,fl:S.fluency(words.length,textAt)}}
/* Clips one after the other, with pauses between; the words of a clip end in proportion to their letters. */
function speech(clips,pauses,at,gain){const parts=[],words=[];let t=at;clips.forEach((c,i)=>{parts.push({x:c.x,at:t,gain});const w=c.text.split(' '),all=w.join(' ').length;let k=0;for(const x of w){k+=x.length;words.push({w:x,end:t+c.ms*k/all});k++}t+=c.ms+(pauses[i]||0)});return{parts,words,on:at,off:t}}

const LEVEL={normal:0.03,quiet:0.01},DELAYS=[300,700,1200];
const q=(a,p)=>a.length?Math.round(a[Math.min(a.length-1,Math.floor(a.length*p))]):'-',row=(...c)=>console.log(c.map((x,i)=>String(x)[i?'padStart':'padEnd'](i?8:37)).join(''));
(async()=>{
  fs.mkdirSync(DIR,{recursive:true});const C={},jobs=[];for(const v of D.voices){C[v]={};for(const t of new Set([...D.say,...D.one,...D.first,...D.second,...D.um,...D.umNext,...D.cut.flat()]))jobs.push([v,t])}
  await Promise.all(Array.from({length:8},async()=>{for(let j;j=jobs.pop();)C[j[0]][j[1]]=await clip(...j)}));
  const one=k=>(v)=>[[C[v][pick(D[k])]],[]],two=(a,b,lo,hi)=>v=>[[C[v][pick(D[a])],C[v][pick(D[b])]],[U(lo,hi)]];
  const CASES={
    'silence before':{of:one('say')},'fan noise':{of:one('say'),fan:1},'one-word answer':{of:one('one')},
    'keyboard clicks, >0.7 s before':{of:one('say'),pre:(on,g)=>{const l=[];for(let t=300;t<on-700;t+=U(120,260))l.push({x:click(),at:t,gain:g*2});return l},late:1},
    'keyboard clicks up to speech':{of:one('say'),pre:(on,g)=>{const l=[];for(let t=on-1300;t<on-150;t+=U(120,260))l.push({x:click(),at:t,gain:g*2});return l},late:1},
    'cough 0.7-1.5 s before':{of:one('say'),pre:(on,g)=>{const x=cough();return[{x,at:on-U(700,1500)-x.length/48,gain:g*1.5}]},late:1},
    'cough, one-word answer':{of:one('one'),pre:(on,g)=>{const x=cough();return[{x,at:on-U(700,1500)-x.length/48,gain:g*1.5}]},late:1},
    'cough, one word, words 0.15 s late':{of:one('one'),pre:(on,g)=>{const x=cough();return[{x,at:on-U(700,1500)-x.length/48,gain:g*1.5}]},late:1,delay:150},
    'breath 0.1-0.4 s before':{of:one('say'),pre:(on,g)=>{const x=breath();return[{x,at:on-U(100,400)-x.length/48,gain:g*0.15}]},late:1},
    'partner tail 0.15-0.4 s':{of:one('say'),pre:(on,g,v)=>{const x=C[v][D.say[1]].x.slice(0,HZ*U(0.15,0.4));return[{x,at:0,gain:0.012}]},tail:1},
    'Yes (0.5-1.5 s) I\'d like':{of:two('first','second',500,1500)},'um (0.2-1.2 s) I think':{of:two('um','umNext',200,1200)},
    'same, "um" not recognised':{of:two('um','umNext',200,1200),skip:1}};
  for(const [i,f] of logics.entries()){const L=require(f);console.log(`\n${set}: ${path.relative(process.cwd(),f)}`);
    row('onset error, ms','median','p10','p90','worst','>300ms%','none%','end med','end p90');
    for(const calOn of [true,false])for(const [name,c] of Object.entries(CASES)){seed=name.length*7919+calOn;const err=[],end=[];let none=0,n=0;
      for(const v of D.voices)for(const [lv,g] of Object.entries(LEVEL)){if(!calOn&&lv==='quiet')continue;for(const delay of DELAYS)for(let r=0;r<(calOn?8:12);r++){
        const on=c.late?U(1900,3200):c.tail?U(700,2500):U(400,2500),[clips,p]=c.of(v),s=speech(clips,p,on,g),room=c.fan?g/7:0.0006;
        const out=turn(L,{parts:[...s.parts,...(c.pre?c.pre(on,g,v):[])],words:s.words.slice(c.skip||0),room,delay:c.delay||delay,cal:calOn?L.calibrate(room*1.15,g):null,lead:calOn&&c.tail?500:250,start:rnd()<0.5?0.004:room});
        n++;if(!out.onset)none++;else{err.push(out.onset-on);if(out.fl&&!out.cut)end.push(Math.abs(out.onset+out.fl.ms+out.fl.pauses.reduce((a,b)=>a+b,0)-s.off))}}}
      const a=err.map(Math.abs).sort((x,y)=>x-y),b=[...err].sort((x,y)=>x-y);end.sort((x,y)=>x-y);
      row((calOn?'':'[no check] ')+name,q(b,0.5),q(b,0.1),q(b,0.9),b.length?Math.round(-b[0]>b[b.length-1]?b[0]:b[b.length-1]):'-',Math.round(100*a.filter(x=>x>300).length/n),Math.round(100*none/n),q(end,0.5),q(end,0.9))}
    row('\nturn cut at a pause, %',...[800,1200,1600,2000,2500].map(x=>x/1000+' s'));
    for(const open of [true,false]){const cols=[];let list=D.cut.filter(([a])=>(L.endWait(a)===L.LONG)===open);seed=5;
      for(const gap of [800,1200,1600,2000,2500]){let k=0,n=0;for(const v of D.voices)for(const [a,b] of list)for(const delay of DELAYS)for(let r=0;r<2;r++){const s=speech([C[v][a],C[v][b]],[gap],900,0.03);n++;k+=turn(L,{parts:s.parts,words:s.words,room:0.0006,delay,cal:L.calibrate(0.0007,0.03),lead:250,start:0.004}).cut}cols.push(n?Math.round(100*k/n):'-')}
      row(open?`  open words (${list.length} of 8)`:`  could be finished (${list.length} of 8)`,...cols)}
    row('wait after a finished turn, ms','median','p90','worst');
    for(const delay of DELAYS){const w=[];for(const v of D.voices)for(const x of [...D.say,...D.one])for(let r=0;r<3;r++){const s=speech([C[v][x]],[],900,0.03);w.push(turn(L,{parts:s.parts,words:s.words,room:0.0006,delay,cal:L.calibrate(0.0007,0.03),lead:250,start:0.004}).end-s.off)}w.sort((a,b)=>a-b);row(`  words ${delay/1000} s late`,q(w,0.5),q(w,0.9),q(w,1))}}
})();
