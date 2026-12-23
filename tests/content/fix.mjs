// Measures the correction prompt.  node tests/content/fix.mjs [dev|test] [variant ...] [-v]
import {ask,ms,shown as changed} from './lib.mjs';
import * as S from './sentences.mjs';
import {V} from './fix-prompts.mjs';
const a=process.argv.slice(2),verbose=a.includes('-v'),names=a.filter(x=>x!=='-v'),set=names[0]==='test'?S.test:S.dev,vs=names.slice(1).length?names.slice(1):Object.keys(V).filter(v=>v!=='claude');
if(vs.some(v=>v!=='claude'))await ask([{role:'user',content:'Say OK.'}]);
for(const name of vs){
  const lat=[];let tp=0,bad=0,fp=0,miss=0,err=0,ok=0;const log=[];
  for(const [said,want] of set){
    let b;const t=performance.now();try{b=await V[name](said,ask)}catch(e){b=said;log.push('ERROR '+e.message)}lat.push(performance.now()-t);
    const same=!changed(b,said);
    if(want){err++;if(same){miss++;log.push(`miss   ${said}`)}else if(want.test(b))tp++,log.push(`fixed  ${said} -> ${b}`);else bad++,log.push(`WRONG  ${said} -> ${b}`)}
    else{ok++;if(!same){fp++;log.push(`FALSE  ${said} -> ${b}`)}}}
  const shown=tp+bad+fp;
  console.log(`${name}: precision ${tp}/${shown} (${shown?Math.round(100*tp/shown):100}%), recall ${tp}/${err} (${Math.round(100*tp/err)}%), wrong fix ${bad}, correct sentence changed ${fp}/${ok}, missed ${miss}; ${ms(lat)}`);
  if(verbose)console.log(log.map(x=>'   '+x).join('\n'))}
