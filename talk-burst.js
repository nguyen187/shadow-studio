/* Tab Hội thoại: "Bật câu", the phrase reflex drill: a Vietnamese phrase appears with the microphone open, the learner says it
   in English within a time target. No model is needed. The first block only computes (tests/talk/burst.test.js), the second is
   the page and plugs into window.Talk. Key: studio:talkburst {items:{id:{box,due}}, runs:[…]}. */
{
const {schedule,nextTarget,startTarget,DAYS}=typeof window!=='undefined'?window.TalkLogic:require('./talk-logic.js');
/* ---------- text ---------- */
const ONES='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '),TENS='- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const words=n=>n<20?ONES[n]:n<100?TENS[Math.floor(n/10)]+(n%10?' '+ONES[n%10]:''):n<1000?ONES[Math.floor(n/100)]+' hundred'+(n%100?' '+words(n%100):''):n<1e6?words(Math.floor(n/1000))+' thousand'+(n%1000?' '+words(n%1000):''):String(n);
/* One spelling for everything that sounds the same or that speech recognition and typing write in several ways. */
const SAME={im:'i am',ive:'i have',ill:'i will',id:'i would',its:'it is',itll:'it will',thats:'that is',whats:'what is',theres:'there is',heres:'here is',lets:'let us',dont:'do not',doesnt:'does not',didnt:'did not',cant:'can not',cannot:'can not',wont:'will not',isnt:'is not',hasnt:'has not',youve:'you have',
  gonna:'going to',wanna:'want to',gotta:'got to',kinda:'kind of',lemme:'let me',cuz:'because',cause:'because',okay:'ok',alright:'all right',thanks:'thank you',neighbour:'neighbor',recognise:'recognize',
  two:'to',too:'to',four:'for',hear:'here',their:'there',buy:'by',bye:'by',meat:'meet',um:'',uh:'',umm:'',uhm:'',er:'',erm:'',ah:'',hm:'',hmm:'',mm:'',read:'red',dyed:'died'};
