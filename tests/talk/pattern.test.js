/* node --test tests/talk/ : "Đổi câu và số". PRINT=1 also prints every sentence with all its answers, to be read. */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path');
const ROOT=process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),P=require(path.join(ROOT,'talk-pattern.js')),{KINDS}=P,eq=assert.deepEqual;
const all=P.SKILLS.flatMap(s=>s.list.map(x=>({...x,s}))),ok=(x,said)=>P.judge(x.ans,said).ok,find=(base,cue)=>{const l=all.filter(x=>x.base===base&&(!cue||x.cue.includes(cue)));assert.equal(l.length,1,base);return l[0]};
if(process.env.PRINT)for(const x of all)console.log(`${x.s.id}: ${x.base} [${x.cue}] ${x.ans.join(' | ')}`);
/* A seeded random source: a failure can be repeated. */
const seeded=(a=7)=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const bare=t=>t.toLowerCase().replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();

/* ---------- sentences ---------- */
test('the bank is complete and well formed',()=>{
  assert.ok(all.length>=390);assert.equal(new Set(P.SKILLS.map(s=>s.id)).size,P.SKILLS.length);assert.equal(new Set(P.GROUPS.map(g=>g.id)).size,P.GROUPS.length);
  for(const g of P.GROUPS){assert.ok(g.name&&g.level>=1&&g.level<=3&&g.skills.length>=2,g.id)}
  for(const s of P.SKILLS){assert.ok(s.cue&&/\.$/.test(s.rule)&&s.rule.length<130,s.id+' '+s.rule.length);assert.ok(s.list.length>=5,s.id);assert.equal(new Set(s.list.map(x=>x.base+x.cue)).size,s.list.length,s.id)}
  for(const x of all){assert.ok(x.cue,x.base);for(const t of [x.base,...x.ans]){assert.match(t,/^[A-Z][A-Za-z' ,-]*[.?]$/,t);assert.ok(!/ {2}| [.?,]|\b(\w+) \1\b/i.test(t),t);assert.ok(!/\b(i|i'm|i'll|i've)\b/.test(t),t)}
    for(const a of x.ans){const q=/^(Am|Is|Are|Was|Were|Do|Does|Did|Has|Have|Will|Can|Could|Would|May|Who|Whom|What|Where|When|Why|How|At what|With whom)\b/.test(a);assert.equal(/\?$/.test(a),q,a)}}});
test('grammar of every answer, by rule',()=>{for(const x of all)for(const a of x.ans){const t=' '+P.readings(a,true)[0]+' ';
  assert.ok(!/ (he|she|it) (do|have|go|are|were|am) /.test(t.replace(/ (does|did|has|is|was|will|can|should|must|could|if|do|where|how|whether) (not )?(he|she|it) \w+/g,' ')),a);
  assert.ok(!/ (i|you|we|they) (does|has|is|goes) /.test(t),a);assert.ok(!/ (you|we|they) was /.test(t),a);
  assert.ok(!/ (does|did|will|can|should|must|could|would) (not )?(i|you|he|she|it|we|they)?( not)? ?((?!need)\w+ed|works|goes|has|went|likes|lives|called|does) /.test(t),a);
  assert.ok(!/ a (a|e|i|o)\w* /.test(t)&&!/ an ([b-df-gj-np-tv-z]|h(?!our)|uni)\w* /.test(t),a);assert.ok(!/ (two|many|these|those) (cat|person|child|man|woman|friend|shoe) /.test(t.replace(/ to /g,' two ')),a);
  assert.ok(!/ (more \w+er|more good|more bad) /.test(t),a);assert.ok(!/ (in|on|at) (last|next|tomorrow|yesterday|tonight|this morning)/.test(t),a)}});
