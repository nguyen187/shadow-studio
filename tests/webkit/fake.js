/* Runs before the page (SETUP of wk.swift): a microphone made of tones, speech recognition that "hears" what the test says, and
   answers of /api/talk. What it does with sound goes nowhere: it is a stream for the recorder, never for the loudspeaker.
     Fake.say = ['I would like a room', …]   one answer for each time the page listens; {text, after, ms, gap} sets the times in ms;
                                              '' or an empty list = the learner is silent
     Fake.now('hello')                        says it while the page listens
     Fake.log                                 what happened, with times; Fake.asked: the questions to the model */
(()=>{
const now=()=>performance.now(),F=window.Fake={say:[],log:[],asked:[],goalsAt:2,delay:250,engine:'claude',opens:0,level:0,fail:''};
const note=(k,x)=>F.log.push([Math.round(now()),k,x??'']);

/* ---------- microphone ---------- */
let ac=null,out=null,voice=null;
const mic=()=>{if(ac)return;ac=new AudioContext();out=ac.createMediaStreamDestination();voice=ac.createGain();voice.gain.value=0;
  for(const [f,g] of [[140,0.5],[280,0.3],[700,0.2]]){const o=ac.createOscillator(),a=ac.createGain();o.frequency.value=f;a.gain.value=g;o.connect(a);a.connect(voice);o.start()}
  const n=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()-0.5)*0.002;const room=ac.createBufferSource();room.buffer=n;room.loop=true;room.connect(out);room.start();voice.connect(out)};
addEventListener('mousedown',()=>{mic();ac.resume()},true);addEventListener('keydown',()=>{mic();ac.resume()},true);
/* a voice: short dips between the words, as in real speech; without them the page rightly takes the tone for a noisy room */
const loud=on=>{if(!ac)return;F.level=on?0.2:0;voice.gain.setTargetAtTime(F.level,ac.currentTime,0.01);};
F.loud=loud;
if(window.MediaDevices)MediaDevices.prototype.getUserMedia=async()=>{note('getUserMedia');if(F.fail==='mic')throw new DOMException('no','NotAllowedError');mic();ac.resume();return out.stream.clone()};

/* ---------- speech recognition: words come 350 ms after they were said, and only one can run ---------- */
let busy=null;
class SR extends EventTarget{
  start(){if(busy)throw new DOMException('busy','InvalidStateError');busy=this;this.t=[];this.words='';F.opens++;note('sr start');
    this.hear(F.say.shift())}
  hear(s){const x=typeof s==='string'?{text:s}:s;if(!x||!x.text)return;
    const W=x.text.split(' '),after=x.after??600,ms=x.ms??W.length*280,at=(f,t)=>this.t.push(setTimeout(f,t));let pause=0;
    const one=ms/W.length,dip=Math.min(110,one*0.4);
    W.forEach((w,i)=>{if(x.gap&&i===Math.ceil(W.length/2))pause=x.gap;const t=after+pause+one*i;at(()=>loud(true),t);at(()=>loud(false),t+one-dip);
      at(()=>{this.words=W.slice(0,i+1).join(' ');this.give()},t+one+350)})}
  give(){const r=[{transcript:this.words}];r.isFinal=false;if(this.onresult)this.onresult({results:[r],resultIndex:0})}
  end(ms){this.t.forEach(clearTimeout);if(F.level)loud(false);setTimeout(()=>{if(busy===this)busy=null;note('sr end');if(this.onend)this.onend()},ms)}
  stop(){note('sr stop');this.end(180)}
  abort(){note('sr abort');if(busy===this)this.end(60)}}
F.now=x=>{if(!busy)throw new Error('the page is not listening');busy.hear(x)};   // the learner says this now
window.SpeechRecognition=window.webkitSpeechRecognition=SR;

/* ---------- the model ---------- */
const FIX=[['I want two room','I want two rooms.','plural','Tôi muốn hai phòng.','Hai phòng thì room thêm s.'],['she don\'t like coffee','She doesn\'t like coffee.','agreement','Cô ấy không thích cà phê.','She đi với doesn\'t.'],['I go there yesterday','I went there yesterday.','tense','Hôm qua tôi đã đến đó.','Yesterday thì dùng went.']];
const fix=t=>FIX.find(f=>f[0].toLowerCase()===t.toLowerCase().replace(/[.?!]$/,''));F.fix=FIX;
F.replies=['Sure, I can help you with that. What day would you like to arrive?','Of course. That is one hundred and twenty dollars a night, Mr. Lee. Is that all right?','Great. Can I have your name, please?','Thank you very much. Your booking is ready. Goodbye!'];
F.also=()=>false;   // is this sentence right too? (talk-second.js)
F.guess=()=>({guesses:[],say:'What do you use it for?'});   // Nói vòng: the test puts its own guesser here; it gets what the model would get
const QS=['What did you eat this morning?','Where do you live?','Do you like coffee?','How do you go to work?','When do you wake up?','Why do you learn English?','What is your favorite food?','Who do you call most often?'];
function answer(b){
  const f=b.format&&b.format.properties||{},last=b.messages[b.messages.length-1].content,k=Object.keys(f),g=k.filter(x=>/^g\d$/.test(x));
  if(g.length){const n=last.split('\n').length;return Object.fromEntries(g.map(x=>[x,n>=F.goalsAt+ +x[1]]))}
  if(f.fixed){const y=!!F.also(last);return{fixed:last,meaning:'',task:y,right:y}}
  if(f.guesses){const g=F.guess(last,b);return{fits:g.guesses,...g}}
  if(f.questions)return{questions:QS};
  if(f.answers)return{answers:last.split('\n').map((l,i)=>{const said=l.replace(/^.*Answer: /,''),x=fix(said);return{n:i+1,better:x?x[1]:said,why:x?x[4]:'',vi:x?x[3]:'',type:x?x[2]:''}})};
  if(f.turns){const l=last.split('\n').map(x=>/^Learner \[(\d+)\]: (.*)/.exec(x)).filter(Boolean)[0];return{turns:l?[{n:+l[1],said:l[2],better:'Could you '+l[2].replace(/^i would like (to )?/i,'help me ')+'?',note:'Hỏi như thế này nghe lịch sự hơn.',vi:'Bạn giúp tôi việc này được không?'}]:[]}}
  if(f.fixes)return{fixes:[{said:'I go there yesterday',better:'I went there yesterday.',why:'Yesterday thì dùng went.',vi:'Hôm qua tôi đã đến đó.',type:'tense'}],phrases:[{en:'after that',vi:'sau đó'},{en:'to be honest',vi:'nói thật là'}]};
  if(f.items)return{rule:'Chuyện hôm qua thì động từ phải ở quá khứ: I went home.',items:[['Hôm qua tôi đã đi bơi.','I went swimming yesterday.','I go swimming yesterday.'],['Tối qua cô ấy đã nấu cơm.','She cooked dinner last night.','She cook dinner last night.'],['Tuần trước tôi đã mua một chiếc xe.','I bought a car last week.','I buy a car last week.'],['Hôm qua họ đã đến muộn.','They came late yesterday.','They come late yesterday.'],['Sáng nay tôi đã uống trà.','I drank tea this morning.','I drink tea this morning.'],['Năm ngoái chúng tôi đã ở Huế.','We stayed in Hue last year.','We stay in Hue last year.']].map(([vi,en,wrong])=>({vi,en:[en],wrong}))};
  if(f.better){const x=fix(last);return{better:x?x[1]:last,why:x?x[4]:'',vi:x?x[3]:'Câu này đúng rồi.',type:x?x[2]:''}}
  if(f.en)return{en:'said hello'};
  if(f.phrase)return{phrase:'',vi:'đến nơi'};
  if(f.reply)return{reply:'I would like to stay for two nights.'};
  if(f.vi)return{vi:'Được chứ, tôi có thể giúp bạn việc đó.'};
  return'OK'}
const J=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{'Content-Type':'application/json'}}),old=window.fetch,sleep=(ms,sig)=>new Promise((r,j)=>{const t=setTimeout(r,ms);if(sig)sig.addEventListener('abort',()=>{clearTimeout(t);j(new DOMException('Aborted','AbortError'))})});
let turn=0;
window.fetch=async function(u,o={}){
  const p=new URL(String(u&&u.url||u),location.href);
  if(p.pathname==='/api/backup'&&!F.backup&&location.port==='8951')return J({error:'no'},404);   // the shared server keeps no copies of tests
  if(p.pathname!=='/api/talk')return old.call(this,u,o);
  if(!o.method||o.method==='GET')return J({engine:F.engine,model:F.engine==='claude'?'claude':'gemma3:4b'});
  const b=JSON.parse(o.body);F.asked.push(b);await sleep(F.delay,o.signal);if(F.fail==='talk')return J({error:'máy đang bận'},500);
  if(!b.stream){const a=answer(b);return J({text:typeof a==='string'?a:JSON.stringify(a),engine:F.engine})}
  const said=b.messages.filter(m=>m.role==='user').length,text=/say goodbye/.test(b.messages[b.messages.length-1].content)?F.replies[3]:F.replies[Math.min(2,Math.max(0,said-1))],enc=new TextEncoder();turn++;
  /* bytes are cut anywhere, also inside a line, as a network does */
  const all=enc.encode(text.match(/.{1,7}/gs).map(d=>JSON.stringify({delta:d})+'\n').join('')+JSON.stringify({done:true,text,engine:F.engine})+'\n');
  return new Response(new ReadableStream({async start(c){try{for(let i=0;i<all.length;i+=37){await sleep(25,o.signal);c.enqueue(all.slice(i,i+37))}c.close()}catch(e){c.error(e)}}}),{headers:{'Content-Type':'application/x-ndjson'}})};
})();

