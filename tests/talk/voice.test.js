/* node --test tests/talk/ : which voices are offered */
const test=require('node:test'),assert=require('node:assert/strict'),{voiceList,mixVoice}=require(require('path').join(__dirname,'..','..','talk-voice.js'));
const v=(name,lang,voiceURI=name)=>({name,lang,voiceURI});
const all=[v('Bahh','en-US'),v('Samantha','en-US'),v('Samantha (Enhanced)','en-US'),v('Linh','vi-VN'),v('Daniel','en-GB'),v('Karen','en_AU'),v('Fred','en-US'),v('Eddy (English (UK))','en-GB'),v('Rishi','en-IN')];
test('only useful English voices, the better one of each, American first',()=>{const l=voiceList(all).map(x=>x.name);assert.equal(l[0],'Samantha (Enhanced)');assert.deepEqual([...l].sort(),['Daniel','Karen','Rishi','Samantha (Enhanced)']);assert.deepEqual(voiceList([]),[])});
test('another accent for every conversation',()=>{const l=voiceList(all),got=[0,1,2,3].map(n=>mixVoice(l,n).lang);assert.equal(new Set(got).size,4);assert.equal(mixVoice(l,4),mixVoice(l,0));assert.equal(mixVoice([],3),null)});