test('every answer passes, however recognition writes it',()=>{for(const x of all)for(const a of x.ans)
  for(const t of [a,bare(a),a.replace(/'/g,'’'),bare(a).replace(/'/g,''),'Um, '+a,'Well, '+a,a+' Thank you.',bare(a)+' please',P.readings(a,true)[0],bare(a).split(' ').slice(0,2).join(' ')+' '+bare(a),
    a.replace(/\b(two|three|five|six|ten|nine|eight|twelve)\b/g,w=>P.words&&String(['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'].indexOf(w)))])
    assert.ok(ok(x,t),`${x.base} [${x.cue}] <- ${t}`)});
test('the first sentence unchanged, nothing, or half of it is not an answer',()=>{for(const x of all.filter(x=>x.s.id!=='nowc')){for(const t of [x.base,'','yes','um','please',bare(x.ans[0]).split(' ').slice(0,bare(x.ans[0]).split(' ').length>3?2:1).join(' ')])if(bare(t)!==bare(x.ans[0]))assert.ok(!ok(x,t),`${x.base} [${x.cue}] <- ${t}`)}});
test('no answer of another card with the same sentence passes',()=>{for(const x of all)for(const y of all)if(x!==y&&(x.s===y.s||x.base===y.base))assert.ok(!ok(x,y.ans[0]),`${x.base} [${x.cue}] <- ${y.ans[0]}`)});
/* Each kind of mistake is put into every model answer. */
test('typical mistakes fail everywhere',()=>{
  const wrong=[[/^Does /,'Do '],[/^Does /,'Is '],[/^Do /,'Does '],[/^Did /,'Do '],[/^(Does|Do|Did|Is|Are|Was|Were|Have|Has|Will) /,''],[/\bdoesn't\b/,"don't"],[/\bdidn't\b/,"don't"],[/\bdidn't (\w+)\b/,'not $1'],[/\bdon't\b/,'not'],[/'(s|re|m)\b(?= )/,''],
    [/\b(is|are|was|were)\b /,''],[/\b(She|He|It) (\w+?)s\b/,'$1 $2'],[/\b(an?|the) /,''],[/\ban\b/,'a'],[/\ba\b/,'an'],[/\b(in|at) (?!what)/,'on '],[/\bon (?!the (phone|menu|team))/,'in '],[/\bsince\b/,'for'],[/\bfor (?=\w+ (years?|months?|days|hour))/,'since '],[/\bthan\b/,'then'],[/\bthan\b/,''],
    [/\bmany\b/,'much'],[/\bmuch\b/,'many'],[/\bmore /,''],[/\b(\w+)er than/,'more $1 than'],[/\bthe (most|\w+est)\b/,'$1'],[/ing\b/,''],[/\b(I|You|We|They|She|He|It)'(ll|ve) /,'$1 '],[/\bgoing to\b/,'go to'],[/\bThere are\b/,'There is'],[/\bhas\b/i,'have'],[/\bto /,''],
    [/\b(cats|tickets|tables|apples|brothers|emails|boxes|friends|shoes|books|keys|chairs|messages|years|months|days)\b/,m=>m.replace(/(?<=x)es$|s$/,'')],[/\b(where|what|how much|who|when|why) (.+?) (is|are)\b/,'$1 $3 $2']];
  let n=0;const passed=[];for(const x of all)for(const [re,to] of wrong){const a=x.ans[0],b=a.replace(re,to);if(b===a)continue;n++;if(ok(x,b))passed.push(`${x.ans[0]} <- ${b}`)}
  assert.ok(n>700,String(n));eq(passed.sort(),FINE.sort())});
test('one word less',()=>{const l=[];for(const x of all){const w=P.readings(x.ans[0],true)[0].split(' ');for(let i=0;i<w.length;i++)if(ok(x,w.filter((_,k)=>k!==i).join(' ')))l.push(x.ans[0]+' -'+w[i])}eq(l.sort(),LESS.sort())});
/* Read one by one: still right English for the cue. */
const FINE=['Could you speak more slowly, please? <- Could you speak slowly, please?',"It's cold in the winter. <- It's cold in winter.","They'll come back tomorrow. <- They come back tomorrow.","We'll have a test tomorrow. <- We have a test tomorrow."];
const LESS=['Are there any taxis outside? -any','Could you speak more slowly, please? -more','He has been sick for three days. -for',"He hasn't called me yet. -yet","He's talking on the phone right now. -right","He's the tallest student in the class. -the","I haven't finished yet. -yet","I haven't had lunch yet. -yet","I haven't seen it yet. -yet","I'm free on Friday night. -on","I'm reading the news right now. -right","I'm waiting for the bus right now. -right","I'm writing an email right now. -right","I've been studying English for six months. -for","I've been waiting for an hour. -for","I've had this phone for a year. -for","I've lived here for two years. -for","It's cold in the winter. -the","It's raining right now. -right",'She has worked here for three months. -for',"She hasn't arrived yet. -yet",'She stayed at home yesterday. -at',"She's cooking dinner right now. -right",'The meeting is on Monday. -on',"The package hasn't arrived yet. -yet",'The party is on Sunday. -on','The store opens on Saturday. -on',"They haven't paid yet. -yet","They'll come back tomorrow. -will","They're having lunch right now. -right","They've been married for five years. -for",'This chair is more comfortable than that one. -one','This hotel is better than that one. -one','This one is cheaper than that one. -one','This phone is more expensive than that one. -one',"We haven't decided yet. -yet",'We met on Friday. -on',"We'll have a test tomorrow. -will","We're watching a movie right now. -right","We've known each other for ten years. -for"];
test('mistakes by hand, and other right wordings',()=>{
  for(const [b,c,no,yes] of [['She works here.','hỏi',['does she works here','do she work here','she works here','is she work here','does he work here'],['does she work here','Does she… does she work here?']],
    ['I live here.','hai năm',['I live here for two years','I have lived here since two years','I lived here for two years',"I'm living here for two years"],["I've lived here for 2 years","I've been living here four two years",'I have lived here two years']],
    ['He has a car.','hỏi',['does he has a car','has he a car'],['Does he have a car?']],['Where does he live?','',['do you know where does he live','do you know where he live'],['do you know where he lives']],
    ['Open the window.','',['open the window please','could you opening the window','would you mind open the window'],['can you please open the window','would you mind opening the window','Could you possibly open the window?']],
    ['I work from home.','ngày mai',['I will working from home tomorrow','I work from home tomorrow','I going to work from home tomorrow','tomorrow I work from home',"I'll work from home"],['tomorrow I will work from home',"I'm gonna work from home tomorrow","I'm working from home tomorrow"]],
    ['The meeting is at nine.','thứ Hai',['the meeting is in Monday','the meeting is at Monday'],['the meeting is on Monday']],['I saw her on Monday.','',['I saw her on last week','I see her last week'],['last week I saw her']],
    ["He's sick.",'ba ngày',["he's sick for three days",'he is been sick for 3 days','he was sick for three days'],["he's been sick for 3 days"]],['She has left.','',['did she left','has she leave'],['has she left']],["There's a problem.",'phủ định',['there no problem',"there don't have a problem"],["there's not a problem",'theres no problem']],
    ["I'll be there in a minute.",'',["I'll be there in a hour"],["I'll be there in an hour","I'll be there in an our"]],['Is the store open?','',['do you know is the store open','do you know the store is open'],["do you know if the store's open",'do you know weather the store is open']]]){
    const x=find(b,c);for(const t of no)assert.ok(!ok(x,t),`${b} <- ${t}`);for(const t of yes)assert.ok(ok(x,t),`${b} <- ${t}`)}});
test("an 's too many is a mistake, unless it sounds the same",()=>{
  for(const [b,no,yes] of [['I work in a bank.',["she's works in a bank"],['she works in a bank']],['He eats meat.',["he's doesn't eat meat"],["he doesn't eat meat"]],["She's at home.",["is she's at home"],['is she at home']],['I speak a little French.',[],["she's speaks a little French"]]]){
    const x=all.find(x=>x.base===b);for(const t of no)assert.ok(!ok(x,t),t);for(const t of yes)assert.ok(ok(x,t),t)}});
test('a time of day may be said with the hour',()=>{const x=find('She gets up in the morning.'),y=find('The train leaves in the evening.');
  for(const t of ['she gets up at 6 a.m.','she gets up at 6:00 AM','she gets up at six am','she gets up at 6 in the morning'])assert.ok(ok(x,t),t);for(const t of ['the train leaves at 8 p.m.','the train leaves at 8 in the evening'])assert.ok(ok(y,t),t);
  assert.ok(!ok(x,'she gets up in 6 a.m.'))});
test('a flight number is never "ten hundred"',()=>{for(const [n,t] of [[1000,'one thousand'],[2000,'two thousand']]){const v={w:'Flight',n};assert.equal(KINDS.room.say(v)[0],'Flight '+t);assert.ok(P.sayOk('room',v,'flight '+n))}});
test('typed as in Vietnamese',()=>{const d={m:3,d:14},t={h:7,m:30};for(const x of ['tháng 3 ngày 14','ngày 14 tháng 3','14/3'])assert.ok(P.typeOk('date',d,x),x);assert.ok(!P.typeOk('date',d,'tháng 4 ngày 14'));assert.ok(!P.typeOk('date',{m:4,d:3},'tháng 3 ngày 4'));assert.ok(P.typeOk('time',t,'7g30'))});
test('the model, another right wording, and the closest answer after a miss',()=>{const x=find('I work from home.','ngày mai');
  eq(P.judge(x.ans,x.ans[0]),{ok:true,same:true,best:x.ans[0]});assert.equal(P.judge(x.ans,'tomorrow I am working from home').same,false);
  assert.equal(P.judge(x.ans,'I going to work from home tomorrow').best,"I'm going to work from home tomorrow.");assert.equal(P.judge(x.ans,'').best,x.ans[0])});
test('grading is quick on long nonsense',()=>{const t=Date.now(),x="she's he'd i's do 2 a the ".repeat(100);for(const y of all)P.judge(y.ans,x);for(const k in KINDS)P.sayOk(k,KINDS[k].gen(seeded()),'4750 47.50 3/4 7:30 '.repeat(50));assert.ok(Date.now()-t<3000,String(Date.now()-t))});

/* ---------- numbers ---------- */
const ks=Object.keys(KINDS),N=2000,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* What speech recognition may write for a value, besides plain words. */
const pad=n=>String(n).padStart(2,'0'),WRITTEN={
  price:({c})=>{const d=Math.floor(c/100),x=c%100,D=d.toLocaleString('en-US');return x?[`$${d}.${pad(x)}`,`${d}.${pad(x)}`,`$${d} and ${x} cents`,`${d} dollars and ${x} cents`,`$${d} ${x}`,...(d<100?[`${d} ${pad(x)}`,`${d}${pad(x)}`,`${d}:${pad(x)}`,`${P.words(d)} ${pad(x)}`]:[])]:[`$${D}`,`$${d}`,`${D} dollars`,`${d}`,`${d} bucks`,`${D} dollar`]},
  time:({h,m})=>{const l=[`${h}:${pad(m)}`,`${h}:${pad(m)} AM`,`${h}:${pad(m)} p.m.`,`It's ${h}:${pad(m)}.`];if(!m)l.push(`${h} o'clock`,`${h} o’clock`,`${h}`,`${h} PM`);else l.push(`${h} ${pad(m)}`,`${h}${pad(m)}`);const n=h%12+1;
    if(m===30)l.push(`half past ${h}`,`1/2 past ${h}`,`½ past ${h}`);if(m===45)l.push(`quarter to ${n}`,`a quarter till ${n}`,`quarter of ${n}`);if(m===15)l.push(`quarter past ${h}`,`a quarter after ${h}`);if(m>30)l.push(`${60-m} to ${n}`,`${60-m} minutes to ${n}`);else if(m)l.push(`${m} past ${h}`,`${m} minutes after ${h}`);return l},
  date:({m,d})=>{const M=KINDS.date.say({m,d})[0].split(' ')[0],th=d+([,'st','nd','rd'][d>3&&d<21?0:d%10]||'th');return[`${M} ${d}`,`${M} ${th}`,`${M} the ${th}`,`the ${th} of ${M}`,`${d} ${M}`,`${M.slice(0,3)} ${d}`,`${m}/${d}`,`It's ${M} ${th}.`]},
  phone:({p})=>[p,`${p.slice(0,3)}-${p.slice(3,6)}-${p.slice(6)}`,`(${p.slice(0,3)}) ${p.slice(3,6)}-${p.slice(6)}`,[...p].join(' '),P.digits(p).replace(/oh/g,'zero'),P.digits(p).replace('five five five','triple five'),P.digits(p).replace('five five five','five double five'),P.digits(p.slice(0,6))+' '+p.slice(6,8)+' '+p.slice(8)],
  year:({y})=>[`${y}`,...(y%100?[`${Math.floor(y/100)} ${pad(y%100)}`]:[]),`in ${y}`,`the year ${y}`],
  room:({w,n})=>[`${w} ${n}`,`${n}`,`${w} number ${n}`,[...String(n)].join(' '),`${w} ${Math.floor(n/100)} ${pad(n%100)}`,...(n%100?[`${Math.floor(n/100)}:${pad(n%100)}`]:[])],
  big:({n,u})=>{const U=P.UNITS[u][1],l=[`${n.toLocaleString('en-US')} ${U}`,`${n} ${U}`,`${n}`,`${n.toLocaleString('en-US')} ${{kilometer:'km',person:'people',kilogram:'kilos','square meter':'m²',ton:'tonnes'}[u]}`];if(n>=1e6&&n%1e4===0&&n<1e9)l.push(`${n/1e6} million ${U}`);if(n%1000===0&&n<1e6)l.push(`${n/1000} thousand ${U}`,`${n/1000}k`);return l}};
/* 13/30, 15/50… and two digits swapped, or one digit more or less. */
const TY={11:null,13:30,14:40,15:50,16:60,17:70,18:80,19:90,30:13,40:14,50:15,60:16,70:17,80:18,90:19},turn=n=>n%10*10+Math.floor(n/10);
const around=n=>[TY[n],turn(n),n+1,n-1].filter(x=>x!=null&&x!==n&&x>0);
const NEAR={
  price:({c})=>{const d=Math.floor(c/100),x=c%100;return[...around(d%100).map(e=>({c:(d-d%100+e)*100+x})),...(x?around(x).filter(e=>e<100).map(e=>({c:d*100+e})):[]),{c:c*10},...(d>=1000?[{c:c/10}]:[])].filter(v=>v.c>=100&&Number.isInteger(v.c))},
  time:({h,m})=>[...(m?around(m).filter(x=>x<60).map(x=>({h,m:x})):[{h,m:30}]),{h:h%12+1,m},{h:(h+10)%12+1,m},...(m>0&&m<=12&&m!==h?[{h:m,m:h}]:[])],
  date:({m,d})=>[...around(d).filter(x=>x<=31).map(x=>({m,d:x})),{m:m%12+1,d}],
  phone:({p})=>[...p].flatMap((x,i)=>[{p:p.slice(0,i)+(+x+1)%10+p.slice(i+1)},...(p[i+1]&&p[i+1]!==x?[{p:p.slice(0,i)+p[i+1]+x+p.slice(i+2)}]:[])]).concat([{p:p.slice(1)},{p:p+'1'}]),
  year:({y})=>[...around(y%100).map(x=>({y:y-y%100+x})).filter(v=>v.y%100>0),{y:y<2000?y+100:y-100}],
  room:({w,n})=>[...around(n%100).filter(x=>x<100).map(x=>({w,n:n-n%100+x})),{w,n:n+100}].filter(v=>v.n>100&&v.n!==n),
  big:({n,u})=>{let k=n,z=1;while(k%10===0){k/=10;z*=10}if(k<10){k*=10;z/=10}return[...around(k%100).map(e=>({n:(k-k%100+e)*z,u})),{n:n*10,u},{n:n*1000,u},...(n%1000===0?[{n:n/1000,u}]:[])].filter(v=>Number.isInteger(v.n)&&v.n>0&&v.n<1e12)}};
for(const k of ks)test(`${k}: every spoken and written form passes, neighbouring values fail`,()=>{const r=seeded(11),K=KINDS[k];let near=0;
  for(let i=0;i<N;i++){const v=K.gen(r),forms=[...K.say(v),...K.say(v).map(P.spell),K.aloud(v,r),...WRITTEN[k](v)];
    for(const f of forms){assert.ok(P.sayOk(k,v,f),`${K.show(v)} <- ${f}`);assert.ok(P.sayOk(k,v,'um '+f.toLowerCase()),`${K.show(v)} <- um ${f}`)}
    for(const w of NEAR[k](v)){if(same(v,w))continue;near++;for(const f of [...K.say(w),...WRITTEN[k](w)]){if(DOUBLE(k,v,w,f))continue;assert.ok(!P.sayOk(k,v,f),`${K.show(v)} <- ${f} (${K.show(w)})`)}}
    assert.ok(!P.sayOk(k,v,''));assert.ok(!P.sayOk(k,v,'I do not know'))}
  assert.ok(near>N,String(near))});
/* Texts that really stand for both values: 3/4 is a date in two orders. */
const DOUBLE=(k,v,w,f)=>k==='date'&&/\//.test(f)&&v.d===w.m&&v.m===w.d;
test('heard and typed: written forms pass, others fail',()=>{const T={price:({c})=>[`$${(c/100).toFixed(2)}`,(c/100).toFixed(2),(c/100).toFixed(2).replace('.',','),...(c%100?[]:[String(c/100),(c/100).toLocaleString('en-US')])],time:({h,m})=>[`${h}:${pad(m)}`,`${h}.${pad(m)}`,`${h}h${pad(m)}`,`${h} ${pad(m)}`,`${h}${pad(m)}`,`${h}:${pad(m)} pm`,`${h%12+12}:${pad(m)}`,...(m?[]:[`${h}`,`${h}h`])],
    date:({m,d})=>[`${d}/${m}`,`${m}/${d}`,`${d}-${m}`,`${d} tháng ${m}`,`ngày ${d} tháng ${m}`,...WRITTEN.date({m,d})],phone:({p})=>[p,WRITTEN.phone({p})[1],WRITTEN.phone({p})[2],p.replace(/(...)(...)/,'$1 $2 ')],year:({y})=>[`${y}`],room:({n,w})=>[`${n}`,`${w} ${n}`],big:({n,u})=>[`${n}`,n.toLocaleString('en-US'),n.toLocaleString('de-DE'),`${n.toLocaleString('en-US')} ${P.UNITS[u][0]}`,...(n%1e5===0&&n>=1e6?[`${n/1e6} million`,`${n/1e6} triệu`,`${String(n/1e6).replace('.',',')} triệu`]:[]),...(n%1000===0?[`${n/1000}k`,`${n/1000} nghìn`]:[])]};
  for(const k of ks){const r=seeded(5),K=KINDS[k];for(let i=0;i<N;i++){const v=K.gen(r),h=K.aloud(v,r);for(const t of [...T[k](v),...K.say(v)])assert.ok(P.typeOk(k,v,t,h),`${k} ${K.show(v)} <- ${t}`);
    for(const w of NEAR[k](v)){if(same(v,w))continue;for(const t of T[k](w))if(!(k==='date'&&w.d===v.m&&w.m===v.d||k==='date'&&/^\d+\D\d+$/.test(t)&&w.d===v.m))assert.ok(!P.typeOk(k,v,t,h),`${k} ${K.show(v)} <- ${t}`)}
    for(const t of ['','abc','?'])assert.ok(!P.typeOk(k,v,t,h))}}});
test('by hand',()=>{const S=(k,v,yes,no)=>{for(const t of yes)assert.ok(P.sayOk(k,v,t),`${KINDS[k].show(v)} <- ${t}`);for(const t of no)assert.ok(!P.sayOk(k,v,t),`${KINDS[k].show(v)} <- ${t}`)};
  S('price',{c:4750},['47.50','$47.50','forty seven fifty','forty-seven dollars and fifty cents','47 50','4750','$47 and 50 cents','forty seven… forty seven fifty',"it's 47.50"],['forty seven fifteen','$47.15','seventy four fifty','four thousand seven hundred fifty','forty seven','fifty','$4,715']);
  S('price',{c:129900},['twelve ninety nine','$1299','$1,299','one thousand two hundred and ninety-nine dollars','$12.99','twelve hundred ninety nine dollars'],['$1,929','one thousand two hundred nineteen dollars']);S('price',{c:1500},['15','$15','fifteen dollars','15 bucks'],['$50','fifty dollars','five dollars']);S('price',{c:100},['a dollar','$1','one dollar'],['$2']);
  S('time',{h:7,m:30},['7:30','half past seven','seven thirty','730','7 30','half past 7','7:30 in the morning','at seven thirty tonight'],['seven thirteen','7:13','eight thirty','half past eight','half to eight','seven','seven hundred thirty']);S('time',{h:7,m:45},['a quarter to eight','quarter to 8','fifteen to eight','7:45'],['a quarter past seven','a quarter to seven','8:15']);S('time',{h:7,m:50},['ten to eight','10 to 8','seven fifty'],['seven fifteen','ten past seven','8:10']);S('time',{h:12,m:0},['noon','midnight',"12 o'clock"],['one']);S('time',{h:7,m:5},['seven oh five','five past seven','7:05'],['seven five hundred','7:50','seven fifty']);
  S('date',{m:3,d:14},['March 14th','the fourteenth of March','14 March','Mar 14','3/14'],['March fortieth','March 4th','May 14th','14']);S('date',{m:5,d:22},['May twenty-second','May 22nd','may 22'],['May twenty','May 2nd']);
  S('year',{y:1998},['1998','nineteen ninety eight','19 98'],['one thousand nine hundred ninety eight','nineteen eighty nine','1989']);S('year',{y:2005},['two thousand five','two thousand and five','twenty oh five'],['twenty five','2050','twenty fifty']);S('year',{y:2024},['twenty twenty four','two thousand twenty four'],['twenty twenty','twenty forty two']);
  S('room',{w:'Room',n:1205},['room twelve oh five','1205','one two zero five','Room 12:05'],['room twelve fifty','one hundred twenty five','1250']);S('room',{w:'Flight',n:482},['flight four eighty two','flight 482','four eight two'],['flight four twenty eight','four eighteen two']);
  S('big',{n:1500000,u:'person'},['one point five million people','1.5 million people','one million five hundred thousand people','1,500,000'],['fifteen million people','1.5 billion people','one point five million kilometers','one hundred fifty thousand people']);S('big',{n:30000,u:'kilometer'},['thirty thousand kilometers','30,000 km','30 thousand kilometres'],['thirteen thousand kilometers','thirty million kilometers','three thousand kilometers']);
  S('phone',{p:'2125550142'},['two one two five five five oh one four two','(212) 555-0142','two one two, triple five, zero one forty-two'],['2125550124','two one two five five oh one four two']);
  assert.ok(P.teenSlip('price',{c:1500},'fifty dollars'));assert.ok(P.teenSlip('price',{c:4000},'$14'));assert.ok(!P.teenSlip('price',{c:1500},'sixteen dollars'));assert.equal(P.spell('forty seven dollars and twenty first'),'forty-seven dollars and twenty-first')});
test('numbers in words against the built-in formatter',()=>{const back=s=>{let t=0,c=0;for(const w of s.split(' ')){const i=P.words&&[...Array(20).keys()].findIndex(n=>P.words(n)===w);if(i>=0)c+=i;else if(w==='hundred')c*=100;else if({thousand:1,million:1,billion:1}[w]){t+=c*{thousand:1e3,million:1e6,billion:1e9}[w];c=0}else c+=[20,30,40,50,60,70,80,90].find(n=>P.words(n)===w)}return t+c};
  const r=seeded(3);for(let i=0;i<20000;i++){const n=Math.floor(10**(r()*11));assert.equal(back(P.words(n)),n)}
  eq([1,2,3,5,8,9,12,13,20,21,22,30,31].map(P.ordinal),['first','second','third','fifth','eighth','ninth','twelfth','thirteenth','twentieth','twenty first','twenty second','thirtieth','thirty first'])});

/* ---------- rounds, saved values ---------- */
test('a round: full, due and weak skills first and more often, no skill twice in a row',()=>{
  const ids=P.IDS.pat,count=l=>l.reduce((o,x)=>(o[x]=(o[x]||0)+1,o),{}),r=seeded(1);eq(P.plan([],{},1),[]);
  const a=P.plan(ids,{},5,10,r);eq(count(a),Object.fromEntries(ids.slice(0,5).map(x=>[x,2])));for(const l of [a,P.plan(ids.slice(0,2),{},5,10,r)])for(let i=1;i<l.length;i++)assert.notEqual(l[i],l[i-1]);
  eq(P.plan([ids[0]],{},5,3,r),[ids[0],ids[0],ids[0]]);
  const items={};ids.forEach((x,i)=>items[x]={box:i<2?0:4,due:i<4?5:50,n:0});const c=count(P.plan(ids,items,5,10,r));assert.ok(c[ids[0]]>=3&&c[ids[1]]>=3&&c[ids[2]]>=1&&c[ids[3]]>=1);
  const later={};ids.forEach((x,i)=>later[x]={box:3,due:100-i,n:0});assert.ok(count(P.plan(ids,later,5,10,r))[ids.at(-1)]);for(let i=0;i<200;i++){const l=P.plan(ids.slice(0,1+i%8),i%3?items:{},5,10,r);assert.equal(l.length,10)}});
test('damaged saved data',()=>{const none={items:{},runs:[],pick:{g:'',k:'',dir:'say'}};for(const v of [null,5,'x',[],{},{items:[],runs:{},pick:4},{items:{doesq:null,doq:{box:'1',due:2},gone:{box:1,due:1}},runs:[null,{at:1},{at:1,kind:'x'}],pick:{g:'constructor',k:'toString',dir:7}}])eq(P.readSaved(v),none);
  eq(P.readSaved({items:{doesq:{box:99,due:3},'say:price':{box:1,due:2,n:4}},runs:[{at:1,kind:'pat',react:null}],pick:{g:'do',k:'time',dir:'hear'}}),{items:{doesq:{box:6,due:3,n:0},'say:price':{box:1,due:2,n:4}},runs:[{at:1,kind:'pat',react:null}],pick:{g:'do',k:'time',dir:'hear'}})});
test('Vietnamese ways to type an amount',()=>{
  const ok=(n,l,want=true)=>{for(const x of l)assert.equal(!!P.KINDS.big.typed({n,u:'person'},x),want,`${n} <- ${x}`)};
  ok(1500000,['1tr5','1tr500','1 triệu 500 nghìn','1 triệu 500k','1 triệu rưỡi','1,5 triệu','1.500.000','1 million 500 thousand','1tr5 người']);
  ok(1500000,['1tr05','1 triệu','1 triệu 50 nghìn','15 triệu','1tr6'],false);ok(30000,['30 nghìn','30k','30 nghìn km']);ok(2500000000,['2 tỷ 500 triệu','2 tỷ rưỡi']);
});
