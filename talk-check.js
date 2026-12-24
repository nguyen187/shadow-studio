/* Tab Hội thoại: "Kiểm tra micro và loa". Measures the room, how much of the partner's voice reaches the microphone and the
   learner's own voice, then stores the sound limit used for reaction times. Key: studio:talkmic {at, label, cal, raw}.
   raw holds numbers only, never what was said. */
{
const {$,esc,LS,toast,compare,getMic,rec,SR}=window.Studio,X=window.Talk,{T,s1}=X,{pct,calibrate}=window.TalkLogic,now=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const PLAY='Good morning. Can you hear me clearly now?',ASK='I would like a cup of coffee, please.';
const CTRL=[['Quay lại','back']],row=l=>`<div class="row">${l.map(([t,a,c])=>`<button class="btn${c?' '+c:''}" data-c="${a}">${t}</button>`).join('')}</div>`;
let report='';
function view(html,btns){$('tMicro').innerHTML='<h2>Kiểm tra micro và loa</h2>'+html+row(btns);X.show('tMicro')}
X.check=()=>{X.stop();let o=LS.get('studio:talkmic',null);if(!o||!o.at||!o.raw)o=null;report=o?JSON.stringify(o.raw):'';
  view(`<p>Mất khoảng 15 giây. Làm một lần, và làm lại khi đổi micro, tai nghe hoặc phòng.</p><ol class="tgl"><li>Giữ im lặng 3 giây.</li><li>Nghe máy nói một câu, vẫn im lặng.</li><li>Đọc to một câu ngắn.</li></ol>${o?`<p class="hint">Lần trước: ${new Date(o.at).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'})}, ${o.cal?'đo tốt':'chưa đo được'}.</p>`:''}`,[['Bắt đầu <kbd>Space</kbd>','go','hot'],...(o?[['Chép kết quả lần trước','copy']]:[]),...CTRL])};
const step=(n,t,big='')=>{$('tMicro').innerHTML=`<h2>Kiểm tra micro và loa</h2><p class="tcap">Bước ${n}/3</p><p>${t}</p>${big?`<p class="line" lang="en">${big}</p>`:''}<div class="tst" id="cSt" role="status"></div>`+row([['Dừng','back']])};
async function run(){
  X.stop();X.unlock();const k=T.tok,gone=()=>k!==T.tok;T.state='check';
  const R={v:1};step(1,'Cho phép micro nếu trình duyệt hỏi…');
  const ok=await getMic();if(gone())return;if(!ok)return finish(R,{noMic:true});
  const m=X.meter(),lv=[];if(!m)return finish(R,{noLevel:true});
  for(let i=0;i<20&&m.ac.state!=='running';i++)await sleep(50);
  const timer=setInterval(()=>{if(gone()){clearInterval(timer);m.close();return}lv.push([now(),m.read()])},50),between=(a,b)=>lv.filter(x=>x[0]>=a&&x[0]<=b).map(x=>x[1]),stop=()=>{clearInterval(timer);m.close()};
  const tr=rec.stream.getAudioTracks()[0],set=tr&&tr.getSettings?tr.getSettings():{};
  // 1. the room
  step(1,'Giữ im lặng…');const a=now();await sleep(3400);if(gone())return;const room=between(a+400,now());R.room50=pct(room,0.5);R.room90=pct(room,0.9);
  // 2. the partner's voice, and how long it can still be heard after the browser says it has ended
  step(2,'Vẫn im lặng, nghe máy nói…');const b=now(),end=await X.speak(PLAY,0.95);if(gone())return;const e=end||now();await sleep(1200);if(gone())return;
  const lim=Math.max(R.room90*2,0.002),said=between(b+200,e);R.echo80=pct(said,0.8);R.echoMax=pct(said,1);R.spokenMs=end?Math.round(end-b):null;
  const echo=R.echo80>lim;let last=0;for(const [t,q] of lv)if(t>b&&q>lim&&(t<=e||t-Math.max(last,e)<=200))last=t;
  R.tailMs=echo&&end&&last?Math.round(last-end):null;stop();
  // 3. the learner
  step(3,'Đọc to câu này, giọng như khi nói chuyện:',esc(ASK));const c=now();
  const got=SR?await new Promise(res=>{const late=setTimeout(()=>{if(!gone()&&T.hear)T.hear.finish()},14000),out=(x,i,err)=>{clearTimeout(late);res({x,i,err})};
    X.hear(c,{live(x,ms,loud){const s=$('cSt');if(s)s.textContent=x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':'🎙 Đọc đi! '+s1(ms/1000);if(T.hear&&x===''&&ms>13500)T.hear.finish()},closing(){},done:(x,r,f,i)=>out(x,i),fail:msg=>out('',null,msg)})}):{x:'',i:null,err:'no-sr'};
  if(gone())return;const i=got.i;R.sr=!!SR;R.words=got.x?got.x.split(/\s+/).length:0;R.match=got.x?compare(ASK,got.x).score:0;
  if(i){const v=i.raw.filter(x=>x[0]>=(i.firstAt?i.firstAt-1500:i.t0)&&(!i.textAt||x[0]<=i.textAt)&&x[1]>Math.max(R.room90*1.5,0.0005)).map(x=>x[1]);R.voice50=v.length>=5?pct(v,0.5):0;R.voiceMax=pct(i.raw.map(x=>x[1]),1);R.firstWordMs=i.firstAt?Math.round(i.firstAt-c):null;R.wordLagMs=i.firstAt&&i.onset?Math.round(i.firstAt-i.onset):null;R.samples=i.raw.length}
  else R.voice50=0;
  Object.assign(R,{audio:rec.ac&&rec.ac.state,hz:rec.ac&&rec.ac.sampleRate,echoCancel:set.echoCancellation??null,gainControl:set.autoGainControl??null,noiseSuppress:set.noiseSuppression??null,voices:window.speechSynthesis?speechSynthesis.getVoices().length:0});
  finish(R,{echo,end,err:got.err,label:tr?tr.label:''})}
function finish(R,{noMic,noLevel,echo,end,err,label}){
  T.state='';R.browser=(navigator.userAgent.match(/(Version|Chrome|Firefox)\/[\d.]+/)||['?'])[0];
  for(const n in R)if(typeof R[n]==='number'&&!Number.isInteger(R[n]))R[n]=+R[n].toPrecision(3);
  const L=[],add=(good,t)=>L.push([good,t]),dead=noLevel||(!noMic&&!(R.voiceMax>1e-5)&&!(R.room90>1e-5));
  let cal=R.words?calibrate(R.room90,R.voice50):null;
  if(cal){cal.lead=Math.min(800,Math.max(250,(R.tailMs||0)+100));R.thr=+cal.thr.toPrecision(3);R.ratio=+cal.ratio.toPrecision(3);R.lead=cal.lead}
  if(noMic)add(false,'<b>Micro:</b> chưa dùng được. Safari: menu Safari → Cài đặt cho localhost → Micro → Cho phép. Rồi làm lại.');
  else if(dead)add(false,'<b>Micro:</b> mở được nhưng không đo được âm lượng. Tải lại trang rồi làm lại. Kiểm tra micro có đang bị tắt tiếng không.');
  else{
    add(R.room90<0.02,R.room90<0.02?'<b>Phòng:</b> đủ yên.':'<b>Phòng:</b> ồn. Tắt quạt hoặc nhạc, đóng cửa, hoặc dùng tai nghe có micro.');
    add(!!end,end?'<b>Loa:</b> máy đã đọc xong một câu. Nếu bạn không nghe thấy, tăng âm lượng và chọn đúng loa.':'<b>Loa:</b> trình duyệt không báo đã đọc xong. Tăng âm lượng, tải lại trang rồi làm lại.');
    if(end)add(!echo,echo?'<b>Tiếng máy lọt vào micro:</b> có. Đeo tai nghe, để tiếng máy không bị tính là giọng bạn.':'<b>Tiếng máy lọt vào micro:</b> không đáng kể.');
    if(R.voice50)add(!!cal||R.voice50>=R.room90*2,R.voice50>=R.room90*2?'<b>Giọng bạn:</b> rõ hơn tiếng phòng.':'<b>Giọng bạn:</b> gần như chìm trong tiếng phòng. Ngồi gần micro hơn, hoặc tăng Cài đặt hệ thống → Âm thanh → Đầu vào.');
    else add(false,'<b>Giọng bạn:</b> chưa nghe thấy. Nói to hơn, ngồi gần micro hơn, hoặc chọn đúng micro ở Cài đặt hệ thống → Âm thanh → Đầu vào.')}
  if(!noMic&&!noLevel)add(R.match>=70,R.match>=70?'<b>Nhận dạng giọng nói:</b> nghe đúng câu bạn đọc.':R.words?'<b>Nhận dạng giọng nói:</b> có chạy nhưng nghe nhầm nhiều. Đọc rõ hơn hoặc ngồi gần micro hơn.':`<b>Nhận dạng giọng nói:</b> không ra chữ nào. ${err&&err!=='no-sr'?esc(err):err?'Trình duyệt này không có. Mở bằng Safari hoặc Chrome.':'Bật Cài đặt hệ thống → Bàn phím → Đọc chính tả (Dictation) rồi làm lại.'}`);
  if(!noMic)LS.set('studio:talkmic',{at:Date.now(),label:label||'',cal,raw:R});report=JSON.stringify(R);
  view(`<ul class="tck">${L.map(([g,t])=>`<li><span class="${g?'ok':'warn'}" aria-label="${g?'Tốt':'Cần sửa'}">${g?'✓':'!'}</span><span>${t}</span></li>`).join('')}</ul><p>${cal?'Đã lưu mức âm của bạn. Từ giờ app đo phản xạ theo mức này.':'Chưa lưu được mức âm, nên app dùng mức chung và có thể không đo được phản xạ. Sửa các mục có dấu ! rồi làm lại.'}</p>`,
    [['Làm lại','go',cal?'':'hot'],['Chép kết quả','copy'],['Xong','back',cal?'hot':'']])}
async function copy(){try{await navigator.clipboard.writeText(report);toast('Đã chép. Chỉ có số đo, không có lời bạn nói.')}
  catch(e){const t=document.createElement('textarea');t.value=report;t.readOnly=true;t.setAttribute('aria-label','Số đo');$('tMicro').append(t);t.select();toast('Bấm ⌘C để chép.')}}
$('tMicro').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b)({go:run,copy,back:X.pick})[b.dataset.c]()});
}
