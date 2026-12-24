/* Tab Hội thoại: "Hỏi nhanh đáp nhanh", a reflex drill. One model call writes 8 questions, they are asked one after another
   with nothing in between, and one call corrects all answers at the end. Plugs into window.Talk. Key: studio:talkfast. */
{
const {$,esc,LS,toast,compare}=window.Studio,X=window.Talk,{T,s1,say}=X,{questionList,pickFixes,nextTarget,startTarget,readRuns,readHist}=window.TalkLogic;
const runs=()=>readRuns(LS.get('studio:talkfast',[])),COUNT=8,GIVEUP=12000,TITLE='<h2>Hỏi nhanh đáp nhanh</h2>';
const THEMES={daily:'everyday life at home, shopping, food and health',travel:'travel and holidays',work:'work and colleagues',interview:'what an interviewer asks a candidate in a job interview (their work or studies, strengths, experience, plans), not questions about interviews',social:'friends, hobbies and small talk'};
let R=null;   // the running drill: {about, theme, qs, i, target, log}
const pane=(html,btns)=>{$('tFast').innerHTML=TITLE+html+(btns?`<div class="row">${btns.map(([t,a,c])=>`<button class="btn${c?' '+c:''}" data-f="${a}">${t}</button>`).join('')}</div>`:'');
  if(!$('tFast').hidden&&document.activeElement===document.body){const h=$('tFast').querySelector('h2');h.tabIndex=-1;h.focus({preventScroll:true})}};   // the button that had the focus is gone
const recent=()=>startTarget([...runs(),...Object.values(readHist(LS.get('studio:talkhist',{}))).flat()].filter(x=>x.react!=null).sort((a,b)=>a.at-b.at).map(x=>x.react));
/* about: a scenario, or a category key ('' = all). */
X.fast=about=>{X.stop();const s=typeof about==='object'?about:null,h=runs();
  R={about,name:s?s.vi:THEMES[about]&&X.catName(about)||'mọi chủ đề',theme:s?`The questions are what this partner could ask: ${s.role}. They are asked to a ${s.me}. Do not use facts that only the partner knows.`:`Topic: ${THEMES[about]||'a mix of everyday life, travel, work and free time'}.`};
  pane(`<p>Máy hỏi liền ${COUNT} câu ngắn về <b>${esc(R.name)}</b>. Nghe xong là đáp ngay một câu, đáp xong máy hỏi câu kế. Sửa lỗi để đến cuối.</p><p>Mục tiêu đầu tiên: mở miệng trong <b>${s1(recent())}</b>. Đáp nhanh thì mục tiêu ngắn lại, chậm thì dài thêm.</p>${X.chart(h,'Thời gian mở miệng ở bài này')}`,[['Bắt đầu <kbd>Space</kbd>','go','hot'],['Quay lại','back']]);X.show('tFast')};
const noMic=()=>pane('<p>Bài này cần micro và nhận dạng giọng nói. Cho phép micro (Safari: menu Safari → Cài đặt cho localhost → Micro), hoặc chạy “Kiểm tra micro và loa”.</p>',[['Thử lại','go','hot'],['Quay lại','back']]);
async function go(){
  X.unlock();X.stop();const r=R,k=T.tok,L=X.level(),gone=()=>k!==T.tok;T.state='fast';r.qs=null;
  pane(`<div class="tst" id="fSt" role="status">Đang soạn câu hỏi…</div>`,[['Dừng','back']]);const t0=performance.now(),clock=setInterval(()=>{const e=$('fSt');if(gone()||!e||r.qs)clearInterval(clock);else e.textContent=`Đang soạn câu hỏi… ${Math.round((performance.now()-t0)/1000)}s`},1000);
  const old=runs().slice(-3).flatMap(x=>x.qs||[]),mic=X.mic();mic.then(ok=>{if(!ok&&!gone()){X.stop();noMic()}});let qs=null,why='';
  for(let i=0;i<2&&!qs;i++)try{qs=questionList(await X.ask([{role:'system',content:`You write questions for a speaking reflex drill for a learner of English. Write exactly ${COUNT} short spoken questions, at most 10 words each. Each stands alone, is about something different, and can be answered at once in one sentence from the learner's own life or imagination, without special knowledge. Mix yes/no, what, where, when, how and why questions. Correct, natural English. ${L.text}`},
    {role:'user',content:r.theme+(old.length?`\n\nDo not ask these again:\n${old.map(q=>'- '+q).join('\n')}`:'')}],{temperature:1,format:{type:'object',properties:{questions:{type:'array',items:{type:'string'},minItems:COUNT,maxItems:COUNT}},required:['questions']}}),COUNT);if(gone())return;if(!qs)why='máy soạn chưa đúng'}catch(e){if(gone())return;why=e.message;break}
  if(!qs){T.state='';clearInterval(clock);pane(`<p>Chưa soạn được câu hỏi (${esc(why)}). Bài này cần Claude hoặc Ollama đang chạy.</p>`,[['Thử lại','go','hot'],['Quay lại','back']]);return}
  r.qs=qs;await mic;if(gone())return;
  Object.assign(r,{i:0,target:recent(),log:[],rate:L.rate});ask()}
async function ask(){
  const r=R,k=T.tok,q=r.qs[r.i],hide=$('tHide').checked;
  pane(`<div class="hd"><b>Câu ${r.i+1}/${r.qs.length}</b><span>Mục tiêu: ${s1(r.target)}</span></div><p class="line${hide?' blur':''}" lang="en">${esc(q)}</p><div class="tbar" id="fBar" aria-hidden="true" hidden><i></i></div><div class="tst" id="fSt">🔊 Nghe…</div>`,[['Ngắt lời <kbd>Space</kbd>','next'],['Bỏ qua câu này','skip'],['Dừng','stop']]);
  if(!r.i)X.show('tFast');T.state='speak';const end=await X.speak(q,r.rate);if(k!==T.tok)return;
  T.state='listen';const g=r.target,bar=$('fBar'),st=$('fSt'),b=$('tFast').querySelector('[data-f=next]');b.innerHTML='■ Nói xong <kbd>Space</kbd>';b.className='btn rec';
  X.hear(end,{live(x,ms,loud,left){const w=ms/1000;if(!X.ending(bar,left)){bar.hidden=!!x||loud;if(!bar.hidden){bar.firstElementChild.style.width=Math.min(100,w/g*100)+'%';bar.classList.toggle('late',w>g)}}
      st.textContent=x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':`🎙 Đáp đi! ${s1(w)} / ${s1(g)}`;if(!x&&!loud&&ms>GIVEUP&&T.hear)T.hear.finish()},
    closing(){T.state='wait';bar.hidden=true},done:next,
    fail(m){T.state='';if(r.log.some(a=>a.said))finish(m);else pane(`<p>${esc(m)}</p>`,[['Thử lại','go','hot'],['Quay lại','back']])}})}
function next(said,react){
  const r=R;r.log.push({q:r.qs[r.i],said,react:said?react:null,target:r.target});if(said)r.target=nextTarget(r.target,react);else r.target=nextTarget(r.target,Infinity);
  if(++r.i<r.qs.length)ask();else finish()}
async function finish(note=''){
  X.stop();T.state='';const r=R,k=T.tok,A=r.log,rs=A.map(a=>a.react).filter(x=>x!=null),avg=rs.length?rs.reduce((a,b)=>a+b,0)/rs.length:null,slow=A.filter(a=>!a.said||a.react>a.target).length,old=runs().findLast(x=>x.react!=null);
  if(A.some(a=>a.said))LS.set('studio:talkfast',[...runs(),{at:Date.now(),lv:X.level().key,about:typeof r.about==='object'?r.about.id:r.about,react:avg,n:A.length,slow,target:r.target,qs:r.qs}].slice(-50));
  const draw=state=>{pane(`${note?`<p>${esc(note)}</p>`:''}<div class="tsum"><div><b>${avg!=null?s1(avg):'–'}</b>trung bình trước khi mở miệng${avg!=null&&old?` (lần trước ${s1(old.react)})`:''}</div><div><b>${slow}/${A.length}</b>câu chậm hoặc bỏ qua</div></div>${X.chart(runs(),'Thời gian mở miệng ở bài này')}<p class="hint" role="status">${state}</p><ol class="tfix">${A.map(a=>`<li><span lang="en">${esc(a.q)}</span> ${say(a.q)}<br>${a.said?`<b class="mine" lang="en">${esc(a.said)}</b>${a.fix?`<br>→ <span lang="en">${X.mark(a.fix.better,a.said)}</span> ${say(a.fix.better,'Nghe câu sửa')}${a.fix.why?`<br><span class="hint">${esc(a.fix.why)}</span>`:''}`:''}<br><span class="hint${a.react>a.target?' slow':''}">${a.react==null?'Chưa đo được thời gian':`${s1(a.react)} / ${s1(a.target)} ${a.react>a.target?'· chậm':'✓'}`}</span>`:'<span class="hint slow">Bỏ qua</span>'}</li>`).join('')}</ol>`,[['Làm lượt nữa','go','hot'],...(A.some(a=>a.fix)&&X.drill?[['Luyện câu sai','drill']]:[]),['Quay lại','back']])};
  const said=A.filter(a=>a.said);if(!said.length){draw('Chưa có câu trả lời nào.');X.show('tFast');return}
  draw('Đang xem lại các câu trả lời…');X.show('tFast');let msg;
  try{let cl=T.engine==='claude';const S={type:'string'},item={n:{type:'integer'},better:S,...(cl?{why:S,vi:S,type:S}:{})};
    const raw=await X.ask([{role:'system',content:X.fixRules+' Each numbered line has a question and the learner\'s answer. Correct only the answers, never the questions. Return one item for every line, with its number n. In why name only what was changed, and never call a word missing that the learner did say.'+(cl?' '+X.fixWhy:'')},{role:'user',content:said.map((a,i)=>`${i+1}. Question: ${a.q} Answer: ${a.said}`).join('\n')}],
      {temperature:0,careful:true,format:{type:'object',properties:{answers:{type:'array',items:{type:'object',properties:item,required:Object.keys(item)},minItems:said.length,maxItems:said.length}},required:['answers']}});
    const {fixes,missing}=pickFixes(raw,said.map(a=>a.said),compare);cl=T.engine==='claude';   // who really answered
    if(!cl)fixes.forEach((f,i)=>{if(f)fixes[i]=tSafe(said[i].said,f.better)?{better:f.better,why:'',vi:''}:null});
    said.forEach((a,i)=>{if(fixes[i]){a.fix=fixes[i];X.keep({better:a.fix.better,said:a.said,why:a.fix.why,vi:a.fix.vi,type:X.bt?X.bt.type(a.fix.type):''},{vi:'Hỏi nhanh đáp nhanh'})}});
    const n=fixes.filter(Boolean).length;msg=(n?`${n} câu nên sửa, đã vào Sổ câu sai.`:missing<said.length?'Không thấy lỗi nào.':'')+(missing?` ${missing} câu chưa kiểm tra được.`:'')+(cl?'':' Model nhỏ trên máy đôi khi bỏ sót hoặc sửa sai.')}
  catch(e){msg='Chưa kiểm tra lỗi được: '+esc(e.message)+'.'}
  if(k===T.tok&&R===r&&!$('tFast').hidden){draw(msg);if(X.onDone)X.onDone()}}
function press(){if(T.state==='listen'){if(T.hear)T.hear.finish()}else if(T.state==='speak')X.hush()}
X.tools.push({id:'fast',label:'⚡ Hỏi nhanh đáp nhanh',title:'8 câu hỏi liền nhau, đáp ngay',open:()=>X.fast(X.cat())});
X.spaces.push(()=>{if($('tFast').hidden||!/^(listen|speak|wait)$/.test(T.state))return false;press();return true});
$('tFast').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b||e.detail>1)return;const a=b.dataset.f,r=R;
  if(a==='go')go();else if(a==='next')press();else if(a==='stop'&&r.log.some(x=>x.said))finish();
  else if(a==='skip'){if(/^(listen|speak)$/.test(T.state)){X.stop();next('',null)}}
  else if(a==='drill')X.drill(r.log.filter(x=>x.fix).map(x=>x.fix.better));
  else{const s=typeof r.about==='object'?r.about.id:null;R=null;s?X.prep(s):X.pick()}});
}
