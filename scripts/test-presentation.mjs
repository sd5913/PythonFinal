import assert from 'node:assert/strict';
import {spawn, execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import WebSocket from 'ws';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE);
const listener=createServer(); listener.listen(0,'127.0.0.1'); await once(listener,'listening');
const port=listener.address().port; await new Promise(resolve=>listener.close(resolve));
const origin=`http://127.0.0.1:${port}`;
const server=spawn(process.env.TEST_PYTHON,['-m','uvicorn','tests.presentation_server:app','--host','127.0.0.1','--port',String(port)],
 {cwd:fileURLToPath(new URL('../',import.meta.url)),windowsHide:true,stdio:['ignore','pipe','pipe']});
let logs='';server.stderr.on('data',data=>logs+=data); const peers=[],pages=[],errors=[];
let browser;
try {
 for(let i=0;i<60;i++){try{if((await fetch(origin+'/health')).ok)break;}catch{}await delay(150);}
 assert.equal((await fetch(origin)).status,200);
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const owner of ['a','b','c']) {
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await context.addInitScript(()=>{
   window.played=[];
   HTMLMediaElement.prototype.play=function(){window.played.push({url:decodeURIComponent(this.src),volume:this.volume,at:Date.now()});return Promise.resolve();};
  });
  const page=await context.newPage();page.setDefaultTimeout(8000);pages.push(page); page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin);await page.locator('#settings-button').click();await page.locator('#continue-game').click();
  const ws=new WebSocket(origin.replace('http','ws')+'/ws/V3TEST');
  const opened=once(ws,'open');
  const peer={ws,state:null,render:Promise.resolve()};peers.push(peer);
  ws.on('message',raw=>{
   const state=JSON.parse(raw);if(state.type!=='room_state')return;peer.state=state;
   peer.render=peer.render.then(()=>page.evaluate(({state,owner})=>{
    document.querySelector('#entry').hidden=true;document.querySelector('#lobby').hidden=!!state.game;
    document.querySelector('#game-view').hidden=!state.game;document.body.classList.toggle('playing',!!state.game);
    GameUI.render(state,owner,message=>window.sendTest(message));
   },{state,owner}));
  });
  await page.exposeFunction('sendTest',message=>ws.send(JSON.stringify(message)));
  await opened;ws.send(JSON.stringify({player_id:owner,token:owner}));
 }
 async function settled(){await delay(200);await Promise.all(peers.map(peer=>peer.render));}
 async function scenario(kind){assert((await fetch(origin+'/__test__/scenario/'+kind,{method:'POST'})).ok);await settled();console.log('Checked scenario:',kind);}
 await settled();
 assert.equal(await pages[0].locator('.energy-block:not(.spent)').count(),120);
 const big=await pages[0].locator('.energy-block').first().boundingBox();
 const small=await pages[1].locator('.energy-block').first().boundingBox();assert(big.height<small.height);
 // Every sector center must hit exactly its own A/B/C path, using paper angles.
 for(const page of pages)assert.equal(await page.evaluate(()=>{
  const map=document.querySelector('.board-canvas svg'),point=map.createSVGPoint();let checked=0;
  for(let column=1;column<=24;column++)for(const [ring,radius] of Object.entries({A:395.5,B:508.5,C:621})){
   const angle=(-90-(column-.5)*15)*Math.PI/180;
   point.x=813+Math.cos(angle)*radius;point.y=767+Math.sin(angle)*radius;
   const hit=[...map.querySelectorAll('.map-cell')].filter(cell=>cell.isPointInFill(point));
   if(hit.length!==1||hit[0].id!==`cell-${column}-${ring}`)throw new Error(`Coordinate mismatch ${column}${ring}`);
   checked++;
  }return checked;
 }),72);
 if(process.env.PRESENTATION_SHOTS)await pages[0].screenshot({path:process.env.PRESENTATION_SHOTS+'/nov30-energy.png'});
 // Attack goes through the real server and three independent WebSockets.
 peers[0].ws.send(JSON.stringify({type:'attack',ship:1,target_owner:'b',target_ship:1}));await settled();
 assert(peers.every(peer=>peer.state.game.effects.some(e=>e.kind==='hit')));
 for(const page of pages){assert(await page.locator('canvas.battle-effect').count()>0,'hit sparks visible to attacker, defender and observer');}
 await scenario('deployment-notice');
 assert(await pages[0].locator('.turn-intro').isVisible());
 assert.equal(await pages[1].locator('.turn-intro').count(),0);
 assert.equal(await pages[0].locator('.turn-intro').innerText(),'Your turn');
 assert(await pages[0].locator('.game-layout').evaluate(e=>e.inert));
 await delay(2100);assert.equal(await pages[0].locator('.turn-intro').count(),0);
 await scenario('forecast');
 for(const page of pages){
  assert.equal(await page.locator('.droplet-forecast').count(),7);
  assert.equal(await page.locator('#cell-24-A.droplet-forecast').count(),1);
  assert.equal(await page.locator('#cell-24-B.droplet-forecast').count(),0);
  assert.equal(await page.locator('#cell-23-A').evaluate(e=>getComputedStyle(e).fill),'rgba(255, 139, 38, 0.4)');
 }
 await scenario('roll');
 for(const page of pages){
  assert(await page.locator('.fragment_check').isVisible());
  const die=page.locator('.die.rolling');assert.equal(await die.count(),1);
  const start=await die.evaluate(e=>getComputedStyle(e).transform);await delay(80);
  assert.notEqual(await die.evaluate(e=>getComputedStyle(e).transform),start);
 }
 await scenario('collision');for(const page of pages)assert.equal(await page.locator('.die.rolling').count(),2);
 if(process.env.PRESENTATION_SHOTS)await pages[2].screenshot({path:process.env.PRESENTATION_SHOTS+'/nov30-shared-dice.png'});
 await scenario('card');for(const page of pages){
  const sound=await page.evaluate(()=>played.map(p=>p.url));
  assert(sound.some(s=>s.includes('触发星云.mp3')));assert(sound.some(s=>s.includes('翻动卡片.mp3')));
 }
 const englishFace='/static/assets/en/energy1.png', chineseFace='/static/assets/energy1.png';
 async function checkCardFace(page, src) {
  await page.waitForFunction(expected=>{
   const face=document.querySelector('.drawn-card .card-face');
   return face?.getAttribute('src')===expected && face.complete && face.naturalWidth===531;
  },src);
 }
 await Promise.all(pages.map(page=>checkCardFace(page,englishFace)));
 await pages[0].waitForFunction(()=>document.querySelector('.card-caption')?.textContent==='Droplet event · Energy +1');
 await pages[0].locator('#language-button').click();
 await checkCardFace(pages[0],chineseFace);
 assert.equal(await pages[0].locator('.card-caption').innerText(),'水滴事件 · 能量 +1');
 await checkCardFace(pages[1],englishFace);
 await pages[0].locator('#language-button').click();
 await checkCardFace(pages[0],englishFace);
 await scenario('turn');assert(await pages[0].locator('.turn-intro').isVisible());assert.equal(await pages[1].locator('.turn-intro').count(),0);
 assert.equal(await pages[0].locator('.turn-intro').innerText(),'Your turn');
 await pages[0].locator('#language-button').click();assert.equal(await pages[0].locator('.turn-intro').innerText(),'你的回合');
 await delay(2000);assert.equal(await pages[0].locator('.turn-intro').count(),0);
 await pages[0].locator('#language-button').click();
 await scenario('droplet');
 for(const page of pages)assert.equal(await page.locator('.droplet-forecast').count(),0);
 for(const page of pages)assert.equal(await page.locator('canvas.droplet-flight').count(),1);
 // A repeated state packet must not restart motion or audio.
 peers[0].ws.send(JSON.stringify({type:'test_signal'}));await settled();await delay(400);
 for(const page of pages){
  assert.equal(await page.evaluate(()=>played.filter(p=>p.url.includes('水滴音效_短.mp3')).length),1);
  assert.equal(await page.evaluate(()=>played.filter(p=>p.url.includes('水滴飞行.mp3')).length),0);
 }
 await pages[0].locator('#settings-button').click();
 await pages[0].locator('#master-volume').fill('0');
 await pages[0].locator('#continue-game').click();
 assert.equal(await pages[0].evaluate(()=>played.at(-1).volume),0);
 await scenario('finished');
 for(const page of pages){assert(await page.locator('.finish-overlay').isVisible());assert.equal(await page.locator('.return-lobby').count(),0);}
 await delay(2050);for(const page of pages)assert.equal(await page.locator('.return-lobby').innerText(),'Back to lobby');
 if(process.env.PRESENTATION_SHOTS)await pages[0].screenshot({path:process.env.PRESENTATION_SHOTS+'/nov30-result.png'});
 await pages[0].locator('.return-lobby').click();await settled();
 assert.equal(peers[0].state.game,null);assert.equal(peers[1].state.game.phase,'finished');
 for(const index of [1,2]){await pages[index].locator('.return-lobby').click();await settled();}
 assert(peers.every(peer=>peer.state.game===null));
 // Real pointer selection must send the same coordinate shown on the paper map.
 await scenario('map-placement');
 const page=pages[0];await page.locator('.tray-ship').click();
 const pos=await page.evaluate(()=>{
  const svg=document.querySelector('.board-canvas svg'),p=svg.createSVGPoint();
  const angle=-97.5*Math.PI/180;p.x=813+Math.cos(angle)*395.5;p.y=767+Math.sin(angle)*395.5;
  const screen=p.matrixTransform(svg.getScreenCTM());return{x:screen.x,y:screen.y};
 });
 await page.mouse.click(pos.x,pos.y);
 assert((await page.locator('.ship-menu').innerText()).includes('1A'));
 await page.locator('.ship-menu button').filter({hasText:'Confirm placement'}).click();await settled();
 assert.equal(peers[0].state.game.crews[0].ships[0].column,1);
 // Two independent clients create and join a fresh room after returning.
 const a=await(await fetch(origin+'/api/rooms',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'newA'})})).json();
 const b=await(await fetch(origin+'/api/rooms/'+a.room_code+'/join',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'newB'})})).json();
 for(const identity of [a,b]){
  const ws=new WebSocket(origin.replace('http','ws')+'/ws/'+a.room_code);peers.push({ws,render:Promise.resolve()});
  const state=once(ws,'message');await once(ws,'open');ws.send(JSON.stringify(identity));assert(JSON.parse((await state)[0]).players.length===2);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: 3 real clients; all 72 paper-map hit regions, actual pointer placement, public spinning dice, hit sparks, 120 energy icons, cards/audio, localized turn intro, one droplet sound, mute, independent result return and new-room sockets.');
}catch(error){console.error(logs);throw error;}
finally{
 for(const {ws} of peers)ws.close();if(browser)await browser.close();
 if(process.platform==='win32'){
  try{execFileSync('taskkill',['/PID',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}catch{}
 }else server.kill();
}
