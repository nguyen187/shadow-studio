/* Tab Hội thoại: which voice the partner has. Loaded before talk.js, because it replaces Studio.enVoice, which talk.js and
   the exercises use for every sentence. "Đổi giọng mỗi cuộc" takes another accent for every conversation; exercises keep
   the default voice then. Key: studio:talkvoice = '' | 'mix' | a voiceURI. */
{
const LAND={US:'Mỹ',GB:'Anh',AU:'Úc',IN:'Ấn Độ',IE:'Ireland',ZA:'Nam Phi',CA:'Canada',NZ:'New Zealand',SCOTLAND:'Scotland'};
/* macOS also offers joke voices and robot-like ones; nobody learns to listen from those. */
const JOKE=/^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Jester|Junior|Kathy|Organ|Superstar|Ralph|Trinoids|Whisper|Zarvox|Deranged|Hysterical|Pipe Organ|Princess|Bruce|Agnes|Vicki|Victoria|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
const land=v=>LAND[(v.lang||'').split(/[-_]/).pop().toUpperCase()]||v.lang;
/* English voices worth hearing: one per name and country (the better-quality one), sorted American first. */
function voiceList(all){const by=new Map(),rank=v=>/premium/i.test(v.name+v.voiceURI)?3:/enhanced|nâng cao/i.test(v.name+v.voiceURI)?2:/siri|compact/i.test(v.voiceURI)?0:1;
  for(const v of all){if(!/^en[-_]/i.test(v.lang||'')||JOKE.test(v.name))continue;const k=v.name.replace(/\s*\(.*$/,'')+'|'+land(v),o=by.get(k);if(!o||rank(v)>rank(o))by.set(k,v)}
  return[...by.values()].sort((a,b)=>/US/i.test(b.lang)-/US/i.test(a.lang)||land(a).localeCompare(land(b))||a.name.localeCompare(b.name))}
/* The voice of conversation number n: another country each time, as far as there are any. */
function mixVoice(l,n){const c=[...new Set(l.map(land))];if(!c.length)return null;const k=((n%c.length)+c.length)%c.length,own=l.filter(v=>land(v)===c[k]);return own[Math.floor(n/c.length)%own.length]}
if(typeof window==='undefined')module.exports={voiceList,mixVoice};else{
const S=window.Studio,{$,esc,LS}=S,KEY='studio:talkvoice',usual=S.enVoice,start=Math.floor(Math.random()*20);
const get=()=>{const v=LS.get(KEY,'');return typeof v==='string'?v:''},list=()=>{try{return voiceList(speechSynthesis.getVoices())}catch(e){return[]}};
S.enVoice=()=>{const k=get();if(!k)return usual();const l=list();if(k==='mix'){const T=window.Talk&&window.Talk.T;return T&&T.sc&&mixVoice(l,start+T.run)||usual()}return l.find(v=>v.voiceURI===k)||usual()};
const row=$('tLv').parentElement,box=document.createElement('span');box.innerHTML='<span class="hint">Giọng máy</span> <select id="tVo" class="reps" style="margin:0;max-width:220px" aria-label="Giọng máy"></select> <button class="btn say" id="tVoT" aria-label="Nghe thử giọng này">🔊</button>';row.append(box);
const fill=()=>{const l=list(),k=get(),many=new Set(l.map(land)).size>1;box.hidden=l.length<2;
  $('tVo').innerHTML=`<option value="">Mặc định</option>${many?'<option value="mix">Đổi giọng mỗi cuộc</option>':''}${l.map(v=>`<option value="${esc(v.voiceURI)}">${esc(v.name.replace(/\s*\(.*$/,''))} (${esc(land(v))})</option>`).join('')}`;$('tVo').value=k;if($('tVo').selectedIndex<0)$('tVo').value=''};
fill();try{speechSynthesis.addEventListener('voiceschanged',fill)}catch(e){try{speechSynthesis.onvoiceschanged=fill}catch(x){}}setTimeout(fill,1500);   // Safari loads its voices late and does not always say so
$('tVo').onchange=()=>LS.set(KEY,$('tVo').value);
let tries=0;$('tVoT').onclick=e=>{e.stopPropagation();const X=window.Talk,k=get(),l=list(),v=k==='mix'?mixVoice(l,start+X.T.run+1+tries++):null;if(!v)return X.speak('Hi there! How is your day going so far?',0.95);
  try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance('Hi there! How is your day going so far?');u.voice=v;u.lang=v.lang;u.rate=0.95;window.Talk.T.utt=u;setTimeout(()=>speechSynthesis.speak(u),80)}catch(x){}};
}
}