const norm=t=>String(t).slice(0,600).toLowerCase().replace(/[’‘`´]/g,"'").replace(/…/g,' qqq ')
  .replace(/\b([ap])\.\s?m\b\.?/g,'$1m').replace(/\bp\.\s?r\b\.?/g,'pr').replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/\$\s?(\d+(?:\.\d\d)?)/g,'$1 dollars')
  .replace(/\b(\d{1,2}):00\b/g,'$1 oclock').replace(/\b(\d{1,2})[:.](\d\d)\b/g,'$1 $2').replace(/\d+/g,m=>' '+words(+m)+' ').replace(/\bo'\s?clock\b/g,'oclock')
  .replace(/\bcan't\b/g,'can not').replace(/\bwon't\b/g,'will not').replace(/n't\b/g,' not').replace(/'m\b/g,' am').replace(/'re\b/g,' are').replace(/'ve\b/g,' have').replace(/'ll\b/g,' will').replace(/'d\b/g,' would').replace(/\blet's\b/g,'let us')
  .replace(/\b(it|that|what|there|here|he|she|who|where|how|when|dinner|light)'s\b/g,'$1 is').replace(/'/g,'').replace(/[^a-z0-9]+/g,' ').trim().split(' ').map(w=>Object.hasOwn(SAME,w)?SAME[w]:w).join(' ').replace(/\s+/g,' ')
  .replace(/\b(hundred|thousand) and\b/g,'$1').replace(/\b(linked|any|suit|near|some|pipe|air) (in|time|case|by|one|line|conditioner)\b/g,(m,a,b)=>/^(linkedin|anytime|suitcase|nearby|someone|pipeline|airconditioner)$/.test(a+b)?a+b:m).replace(/\bis been\b/g,'has been').replace(/^were (?=\w+ing\b)/,'we are ').replace(/\ba little( bit)?\b/g,'a bit').trim();

/* ---------- grading ---------- */
/* Other wordings that are just as right and as natural for the Vietnamese prompt. Everything else has to be the phrase itself. */
const ALSO={
  'What do you recommend?':['What would you recommend?'],
  'Could we get the bill, please?':['Could we have the bill?','Could we get the check?','Could we have the check?'],
  'Can I pay by card?':['Can I pay with a card?','Can I pay with card?','Can I pay by credit card?','Can I pay with a credit card?'],
  'How often should I take it?':['How often do I take it?'],'How often do I take it?':['How often should I take it?'],
  'Are the bills included?':['Are bills included?'],'Would you take 750?':['Would you take seven fifty?','Would you take 750 dollars?'],
  "I've lost my card.":['I lost my card.'],'I last used it yesterday.':['The last time I used it was yesterday.'],
  "I've got a sore throat.":['I have a sore throat.'],'Before or after food?':['Before or after meals?','Before or after eating?'],
  'How much is it?':['How much is that?','How much does it cost?','How much will it be?'],'How much is a membership?':['How much is the membership?','How much does a membership cost?'],
  'What time do you open?':['When do you open?'],'Can I cancel anytime?':['Can I cancel at any time?'],"My package hasn't arrived.":["My package hasn't arrived yet."],
  'My internet is down.':['The internet is down.',"My internet isn't working."],"I've already restarted it.":['I already restarted it.'],
  "I'm sorry to bother you, but…":['Sorry to bother you, but…'],"It's been really noisy.":["It's been very noisy."],"I can't sleep because of it.":["I can't sleep because of that."],
  'For two nights, from Friday.':['42 nights, from Friday.','Two nights, from Friday.','For two nights, starting Friday.'],   // 42: what recognition may write for "for two"
  'How much is it per night?':['How much is it a night?','How much per night?'],'That sounds good.':['Sounds good.','That sounds great.'],
  'Could I have a window seat?':['Could I get a window seat?'],'Which gate is it?':['What gate is it?'],'What time is boarding?':['When is boarding?'],
  'How much will it be?':['How much will that be?','How much will it cost?'],'Excuse me, how do I get to…?':['Excuse me, how can I get to…?'],
  "You've been a great help.":["You've been very helpful."],'It has a red ribbon on it.':["There's a red ribbon on it."],'When will I get it back?':['When can I get it back?'],
  "I'm here on vacation.":["I'm on vacation."],"I've finished the…":['I finished the…'],'Could someone help me with…?':['Could anyone help me with…?'],
  'When is the daily meeting?':['What time is the daily meeting?'],'How do I get access to…?':['How can I get access to…?'],'From Monday to Wednesday.':['From Monday through Wednesday.','Monday to Wednesday.'],
  'Could we test it first?':['Could we try it first?'],'I did it this way because…':['I did it like this because…'],'That makes sense.':['Makes sense.'],
  'I built a pipeline that…':['I built a pipeline to…'],"I'm looking for a role where…":["I'm looking for a position where…","I'm looking for a job where…"],
  'The problem was that…':['The problem was…'],'What I learned was…':['What I learned is…'],"What's the salary for this role?":["What's the salary for this position?"],
  'Can I have a few days to decide?':['Can I have a few days to think?','Can I have a few days to think about it?'],"Thank you, I'm really happy.":["Thank you, I'm very happy."],
  'How do you like it so far?':['How are you finding it so far?'],'What do you do for fun?':['What do you do in your free time?'],'Do you want to grab lunch?':['Do you want to get lunch?','Do you want to have lunch?'],
  'Are you free on Saturday?':['Are you free Saturday?','Are you free this Saturday?'],"How about seven o'clock?":['How about seven?','How about 7 p.m.?'],
  'What do you do?':['What do you do for work?','What do you do for a living?'],'That sounds interesting.':['Sounds interesting.'],
  "I'm so sorry I'm late.":["I'm sorry I'm late.","I'm really sorry I'm late.","Sorry I'm late."],'I got stuck in traffic.':['I was stuck in traffic.'],"Dinner's on me.":['Dinners on me.'],
  'Thanks for having me.':['Thanks for inviting me.'],'You have a lovely home.':['You have a beautiful home.','You have a lovely house.'],'This is delicious!':["It's delicious!"],
  'Can I help with the dishes?':['Can I help you with the dishes?'],
  'Could I get a glass of…?':['Could I have a glass of…?'],'Does it have any… in it?':['Does it have any…?','Does this have any… in it?','Does this have any…?'],
  'It started on Monday.':['It started Monday.'],"I'd like a refund, please.":["I'd like to get a refund."],"Here's my receipt.":['This is my receipt.'],
  'Is there a fee?':['Is there any fee?','Is there a fee for that?'],'Is there a joining fee?':['Is there a sign-up fee?','Is there a join in fee?'],
  'Can you leave it with a neighbor?':['Can you leave it with my neighbor?'],'Is breakfast included?':['Is the breakfast included?'],'How long will it take?':['How long does it take?'],
  'You can drop me off here.':['You can drop me here.'],"The air conditioner isn't working.":["The air conditioning isn't working.","The AC isn't working.","The A.C. isn't working."],
  "I'm staying for ten days.":["I'm staying ten days."],'My phone died.':['My phone is dead.',"My phone's dead."],"Hi, I'm… Nice to meet you.":['Hi, my name is… Nice to meet you.'],"Nice to meet you, I'm…":['Nice to meet you, my name is…'],
  'Lan can cover for me.':['Land can cover for me.','Lynn can cover for me.','Lane can cover for me.','Lam can cover for me.']};   // how recognition may write the name
const LEAD='(?:(?:well|so|ok|yes|yeah|oh|hi|hello|hey|and|but|now|actually|sorry|please|excuse me|thank you|let me (?:think|see)|i think) )*',TAIL='(?: (?:please|thank you|ok|sir|maam))*';
/* The phrase as a pattern over norm(). Word borders are free inside it ("carry on", "linked in"); a slot takes any words, or none.
   Can/could/may I (we) all ask for the same thing, and so do can/could/would/will you, so a phrase with "can" or "could" takes
   each of them. A phrase with "would you" stays: "Could you take 750?" asks something else. */
function pattern(en){
  const w=norm(en).split(' ');let out='';
  w.forEach((x,i)=>{const next=w[i+1],prev=w[i-1];
    if(x==='qqq'){out+='(?: .{1,200}?)?';return}
    let p=x;
    if(/^(can|could)$/.test(x)&&/^(i|we)$/.test(next))p='(?:can|could|may)';
    else if(/^(can|could)$/.test(x)&&/^(you|someone|anyone)$/.test(next))p='(?:can|could|would|will)';
    else if(next==='qqq'&&x==='a')p='(?:a|an)';                                  // "as an engineer"
    else if(next==='qqq'&&x==='the')p='(?:the|a|an|my|our|some|this|that)';      // "I'll have a salad"
    if(x==='please')out+='(?: please)?';
    else if(!i&&/^(so|hi)$/.test(x))out+=`(?:${x} )?`;                           // only an opener: the sentence is right without it
    else out+=(prev==='qqq'?' ':i&&!(i===1&&/^(so|hi)$/.test(prev))?' ?':'')+p});
  return out}
const memo=new Map(),ask=en=>{let r=memo.get(en);if(!r)memo.set(en,r=new RegExp('^'+LEAD+pattern(en)+TAIL+'$'));return r};
/* Is what was said the phrase? same: it is the phrase itself, not another right wording. others: phrases with the same Vietnamese. */
function judge(en,said,others=[]){
  const raw=norm(said),s=raw.replace(/\b(\w+)( \1\b)+/g,'$1');if(!s)return{ok:false,same:false};   // "by by card"
  const t=s.split(' '),flat=x=>x.replace(/\b(could|may)\b/g,'can');
  const hit=e=>{const re=ask(e);if(re.test(raw)||re.test(s))return true;
    const start=flat(norm(e).split(' qqq')[0]);   // started again: "Can I pay… can I pay by card"
    for(let i=1;i<t.length;i++)if((start+' ').startsWith(flat(t.slice(0,i).join(' '))+' ')&&re.test(t.slice(i).join(' ')))return true;return false};
  if(hit(en))return{ok:true,same:true};
  return{ok:[...(ALSO[en]||[]),...others,...others.flatMap(o=>ALSO[o]||[])].some(hit),same:false}}

/* ---------- time ---------- */
/* Seconds to read the Vietnamese prompt silently: a start plus about 5 syllables a second. Taken off, so long phrases are not slower. */
const readTime=vi=>Math.round((0.3+0.2*String(vi).replace(/…/g,' ').split(/\s+/).filter(x=>/[\p{L}\d]/u.test(x)).length)*10)/10;
const think=(react,vi)=>react==null?null:Math.max(0.1,Math.round((react-readTime(vi))*100)/100);
const firstThink=list=>list.length?startTarget(list):3;

/* ---------- days ---------- */
/* res: fast, slow, untimed (right, but typed or not measured) or wrong. Fast moves up; slow moves one step down, so the phrase comes
   back sooner; untimed moves up to 7 days at most, because speed was not shown. missed: it was wrong earlier in this round. */
function after(item,res,missed,day){
  const x={box:item.box,due:item.due};if(res==='wrong')return schedule(x,false,missed,day);if(x.due>day)return x;
  if(res==='slow'){const box=missed?0:Math.max(0,x.box-1);return{box,due:day+DAYS[Math.max(1,box)-1]}}
  const n=schedule(x,true,missed,day);return res==='untimed'&&n.box>3?{box:3,due:day+DAYS[2]}:n}
/* The cards of a round: {p, learn}. Due phrases first, then new ones in small groups: heard first, asked after the rest of the group.
   With nothing due and nothing new, the phrases whose day comes first. */
function plan(pool,items,day,size=10){
  const has=p=>Object.hasOwn(items,p.id),due=pool.filter(p=>has(p)&&items[p.id].due<=day).sort((a,b)=>items[a.id].due-items[b.id].due||items[a.id].box-items[b.id].box).slice(0,size);
  const fresh=pool.filter(p=>!has(p)).slice(0,size-due.length),card=p=>({p}),learn=p=>({p,learn:true});
  if(!due.length&&!fresh.length)return pool.filter(has).sort((a,b)=>items[a.id].due-items[b.id].due).slice(0,size).map(card);
  if(fresh.length===1)return[learn(fresh[0]),...due.map(card),card(fresh[0])];
  const out=due.map(card);for(let i=0;i<fresh.length;){const g=fresh.slice(i,fresh.length-i===4?i+4:i+3);i+=g.length;out.push(...g.map(learn),...g.map(card))}
  return out}
/* Where a missed or slow phrase comes back: after three other cards when there are that many. */
const back=(queue,card)=>[...queue.slice(0,3),card,...queue.slice(3)];

/* ---------- phrases and saved values ---------- */
function phrases(scs){const seen=new Set(),out=[];for(const s of scs)for(const p of Array.isArray(s.phrases)?s.phrases:[]){if(!p||!p[0]||!p[1])continue;const id=norm(p[0]).replace(/\bqqq\b/g,'…');if(seen.has(id))continue;seen.add(id);out.push({id,en:p[0],vi:p[1],sc:s.vi})}return out}
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),num=x=>typeof x==='number'&&isFinite(x);
function readBurst(v){const items={};let n=0;if(obj(v)&&obj(v.items))for(const [k,x] of Object.entries(v.items))if(k!=='__proto__'&&obj(x)&&num(x.box)&&num(x.due)&&n++<1000)items[k]={box:Math.min(DAYS.length,Math.max(0,Math.round(x.box))),due:x.due};
  return{items,runs:(obj(v)&&Array.isArray(v.runs)?v.runs:[]).filter(x=>obj(x)&&num(x.at)&&(x.react==null||num(x.react))).slice(-50)}}
/* What the voice reads: an empty slot at the end is not read, one in the middle is a pause. */
const aloud=en=>en.replace(/,?\s*…(?=[?.!]?$)/,'').replace(/…/g,'... ').replace(/\s+/g,' ').trim();

const B={norm,judge,ALSO,readTime,think,firstThink,after,plan,back,phrases,readBurst,aloud,nextTarget};
if(typeof window!=='undefined')window.BurstLogic=B;else module.exports=B;
}

if(typeof window!=='undefined'){
const {$,esc,LS}=window.Studio,X=window.Talk,{T,s1,say}=X,{judge,readTime,think,firstThink,after,plan,back,phrases,readBurst,aloud,nextTarget}=window.BurstLogic;
const KEY='studio:talkburst',TITLE='<h2>Bật câu</h2>',all=()=>[...(X.mine?X.mine():[]),...(window.TALK_SCENARIOS||[])],el=$('tBurst');
const saved=()=>readBurst(LS.get(KEY,null)),today=()=>{const d=new Date();return Math.floor((d-d.getTimezoneOffset()*6e4)/864e5)};
const pool=about=>about&&typeof about==='object'?phrases([about]):phrases(all().filter(s=>!about||s.cat===about));
const dueIn=about=>{const {items}=saved(),t=today();return pool(about).filter(p=>Object.hasOwn(items,p.id)&&items[p.id].due<=t).length};
const btn=([t,a,c])=>`<button class="btn${c?' '+c:''}" data-u="${a}">${t}</button>`,pane=(html,btns)=>{el.innerHTML=TITLE+html+`<div class="row">${btns.map(btn).join('')}</div>`};
let R=null,typing=false;   // R: the running round {about, name, pool, queue, c, log, think, quiet, note, live}

/* about: a scenario, or a category key ('' = all). */
X.burst=about=>{
  X.stop();const s=about&&typeof about==='object'?about:null;R={about:about||'',name:s?s.vi:X.catName(about)||'mọi chủ đề',pool:pool(about),live:false};
  if(!R.pool.length){pane(`<p><b>${esc(R.name)}</b> chưa có câu mẫu để luyện. Hãy luyện câu của các chủ đề khác.</p>`,[['Luyện mọi chủ đề','all','hot'],['Quay lại','back']]);X.show('tBurst');return}
  const {items,runs}=saved(),n=dueIn(about),fresh=R.pool.filter(p=>!Object.hasOwn(items,p.id)).length;
  pane(`<p>Màn hình hiện một câu tiếng Việt, bạn nói ngay câu đó bằng tiếng Anh. Câu mới thì được nghe và nói theo trước, lát sau mới hỏi lại. Chỗ có dấu … điền gì cũng được.</p>
   <p><b>${esc(R.name)}</b>: ${n?`${n} câu đến hạn ôn`:'không có câu nào đến hạn'}, ${fresh?`${fresh} câu mới`:'không còn câu mới'}.${!n&&!fresh?' Vẫn luyện thêm được, lịch ôn giữ nguyên trừ câu nào nói sai.':''}</p>
   <label class="bq-t"><input type="checkbox" id="bqType"${typing?' checked':''}> Gõ thay vì nói</label>${X.chart(runs,'Thời gian nghĩ, đã trừ lúc đọc')}`,[['Bắt đầu <kbd>Space</kbd>','go','hot'],['Quay lại','back']]);X.show('tBurst')};
async function go(){
  X.unlock();X.stop();const r=R={...R,end:0,drawn:false},k=T.tok,b=$('bqType'),{items,runs}=saved();if(b)typing=b.checked;
  Object.assign(r,{queue:plan(r.pool,items,today()),log:new Map(),think:firstThink(runs.filter(x=>x.react!=null).map(x=>x.react)),quiet:0,note:'',live:true,c:null});r.all=new Set(r.queue.map(c=>c.p.id)).size;
  if(!typing){pane('<div class="tst" role="status">Cho phép micro nếu trình duyệt hỏi…</div>',[['Dừng','back']]);const ok=await X.mic();if(k!==T.tok)return;
    if(!ok){typing=true;r.note='Không dùng được micro nên bài này chuyển sang gõ.'}}
  next(true)}

/* ---------- one card ---------- */
const st=t=>{const e=$('bqSt');if(e)e.textContent=t};
/* Draws the card. en: the English line as HTML, or '' while it is asked. */
function view({en='',info='',btns=[],form=true}){
  const r=R,c=r.c;r.shown=en?performance.now():0;const left=new Set([c.p.id,...r.queue.map(x=>x.p.id)]).size;
  el.innerHTML=`<div class="hd"><b>${c.learn?'Câu mới: nghe rồi nói theo':'Nói bằng tiếng Anh'}</b><span>Còn ${left}/${r.all} câu</span></div>${r.note?`<p class="hint">${esc(r.note)}</p>`:''}
   <p class="line bq-vi" data-focus tabindex="-1">${esc(c.p.vi)}</p><p class="hint bq-sc">${esc(c.p.sc)}${/…/.test(c.p.en)?' · chỗ … điền gì cũng được':''}</p>
   ${en?`<p class="tans bq-en" lang="en">${en}</p>`:''}${info?`<div class="bq-in">${info}</div>`:''}<div class="tbar" id="bqBar" aria-hidden="true" hidden><i></i></div><div class="tst" id="bqSt"${en?' role="status"':''}></div>
   <div class="row">${btns.map(btn).join('')}${form?`<form class="tin" id="bqForm"><input id="bqTxt" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${en?'Gõ lại câu này…':typing?'Gõ câu tiếng Anh…':'Hoặc gõ câu tiếng Anh…'}" aria-label="Gõ câu tiếng Anh"><button class="btn" type="submit">${en?'Tiếp':'Chấm'}</button></form>`:''}${typing?btn(['🎙 Dùng micro','mic']):''}${btn(['Dừng','end'])}</div>`;
  r.note='';if(el.hidden)X.show('tBurst');
  if(form){const i=$('bqTxt'),hold=()=>{if(T.state==='listen'){X.stop();T.state='type';$('bqBar').hidden=true;st('Gõ xong bấm Enter, hoặc bấm Nói.');const b=el.querySelector('[data-u=press]');if(b){b.innerHTML='● Nói <kbd>Space</kbd>';b.className='btn pri'}}};i.onfocus=hold;i.oninput=()=>{if(i.value.trim())hold()};
    $('bqForm').onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(en){X.stop();next()}else if(t&&/^(listen|type)$/.test(T.state)){X.stop();answer(t,null,null,true)}}}
  (typing&&form?$('bqTxt'):el.querySelector('.bq-vi')).focus({preventScroll:true})}
function next(first){
  X.stop();const r=R;if(!r.queue.length)return finish();r.c=r.queue.shift();if(first)X.show('tBurst');
  if(r.c.learn){view({en:esc(r.c.p.en),btns:typing?[]:[['Tiếp <kbd>Space</kbd>','press','pri']],form:typing});follow(2)}else prompt()}
const later=ms=>{T.state='next';const k=T.tok;setTimeout(()=>{if(k===T.tok)next()},ms)};
/* The microphone failed in the middle: go on by typing. */
const toType=m=>{typing=true;T.state='';R.note=m;R.queue.unshift(R.c);next()};

/* Says the phrase, then the learner says it too. tries: how often in all while it is not right yet. Nothing is graded here. */
async function follow(tries,lead=''){
  const c=R.c,k=T.tok;T.state='speak';st(lead+'🔊 Nghe…');const end=await X.speak(aloud(c.p.en),X.level().rate);if(k!==T.tok)return;
  if(typing){T.state='next';st('Gõ lại câu này rồi bấm Enter, hoặc bấm Tiếp.');return}
  T.state='listen';const bar=$('bqBar');
  X.hear(end,{live(x,ms,loud,left){if(!X.ending(bar,left))bar.hidden=true;st(x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':'🎙 Nói theo đi!');if(!x&&ms>(loud?14000:7000)&&T.hear)T.hear.finish()},
    closing(){T.state='wait';bar.hidden=true},fail(m){if(c.learn)return toType(m);typing=true;T.state='next';st(m)},
    done(x){if(x)R.quiet=0;const ok=!!x&&judge(c.p.en,x).ok;if(x&&!ok&&tries>1)return follow(tries-1,`Máy nghe: “${x}”. Nghe lại nhé. `);
      if(!x&&c.learn&&++R.quiet>=2)return rest();st(ok?'✓ Đúng rồi.':x?`Máy nghe: “${x}”.${c.said&&!c.undo?'':' Lát nữa thử lại.'}`:'Chưa nghe ra chữ nào.');later(900)}})}

/* The Vietnamese prompt with the microphone open. again: the sound was heard but no words came, so it listens once more. */
function prompt(again,note='Chưa nghe ra chữ nào. Nói lại nhé.'){
  const r=R,c=r.c;c.target=Math.round((readTime(c.p.vi)+r.think)*10)/10;
  if(!again)view({btns:[...(typing?[]:[['■ Nói xong <kbd>Space</kbd>','press','rec']]),['Xem đáp án','skip']]});
  if(typing){T.state='type';st('Gõ câu này bằng tiếng Anh.');return}
  const from=again?0:performance.now(),g=c.target,bar=$('bqBar');let sound=false;T.state='listen';st(again?note:'🎙 …');
  X.hear(from,{live(x,ms,loud,left){const w=ms/1000;sound=sound||loud;if(!X.ending(bar,left)){bar.hidden=again||!!x||loud;if(!bar.hidden){bar.firstElementChild.style.width=Math.min(100,w/g*100)+'%';bar.classList.toggle('late',w>g)}}
      if(x||loud||!again)st(x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':`🎙 Nói đi! ${s1(w)} / ${s1(g)}`);if(!x&&w>g+(loud?14:6)&&T.hear)T.hear.finish()},
    closing(){T.state='wait';bar.hidden=true},fail:toType,
    done(said,react,fl){if(!said&&sound&&!again)return prompt(true);if(!said&&!sound&&++r.quiet>=2)return rest();if(said)r.quiet=0;answer(said,react,fl)}})}

function answer(said,react,fl,typed){
  const r=R,c=r.c,p=c.p,card={kind:'burst',vi:p.vi,en:p.en,where:p.sc};let j=said?judge(p.en,said,phrases(all()).filter(q=>q.vi===p.vi&&q.en!==p.en).map(q=>q.en)):{ok:false};if(said&&!j.ok&&X.second.knows(card,said))j={ok:true,same:false};
  c.said=said;c.react=react;c.typed=!!typed;c.stuck=!/…/.test(p.en)&&!!fl&&fl.pauses.length>0;   // a long pause inside a fixed phrase is not a reflex either
  c.undo={item:saved().items[p.id]||null,log:r.log.get(p.id)};
  if(j.ok)return right(j.same);wrong();if(said)X.second(card,said).then(yes=>{if(yes)also(r,c)})}
const rightKind=c=>c.react!=null&&c.react>c.target||c.stuck?'slow':c.react==null?'untimed':'fast';
/* Saves one answer at once, so leaving in the middle loses nothing. */
function record(res,r=R,c=r.c){
  const p=c.p,day=today(),old=r.log.get(p.id),was=saved().items[p.id]||{box:0,due:day},l=old?{...old}:{p,first:res,said:c.said,typed:c.typed,react:c.react,target:c.target,asked:0,missed:false};
  const item=after(was,res,l.missed,day);l.asked++;l.last=res;if(res==='wrong')l.missed=true;r.log.set(p.id,l);if(!c.keep)put(p.id,item);c.put=l;c.item=JSON.stringify(saved().items[p.id]);
  if(!old){if(res!=='wrong'&&c.react!=null)r.think=nextTarget(r.think,think(c.react,p.vi));else if(!c.said)r.think=nextTarget(r.think,Infinity)}   // only the first answer shows the reflex
  if(res==='wrong'?l.asked<3:res==='slow'&&!old)r.queue=back(r.queue,c.again={p})}
function put(id,item){const v=saved();if(item)v.items[id]=item;else delete v.items[id];LS.set(KEY,v)}
async function right(same,mine){
  const c=R.c,res=rightKind(c);record(res);const tm=c.react!=null?`${s1(c.react)} / ${s1(c.target)}`:'';
  const text=res==='slow'?`Đúng nhưng chậm${tm?': '+tm:''}${c.stuck?', ngừng lâu giữa câu':''}.${R.queue.some(x=>x.p===c.p)?' Lát nữa hỏi lại.':''}`:`✓ ${mine?'Đã tính là đúng':'Đúng'}${tm?': '+tm:''}.`;
  view({en:esc(c.p.en),info:same||mine?'':'<p class="hint">Cách nói của bạn cũng đúng. Đây là câu mẫu.</p>',btns:[['Tiếp <kbd>Space</kbd>','press','pri']],form:false});st(text);
  T.state='speak';const k=T.tok;await X.speak(aloud(c.p.en),X.level().rate);if(k===T.tok)later(700)}
function wrong(){
  const c=R.c;record('wrong');
  view({en:c.said?X.mark(c.p.en,c.said):esc(c.p.en),info:`<p class="hint">${c.said?`Chưa khớp câu mẫu. ${c.typed?'Bạn gõ':'Máy nghe'}: <span lang="en">${esc(c.said)}</span>`:'Chưa nói được câu này.'}</p>`,btns:[...(typing?[]:[['Tiếp <kbd>Space</kbd>','press','pri']]),...(c.said?[[c.typed?'Tính là đúng':'Máy nghe nhầm, tôi nói đúng','mine']]:[])],form:typing});
  follow(1)}
/* Takes a miss back: the log, the repeat in the round and the day of the phrase, unless that was changed since. false: nothing to take back, or the phrase was asked again. */
function takeBack(r,c){const u=c.undo,id=c.p.id;if(!u||!c.said||r.log.get(id)!==c.put)return false;c.undo=null;r.queue=r.queue.filter(x=>x!==c.again);if(u.log)r.log.set(id,u.log);else r.log.delete(id);
  c.keep=JSON.stringify(saved().items[id])!==c.item;if(!c.keep)put(id,u.item);return true}
/* Recognition was wrong: count the answer as right, with the time that was measured. */
function mine(){if(takeBack(R,R.c)){X.stop();right(true,true)}}
/* The list refused the answer, but it is right too (talk-second.js): the miss is taken back wherever the round is by now, and the card changes only when it is still the one on the screen. */
function also(r,c){
  if(!takeBack(r,c))return;const res=rightKind(c);record(res,r,c);if(r.end)return total(r);if(R!==r||r.c!==c||!r.live||!r.shown||el.hidden)return;
  X.second.show(el,c.p.en,c.said,res==='slow'&&c.react!=null?` Nhưng chậm: ${s1(c.react)} / ${s1(c.target)}.`:'')}
/* Nobody answered twice: do not keep listening to an empty room. */
function rest(){X.stop();R.queue.unshift(R.c);R.live=false;pane('<p>Đang tạm dừng vì không nghe thấy bạn nói.</p>',[['Tiếp tục','resume','hot'],['Kết thúc','end']]);X.show('tBurst')}

/* ---------- end of the round ---------- */
function leave(){const a=R&&R.about;X.stop();R=null;a&&typeof a==='object'?X.prep(a.id):X.pick()}
function finish(){
  X.stop();const r=R;r.live=false;if(!r.log.size)return leave();
  r.end=Date.now();r.prev=saved().runs.findLast(x=>x.react!=null);total(r)}
/* Saves the score of the round and shows it. Once more when a second opinion comes after the end: the saved score is replaced, and shown only when it is still on the screen. */
function total(r){
  const A=[...r.log.values()],old=r.prev,again=r.drawn;r.drawn=true;
  const ms=A.filter(a=>a.first!=='wrong'&&a.react!=null).map(a=>think(a.react,a.p.vi)),avg=ms.length?ms.reduce((a,b)=>a+b,0)/ms.length:null,n=k=>A.filter(a=>a.first===k).length,ok=A.length-n('wrong'),v=saved(),i=v.runs.findIndex(x=>x.at===r.end);if(again&&i<0)return;
  const run={at:r.end,about:typeof r.about==='object'?r.about.id:r.about,react:avg==null?null:Math.round(avg*100)/100,n:A.length,ok,slow:n('slow')};v.runs=(again?v.runs.with(i,run):[...v.runs,run]).slice(-50);LS.set(KEY,v);if(again&&(R!==r||r.live||el.hidden))return;const at=again&&el.contains(document.activeElement)&&document.activeElement.dataset.u;
  const todo=A.filter(a=>a.first==='wrong'||a.first==='slow').sort((a,b)=>(a.last==='wrong'?0:a.first==='wrong'?1:2)-(b.last==='wrong'?0:b.first==='wrong'?1:2)),why=a=>a.first==='wrong'?(a.last==='wrong'?'Vẫn chưa đúng':'Sai lần đầu, sau đó đúng')+(a.said?`. ${a.typed?'Bạn gõ':'Máy nghe'}: <span lang="en">${esc(a.said)}</span>`:''):`Đúng nhưng chậm${a.react!=null?`: ${s1(a.react)} / ${s1(a.target)}`:''}`;
  const more=dueIn(r.about)+r.pool.filter(p=>!Object.hasOwn(v.items,p.id)).length;
  pane(`<div class="tsum"><div><b>${ok}/${A.length}</b>câu đúng ngay lần đầu</div><div><b>${n('slow')}</b>câu đúng nhưng chậm</div><div><b>${avg!=null?s1(avg):'–'}</b>nghĩ trung bình, đã trừ lúc đọc${avg!=null&&old?` (lần trước ${s1(old.react)})`:''}</div></div>${X.chart(v.runs,'Thời gian nghĩ, đã trừ lúc đọc')}
   ${todo.length?`<p class="tcap">Câu cần luyện thêm</p><ul class="tph">${todo.map(a=>`<li>${say(aloud(a.p.en))}<span><b lang="en">${esc(a.p.en)}</b><br><span class="hint">${esc(a.p.vi)}<br>${why(a)}</span></span></li>`).join('')}</ul>`:'<p>Lượt này không có câu nào sai hay chậm.</p>'}
   <p class="hint">${more?`Còn ${more} câu đến hạn hoặc chưa học.`:'Hôm nay đã xong phần này.'} Câu nhanh và đúng sẽ quay lại sau 1, 3, 7, 16 ngày…, câu chậm quay lại sớm hơn.</p>`,[[more?'Làm lượt nữa':'Luyện thêm','go','hot'],['Quay lại','back']]);if(!again)X.show('tBurst');else if(at)el.querySelector(`[data-u=${at}]`)?.focus({preventScroll:true})}

/* Tiếp goes on at once, also while the voice speaks or the page listens; not in the first half second, when the press was still meant for the question. */
function press(){if(R.shown){if(performance.now()-R.shown>500)next()}else if(T.state==='listen'){if(T.hear)T.hear.finish()}
  else if(T.state==='type'&&!typing){X.unlock();const b=el.querySelector('[data-u=press]');b.innerHTML='■ Nói xong <kbd>Space</kbd>';b.className='btn rec';prompt(true,'🎙 Nói đi!')}}   // went to the text box and came back: not timed
X.tools.push({id:'burst',label:'🔥 Bật câu',title:'Thấy câu tiếng Việt, nói ngay tiếng Anh',open:()=>X.burst(X.cat()),count:()=>dueIn(X.cat())});
X.spaces.push(()=>{if(el.hidden||!R||!R.live)return false;press();return true});
el.addEventListener('click',e=>{const b=e.target.closest('[data-u]');if(!b||e.detail>1||!R)return;const a=b.dataset.u;
  if(a==='go')go();else if(a==='all')X.burst('');else if(a==='back')leave();else if(a==='press')press();else if(a==='end')finish();else if(a==='mine')mine();
  else if(a==='skip'){if(/^(listen|type)$/.test(T.state)){X.stop();R.quiet=0;answer('',null)}}
  else if(a==='resume'){X.unlock();R.quiet=0;R.live=true;next(true)}
  else if(a==='mic'){X.unlock();typing=false;if(T.state==='type')R.queue.unshift(R.c);next()}});
}
