/* node --test tests/talk/ : which corrections of the local model are shown */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path'),fs=require('fs');
const {tSafe}=new Function(fs.readFileSync(path.join(process.env.SHADOW_ROOT||path.join(__dirname,'..','..'),'talk-local.js'),'utf8')+';return{tSafe}')();
test('plain grammar fixes are kept',()=>{for(const [a,b] of [['he go home','He goes home.'],['she cry','She cries.'],['he try hard','He tries hard.'],['i drive yesterday','I drove yesterday.'],['i win the game','I won the game.'],['i sell my car','I sold my car.'],
  ['she dont like it',"She doesn't like it."],['i have two childs','I have two children.'],['i am agree with you','I agree with you.']])assert.ok(tSafe(a,b),a)});
test('rewrites and changed meanings are not',()=>{for(const [a,b] of [['two times','Twice a week with friends.'],['i like tea','I like coffee.'],['i dont like it','I like it.'],["i don't know",'I do not know.'],['i cant come','I can come.'],['i live here since may','I live here.'],['i feel cold','I fell cold.'],['i want to win','I want to lose.']])assert.ok(!tSafe(a,b),a)});
