'use strict';
// Narrow P1 baseline checks using actual app.js functions, no SDK/cloud/network.
// Run: node --test tests/p1-capacity/capacity-picker.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../../app.js'),'utf8');
function between(start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,'Expected app.js function boundaries');
  return source.slice(a,b);
}
const picker=between('  function capacityPicker(){','  function renderQuickHost(){');
const create=between('  async function createOnline(){','  async function joinOnline(){');
for(const [cap,expected] of [[20,[]],[30,[20,30]],[50,[20,30,50]]]){
  test('capacity picker exposes only options at public cap '+cap,()=>{
    const html=new Function('state','P3_PUBLIC_CAPACITY',picker+'\nreturn capacityPicker();')({maxPlayers:30},cap);
    const options=Array.from(html.matchAll(/<option value="(\d+)"/g),m=>Number(m[1]));
    assert.deepEqual(options,expected);
  });
}
for(const [cap,requested,allowed] of [
  [20,undefined,true],[20,30,false],[30,30,true],[30,50,false],
  [50,50,true],[50,21,false],[50,'30',false]
]){
  test('create guard '+cap+' / '+JSON.stringify(requested),async()=>{
    let capture=null,calls=0;
    const stop=new Error('test capture: intentionally stop before any real write');
    const state={maxPlayers:requested,uid:'test',rounds:6,seconds:30,hostMode:'quick'};
    const fn=new Function('state','P3_PUBLIC_CAPACITY','validateName','buildRoomQuestions',
      'updateCreateProgress','getFirebase','setCreateStage','randomCode',
      'P3_ADMISSION_READS_ENABLED','P3_ADMISSION_CREATE_ENABLED','connectionDiagnostics',
      'p3Refs','roomRef','emojiFor','p3CreateRoom',create+'\nreturn createOnline;')(
      state,cap,()=>'host',()=>[],()=>{},
      async()=>{calls++;return {auth:{currentUser:{uid:'test'}},db:{},dbLib:{getDocFromServer:async()=>({exists:()=>false})}};},
      ()=>{},()=>'ABCDEF',true,true,{measure:(_n,f)=>f()},()=>({gate:'gate'}),()=> 'room',()=> 'x',
      async(_L,_db,_code,data)=>{capture={...data};throw stop;});
    if(allowed){
      await assert.rejects(fn(),err=>err===stop);
      assert.equal(calls,1);assert.ok(capture);
      if(requested===undefined)assert.equal(Object.hasOwn(capture,'maxPlayers'),false);
      else assert.equal(capture.maxPlayers,requested);
    }else{
      await assert.rejects(fn(),/尚未開放/);
      assert.equal(calls,0);assert.equal(capture,null);
    }
  });
}

test('entry and large-room host guidance preserves existing browser identity',()=>{
 const join=between('  function renderJoin(){','  function capacityPicker(){');
 const lobby=between('  function renderLobby(){','  function choiceButtons(');
 assert.match(join,/重新開啟主持人的邀請連結/);
 assert.match(join,/不要清除網站資料/);
 assert.match(lobby,/p3Capacity\(state\.room\)>20/);
 assert.match(lobby,/關閉舊分頁；不要清除網站資料/);
 assert.doesNotMatch(join,/localStorage\.clear\(|sessionStorage\.clear\(|location\.reload\(/);
});

test('large-room list affordance applies only to 30/50 online rooms, retaining all entries',()=>{
 const helper=between('  function largeRoomListAttrs(','  function renderLobby(){');
 const state={mode:'online',room:{maxPlayers:20,hostUid:'p0'},uid:'p1',players:[]};
 const api=new Function('state','p3Capacity','esc','emojiFor',helper+';return {largeRoomListAttrs,playerPills};')(state,r=>r.maxPlayers||20,v=>String(v),()=> 'x');
 for(const n of [20,30,50]){
  state.room.maxPlayers=n;state.players=Array.from({length:n},(_,i)=>({uid:'p'+i,name:'玩家'+i,emoji:'x'}));
  assert.equal((api.playerPills().match(/class="avatar-pill"/g)||[]).length,n);
  assert.equal(api.largeRoomListAttrs('roster','完整名單').includes('tabindex="0"'),n>20);
 }
 state.mode='demo';assert.equal(api.largeRoomListAttrs('roster','完整名單'),'');
});

test('capacity picker defaults to 20 when stale preference exceeds allowed cap, explains server authority',()=>{
 const html=new Function('state','P3_PUBLIC_CAPACITY',picker+'\nreturn capacityPicker();')({maxPlayers:50},30);
 assert.match(html,/<option value="20" selected>/);
 assert.doesNotMatch(html,/<option value="50"/);
 assert.match(html,/aria-describedby="capacity-policy-note"/);
 assert.match(html,/以伺服器目前開放狀態為準/);
});
