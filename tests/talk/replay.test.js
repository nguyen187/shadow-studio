const test=require('node:test'),assert=require('node:assert/strict'),path=require('path');
const {clipRange,talkLines}=require(path.join(process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),'talk-logic.js')),eq=assert.deepEqual;
test('a recording is played from just before the first sound to just after the last',()=>{
  eq(clipRange(1000,4000,4800,7000),{from:2000,to:6500});      // words can come 1.5 s late: 4800-1500-300
  eq(clipRange(1000,4000,6000,7000),{from:2700,to:6500});
  eq(clipRange(1000,undefined,3000,4000),{from:200,to:3500});  // too quiet to count as a sound
  eq(clipRange(1000,1100,1500,2000),{from:0,to:1500});
  eq(clipRange(1000,undefined,0,0),{from:0,to:0})});
test('the lines of a conversation keep their order, recordings and corrections',()=>{
  const clip={id:'a',from:0,to:900};
  eq(talkLines([{role:'system',content:'x'},{role:'assistant',content:'Hi!'},{role:'user',content:'I go'},{role:'assistant',content:''},{role:'user',content:'bye'}],
    [{said:'I go',react:1.2,better:'I went',clip},{said:'bye',react:null,better:'',clip:{}}]),
    [{text:'Hi!'},{me:true,text:'I go',react:1.2,better:'I went',clip},{me:true,text:'bye',react:null,better:'',clip:null}])});