/* ---------- helpers for the scripts: K, because the page's own functions (press, view, …) end up in window ---------- */
window.K={
  $:id=>document.getElementById(id),
  nap:ms=>new Promise(r=>setTimeout(r,ms)),
  pane:()=>Talk.panes.find(p=>K.$(p)&&!K.$(p).hidden),
  async until(f,what,ms=15000){const t=performance.now();for(;;){let v=null;try{v=f()}catch(e){}if(v)return v;if(performance.now()-t>ms)throw new Error('waited too long for '+what+'; state "'+Talk.T.state+'", pane '+K.pane()+': '+(K.$(K.pane())||document.body).innerText.slice(0,300));await K.nap(30)}},
  btn(root,text){const b=[...document.querySelectorAll(root+' button')].find(b=>b.getClientRects().length&&b.textContent.includes(text));if(!b)throw new Error('no button "'+text+'" in '+root+': '+[...document.querySelectorAll(root+' button')].map(b=>b.textContent).join(' / ').slice(0,300));return b},
  press:(root,text)=>wk('click',{sel:K.btn(root,text)}),
  key:(key,o)=>wk('key',{key,...o}),snap:(name,o)=>wk('snap',{name,...o}),
  async open(){await wk('click',{sel:'#mT'});await K.until(()=>!K.$('talk').hidden&&K.$('tMore').textContent,'the tab')},
  card:text=>[...document.querySelectorAll('#tScs .card')].find(c=>c.textContent.includes(text))};
