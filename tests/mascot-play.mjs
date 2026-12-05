// Geometry and interaction destinations must remain usable after resize or noisy input.
// This runs without a DOM: loading the controller must not open the playground by itself.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../mascot-play.js',import.meta.url),'utf8');
const hideSources = ['mascot-hide.js', 'mascot-hide-together.js'].map(name => readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const context={window:{}};
runInNewContext(source,context);
const core=context.window.MASCOT_PLAY_CORE;
assert.ok(core,'playground geometry is available without creating a DOM');
const {clamp,fitPosition,coverLayout,pickHidingSpots,snowTarget,lerp}=core;
for(const fn of [clamp,fitPosition,coverLayout,pickHidingSpots,snowTarget,lerp])assert.equal(typeof fn,'function');
const plain=value=>JSON.parse(JSON.stringify(value));
const validPoint=point=>assert.ok(Number.isFinite(point.x)&&Number.isFinite(point.y),'coordinates stay finite');

assert.equal(clamp(-20,8,200),8);
assert.equal(clamp(500,8,200),200);
assert.equal(clamp(84,8,200),84);
for(const value of [NaN,Infinity,-Infinity,undefined,null]){
  const actual=clamp(value,8,200);
  assert.ok(Number.isFinite(actual)&&actual>=8&&actual<=200,'invalid pointer coordinates are bounded');
}
assert.equal(lerp(10,110,0),10);
assert.equal(lerp(10,110,1),110);
assert.equal(lerp(10,110,.25),35);
assert.equal(lerp(110,10,.75),35);

let placementCases=0;
for(const width of [280,320,375,390,720,1280])for(const height of [160,220,280,350]){
  for(const [itemWidth,itemHeight] of [[56,112],[64,128],[46,46]]){
    for(const [x,y] of [[-500,-500],[0,0],[width/2,height/2],[width+500,height+500],[NaN,Infinity]]){
      const point=fitPosition(x,y,width,height,itemWidth,itemHeight);
      validPoint(point);
      assert.ok(point.x>=8&&point.x+itemWidth<=width-8+1e-9,'character stays inside horizontal touch area');
      assert.ok(point.y>=8&&point.y+itemHeight<=height-8+1e-9,'character stays inside vertical touch area');
      placementCases++;
    }
  }
}
for(const width of [0,12,50])for(const height of [0,12,90]){
  const point=fitPosition(200,200,width,height,64,128);
  validPoint(point);
  assert.deepEqual(plain(point),{x:0,y:0},'collapsed stage has a deterministic origin');
}

let coverCases=0;
for(const width of [280,320,375,390,720])for(const height of [220,280,350]){
  for(const [coverWidth,coverHeight] of [[72,88],[64,80]]){
    const covers=coverLayout(width,height,coverWidth,coverHeight);
    assert.equal(covers.length,4);
    assert.equal(new Set(covers.map(point=>point.x+','+point.y)).size,4,'hiding places are distinct');
    for(const point of covers){
      validPoint(point);
      assert.ok(point.x>=0&&point.y>=0);
      assert.ok(point.x+coverWidth<=width+1e-9&&point.y+coverHeight<=height+1e-9,'hiding place is reachable within stage');
    }
    for(let a=0;a<covers.length;a++)for(let b=a+1;b<covers.length;b++){
      const first=covers[a],second=covers[b];
      const intersects=first.x<second.x+coverWidth&&first.x+coverWidth>second.x&&first.y<second.y+coverHeight&&first.y+coverHeight>second.y;
      assert.equal(intersects,false,'hiding buttons do not cover each other');
    }
    coverCases++;
  }
}
for(const value of [0,.00001,.25,.5,.75,.999999,1,-1,NaN,Infinity]){
  const spots=pickHidingSpots(()=>value);
  assert.equal(spots.length,2);
  assert.ok(spots.every(index=>Number.isInteger(index)&&index>=0&&index<4));
  assert.notEqual(spots[0],spots[1],'each child gets a different hiding place');
}
const seen=new Set();
for(let seed=0;seed<20;seed++){
  let call=0;
  const spots=pickHidingSpots(()=>((seed*7+(call++)*11)%20)/20);
  spots.forEach(index=>seen.add(index));
}
assert.equal(seen.size,4,'all hiding places can be chosen');

for(const width of [280,320,375,390,720])for(const size of [40,46,58]){
  for(const start of [8,width/2,width-size-8])for(const delta of [-2000,-90,0,90,2000,NaN]){
    const target=snowTarget(start,delta,width,size);
    assert.ok(Number.isFinite(target));
    assert.ok(target>=0&&target+size<=width,'snowball always stays reachable');
  }
}
assert.ok(snowTarget(150,90,390)>150,'rightward throw travels right');
assert.ok(snowTarget(150,-90,390)<150,'leftward throw travels left');
assert.ok(snowTarget(100,0,390)>100,'tap without drag still rolls the snowball');
assert.ok(Number.isFinite(snowTarget(NaN,NaN,390)),'cancelled or invalid pointer data cannot produce NaN');
for(const width of [0,12,40])assert.equal(snowTarget(100,80,width),0,'collapsed stage cannot move ball offscreen');

console.log(`PASS: ${placementCases} bounded placements, collapsed-stage recovery, ${coverCases} hiding layouts, distinct randomized hiding places, snowball directions/bounds, and interpolation`);

// A deliberately small DOM fixture exercises cancellation without depending on wall-clock time.
// It is not a substitute for real layout, touch, SVG, or Safari verification.
function fixture() {
  let now=0, nextTimer=0, suspended=0, resumed=0;
  const tasks=new Map();
  const events=()=>({events:{},addEventListener(name,fn){(this.events[name]??=[]).push(fn);},fire(name,event={}){for(const fn of this.events[name]||[])fn({preventDefault(){},...event});}});
  const doc={...events(),hidden:false,activeElement:null};
  class Element {
    constructor(tag='div',className=''){
      Object.assign(this,events());
      this.tagName=tag.toUpperCase();this.className=className;this.children=[];this.parentElement=null;this.attrs={};this.dataset={};this.style={};this.hidden=false;this.disabled=false;this.inert=false;this.isConnected=true;this.textContent='';
      this.offsetWidth=64;this.offsetHeight=128;this.clientWidth=350;this.clientHeight=280;this.captured=new Set();
      this.classList={toggle:(name,on)=>{const classes=new Set(this.className.split(' ').filter(Boolean));if(on)classes.add(name);else classes.delete(name);this.className=[...classes].join(' ');}};
    }
    append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
    replaceChildren(...nodes){for(const old of this.children)old.parentElement=null;this.children=[];this.append(...nodes);}
    remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(node=>node!==this);this.isConnected=false;}
    setAttribute(key,value){this.attrs[key]=String(value);if(key==='open')this.open=true;}
    getAttribute(key){return this.attrs[key]??null;}
    removeAttribute(key){delete this.attrs[key];if(key==='open')this.open=false;}
    matches(selector){
      if(selector==='[hidden]')return this.hidden;
      if(selector==='[data-cover]')return this.dataset.cover!==undefined;
      if(selector.startsWith('.'))return this.className.split(' ').includes(selector.slice(1));
      if(selector==='button:not([disabled]),[tabindex="0"]')return (this.tagName==='BUTTON'&&!this.disabled)||this.tabIndex===0;
      return this.tagName.toLowerCase()===selector;
    }
    closest(selector){for(let node=this;node;node=node.parentElement)if(node.matches(selector))return node;return null;}
    querySelectorAll(selector){const result=[];for(const child of this.children){if(child.matches(selector))result.push(child);result.push(...child.querySelectorAll(selector));}return result;}
    querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
    cloneNode(){const clone=new Element(this.tagName,this.className);clone.attrs={...this.attrs};clone.dataset={...this.dataset};clone.textContent=this.textContent;return clone;}
    getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight};}
    getClientRects(){return this.closest('[hidden]')?[]:[this.getBoundingClientRect()];}
    focus(){doc.activeElement=this;}
    setPointerCapture(id){this.captured.add(id);}
    hasPointerCapture(id){return this.captured.has(id);}
    releasePointerCapture(id){this.captured.delete(id);this.fire('lostpointercapture',{pointerId:id});}
    showModal(){this.open=true;}
    close(){this.open=false;this.fire('close');}
  }
  const node=(tag='div',className='')=>new Element(tag,className);
  doc.createElement=tag=>node(tag);
  doc.body=node('body');
  doc.body.style={position:'',top:'',left:'',width:'',overflow:''};
  const main=node('main'),nav=node('nav','bottom-nav'),controls=node('div','roam-controls');
  doc.body.append(main,nav,controls);
  doc.querySelector=selector=>doc.body.querySelector(selector);
  const view={dialog:node('dialog','mascot-play'),stage:node('div','mp-stage'),close:node('button'),title:node('h2'),status:node('p'),hint:node('p'),snowball:node('button','mp-snowball'),snowman:node(),footprint:node(),toolbar:node(),propTray:node(),sceneButton:node('button'),hideButton:node('button'),resetButton:node('button'),propMarkup:{none:'',flag:'flag',pinwheel:'pinwheel',shovel:'shovel'}};
  view.hideRoles = node();
  view.hideRoleButtons = ['find','hide'].map(role => {
    const button = node('button');
    button.dataset.hideRole = role;
    view.hideRoles.append(button);
    return button;
  });
  view.snowball.offsetWidth=view.snowball.offsetHeight=46;
  view.actors=['boy','girl'].map(who=>{const root=node('button','mp-character'),bubble=node(),prop=node();root.setAttribute('aria-label',who==='boy'?'青い服の子':'ピンクの服の子');root.dataset.who=who;root.append(bubble,prop);return {root,motion:node(),svg:node(),prop,bubble,who};});
  view.covers=Array.from({length:4},(_,i)=>{const cover=node('button','mp-cover');cover.dataset.cover=String(i);cover.offsetWidth=72;cover.offsetHeight=88;cover.setAttribute('aria-label','place '+i);cover.append(node('span','mp-cover-peek'));return cover;});
  view.modeButtons=['grab','scene','snow','follow','hide','props'].map(mode=>{const button=node('button');button.dataset.mode=mode;return button;});
  view.actorButtons=['boy','girl'].map(who=>{const button=node('button');button.dataset.who=who;return button;});
  view.propButtons=['none','flag','pinwheel','shovel'].map(prop=>{const button=node('button');button.dataset.prop=prop;return button;});
  view.stage.append(...view.covers,...view.actors.map(actor=>actor.root),view.snowball,view.snowman,view.footprint);
  view.propTray.append(...view.actorButtons,...view.propButtons);
  view.dialog.append(view.close,view.stage,...view.modeButtons,view.hideRoles,view.propTray,view.sceneButton,view.hideButton,view.resetButton);
  const reduced={...events(),matches:false};
  const window={...events(),scrollX:0,scrollY:320,scrollTo(value){this.scrollX=value.left;this.scrollY=value.top;},MASCOT_PLAY_VIEW:{create(){doc.body.append(view.dialog);return view;}},MASCOT_SCENES:{durationFor:()=>2800}};
  const setTimer=(fn,delay)=>{tasks.set(++nextTimer,{fn,at:now+delay});return nextTimer;};
  const sandbox={window,document:doc,performance:{now:()=>now},setTimeout:setTimer,clearTimeout:id=>tasks.delete(id),requestAnimationFrame:fn=>setTimer(()=>fn(now),16),cancelAnimationFrame:id=>tasks.delete(id)};
  for (const moduleSource of hideSources) runInNewContext(moduleSource, sandbox);
  runInNewContext(source,sandbox);
  const controller=window.MASCOT_PLAY.create({sprite:{},suspend(){suspended++;},resume(){resumed++;},reduced});
  const launch=nav.children[0];
  const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
  async function advance(ms){
    const end=now+ms;
    await flush();
    for(let safety=0;safety<10000;safety++){
      const next=[...tasks].filter(([,task])=>task.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next)break;
      const [id,task]=next;tasks.delete(id);now=task.at;task.fn();await flush();
      assert.ok(safety<9999,'no runaway scheduled work');
    }
    now=end;await flush();
  }
  const click=(target,detail=0)=>view.stage.fire('click',{target,detail,clientX:175,clientY:240});
  const mode=name=>view.modeButtons.find(button=>button.dataset.mode===name).fire('click');
  const pointer=(type,target,id=1,extra={})=>view.stage.fire(type,{target,pointerId:id,isPrimary:true,pointerType:'touch',button:0,clientX:100,clientY:180,...extra});
  return {doc,window,view,controller,launch,main,nav,controls,reduced,tasks,advance,flush,click,mode,pointer,get suspended(){return suspended;},get resumed(){return resumed;}};
}

{
  const f=fixture();
  f.launch.focus();f.controller.open();f.controller.open();
  assert.equal(f.suspended,1,'duplicate open does not duplicate suspension');
  assert.equal(f.controller.isOpen(),true);assert.equal(f.view.dialog.open,true);
  assert.equal(f.main.inert,true);assert.equal(f.doc.body.style.position,'fixed');
  assert.equal(f.doc.activeElement,f.view.close);
  assert.equal(f.window.MASCOT_PLAY.create({sprite:{}}),null,'initialization is idempotent');
  f.pointer('pointerdown',f.view.actors[0].root,1);
  await f.advance(170);assert.equal(f.view.actors[0].root.dataset.action,'lifted');
  f.pointer('pointerdown',f.view.actors[1].root,2,{isPrimary:false});
  f.pointer('pointermove',f.view.actors[1].root,2,{clientX:280,clientY:50,isPrimary:false});
  assert.equal(f.view.actors[1].root.dataset.action,'wave','second touch does not steal drag');
  f.pointer('pointercancel',f.view.actors[0].root,1);
  await f.advance(1500);
  assert.equal(f.view.stage.captured.size,0);assert.equal(f.view.actors[0].root.dataset.action,'idle');
  f.pointer('pointerdown',f.view.actors[1].root,3);
  f.controller.close();f.controller.close();
  await f.advance(5000);
  assert.equal(f.resumed,1,'duplicate close resumes only once');
  assert.equal(f.tasks.size,0,'closing cancels long presses, animation frames, and effects');
  assert.equal(f.main.inert,false);assert.equal(f.doc.body.style.position,'');assert.equal(f.window.scrollY,320);
  assert.equal(f.doc.activeElement,f.launch);assert.equal(f.view.dialog.open,false);
  f.controller.open();assert.equal(f.suspended,2);assert.ok(f.view.actors.every(actor=>!actor.root.hidden));
  f.controller.close();
}
// A real dialog queues its native close event; a quick reopen can happen first.
{
  const f = fixture();
  f.view.dialog.close = () => { f.view.dialog.open = false; };
  f.controller.open();
  f.controller.close();
  f.controller.open();
  f.view.dialog.fire('close');
  assert.equal(f.controller.isOpen(), true, 'the old native event cannot close the new session');
  assert.equal(f.main.inert, true);
  assert.equal(f.resumed, 1, 'the reopened playground still owns background suspension');
  f.controller.close();
  assert.equal(f.main.inert, false);
}
{
  const f=fixture();f.controller.open();f.mode('snow');
  f.click(f.view.snowball);await f.advance(120);
  f.mode('follow');f.click(f.view.stage);await f.advance(2500);
  assert.equal(f.view.stage.dataset.mode,'follow');assert.match(f.view.status.textContent,/ついたよ/);
  assert.equal(f.view.snowball.hidden,true);assert.equal(f.view.snowman.hidden,true);
  f.mode('snow');
  for(let i=0;i<3;i++){f.click(f.view.snowball);await f.advance(2100);}
  assert.equal(f.view.snowman.hidden,false,'three completed exchanges make a snowman');
  f.mode('hide');
  const occupied=f.view.covers.filter(cover=>cover.dataset.who);
  assert.equal(occupied.length,2);assert.ok(f.view.actors.every(actor=>actor.root.hidden));
  for(const cover of occupied)f.click(cover);
  assert.match(f.view.status.textContent,/ふたりとも/);assert.ok(f.view.actors.every(actor=>!actor.root.hidden));
  for(const cover of f.view.covers)f.click(cover);
  assert.match(f.view.status.textContent,/ふたりとも/,'tapping an empty cover after completion keeps the success message');
  f.view.hideButton.fire('click');assert.ok(f.view.actors.every(actor=>actor.root.hidden));
  f.mode('props');f.view.actorButtons[1].fire('click');f.view.propButtons[3].fire('click');
  await f.advance(600);assert.equal(f.view.actors[1].prop.innerHTML,'shovel');assert.ok(f.view.stage.querySelectorAll('.mp-snow-puff').length>0);
  f.mode('grab');assert.equal(f.view.stage.querySelectorAll('.mp-snow-puff').length,0);
  await f.advance(5000);assert.equal(f.view.stage.dataset.mode,'grab');assert.equal(f.tasks.size,0);
  f.controller.close();
}
{
  const f=fixture();f.controller.open();f.mode('scene');await f.advance(250);
  f.doc.hidden=true;f.doc.fire('visibilitychange');await f.advance(5000);
  assert.equal(f.tasks.size,0);assert.equal(f.view.stage.dataset.mascotScene,undefined);
  assert.ok(f.view.actors.every(actor=>actor.root.dataset.action==='idle'));
  f.doc.hidden=false;f.mode('grab');
  f.pointer('pointerdown',f.view.actors[0].root,1);await f.advance(200);
  f.reduced.matches=true;f.reduced.fire('change');await f.advance(100);
  assert.equal(f.view.stage.captured.size,0);assert.ok(f.view.actors.every(actor=>actor.root.dataset.action==='idle'));
  f.mode('follow');f.click(f.view.stage);await f.flush();
  assert.match(f.view.status.textContent,/ついたよ/,'reduced-motion mode still completes the interaction');
  f.view.stage.clientWidth=280;f.view.stage.clientHeight=220;f.window.fire('resize');
  assert.ok(f.view.actors.every(actor=>!actor.root.style.transform.includes('NaN')));
  f.view.dialog.fire('keydown',{key:'Escape'});assert.equal(f.controller.isOpen(),false);assert.equal(f.tasks.size,0);
}
{
  const f=fixture();
  f.main.inert=true;f.launch.focus();
  const nativeShow=f.view.dialog.showModal;
  f.view.dialog.showModal=()=>{throw new Error('Native dialog refused to open');};
  f.controller.open();
  assert.equal(f.controller.isOpen(),false);assert.equal(f.doc.body.style.position,'');
  assert.equal(f.main.inert,true,'a preexisting inert state is preserved');assert.equal(f.nav.inert,false);
  assert.equal(f.resumed,1);assert.equal(f.tasks.size,0);assert.equal(f.launch.getAttribute('aria-expanded'),'false');
  f.view.dialog.showModal=nativeShow;f.controller.open();assert.equal(f.controller.isOpen(),true,'a failed open remains retryable');
  f.pointer('pointerdown',f.view.actors[0].root,8);await f.advance(200);
  f.view.stage.releasePointerCapture(8);await f.advance(1500);
  assert.equal(f.view.stage.captured.size,0);assert.equal(f.view.actors[0].root.dataset.action,'idle');
  f.controller.close();
  f.view.dialog.showModal=undefined;f.controller.open();
  assert.equal(f.view.dialog.getAttribute('aria-modal'),'true','native-dialog fallback retains modal semantics');
  f.controller.close();assert.equal(f.tasks.size,0);
}
// A child can ask for help or finish unassisted. The rabbit is an optional fourth interaction.
{
  const f = fixture();
  f.controller.open();
  f.mode('hide');
  for (let round = 1; round <= 3; round++) {
    const occupied = f.view.covers.filter(cover => cover.dataset.who);
    const empty = f.view.covers.find(cover => !cover.dataset.who);
    assert.deepEqual(occupied.map(cover => cover.dataset.peek).sort(), ['boot', 'hat']);
    f.click(empty);
    assert.equal(empty.dataset.rustle, 'yes');
    assert.equal(f.view.stage.dataset.hideRound, 'search');
    await f.advance(800);
    assert.equal(empty.dataset.rustle, undefined);

    f.click(occupied[0]);
    const helper = f.view.actors.find(actor => !actor.root.hidden);
    assert.equal(helper.root.tabIndex, 0);
    assert.equal(helper.root.dataset.hideRole, 'helper');
    f.click(helper.root);
    assert.equal(helper.root.dataset.action, 'hide-point');
    assert.equal(occupied[1].dataset.hint, 'peek');
    await f.advance(1500);
    assert.equal(occupied[1].dataset.hint, undefined);
    assert.equal(f.view.actors.filter(actor => actor.root.hidden).length, 1, 'a hint never solves the game');

    f.click(occupied[1]);
    assert.equal(f.view.stage.dataset.hideRound, 'found');
    await f.advance(700);
    if (round === 2) assert.equal(f.view.stage.dataset.mascotScene, 'highfive', 'second reunion has a different response');
    await f.advance(3000);
    const pile = f.view.covers[2];
    if (round === 3) {
      assert.equal(pile.dataset.rabbit, 'waiting');
      f.click(pile);
      assert.equal(pile.dataset.rabbit, 'found');
      assert.match(f.view.status.textContent, /雪うさぎ/);
    } else {
      assert.equal(pile.dataset.rabbit, undefined);
      f.view.hideButton.fire('click');
    }
  }
  f.mode('follow');
  assert.ok(f.view.covers.every(cover => !cover.dataset.rabbit && !cover.dataset.hint));
  assert.ok(f.view.actors.every(actor => !actor.root.dataset.hideRole));
  f.controller.close();
  await f.advance(5000);
  assert.equal(f.tasks.size, 0);
}
// Hovering over the other child triggers one jump per drag and still leads to the old high five.
{
  const f = fixture();
  f.controller.open();
  const [held, buddy] = f.view.actors.map(actor => actor.root);
  f.pointer('pointerdown', held);
  f.pointer('pointermove', held, 1, {clientX:120, clientY:60});
  assert.equal(buddy.dataset.action, 'look-up');
  f.pointer('pointermove', held, 1, {clientX:240, clientY:60});
  await f.advance(180);
  assert.equal(buddy.dataset.action, 'reach-up');
  await f.advance(600);
  f.pointer('pointermove', held, 1, {clientX:240, clientY:60});
  await f.advance(180);
  assert.equal(buddy.dataset.action, 'look-up', 'holding over the same child cannot repeat the jump');
  f.pointer('pointerup', held);
  await f.advance(1050);
  assert.equal(f.view.stage.dataset.mascotScene, 'highfive');
  f.controller.close();
}

// Moving the destination reverses which child leads. A new request supersedes the current one.
{
  const f = fixture();
  f.controller.open();
  f.mode('follow');
  const [left, right] = f.view.actors.map(actor => actor.root);
  const call = (x, y) => f.view.stage.fire('click', {target:f.view.stage, detail:0, clientX:x, clientY:y});
  call(340, 240);
  assert.equal(right.dataset.action, 'walk');
  assert.equal(left.dataset.action, 'idle');
  await f.advance(550);
  assert.match(right.dataset.action, /^wait-(left|right)$/);
  call(5, 230);
  assert.equal(left.dataset.action, 'walk');
  assert.equal(right.dataset.action, 'idle');
  await f.advance(1250);
  assert.match(f.view.status.textContent, /ついたよ/);
  call(75, 230);
  assert.match(f.view.status.textContent, /ちょこっと/);
  f.controller.close();
  await f.advance(2000);
  assert.equal(f.tasks.size, 0);
}

// Role selection, a cancelled drag, hide by keyboard, replay and leaving during the return trip.
{
  const f = fixture();
  f.controller.open();
  f.mode('hide');
  f.view.hideRoleButtons[1].fire('click');
  const {stage, covers, actors} = f.view;
  const roleButtons = f.view.dialog.querySelector('.mp-reverse-roles').children;
  const go = stage.querySelector('.mp-reverse-go');
  roleButtons[1].fire('click');
  assert.equal(actors[1].root.dataset.reverseRole, 'hider');
  assert.equal(actors[0].root.dataset.action, 'count');
  f.pointer('pointerdown', actors[1].root, 2);
  assert.equal(actors[1].root.dataset.action, 'lifted');
  f.pointer('pointercancel', actors[1].root, 2);
  assert.equal(actors[1].root.hidden, false);
  assert.equal(stage.captured.size, 0);
  f.click(covers[3]);
  assert.equal(stage.dataset.reversePhase, 'ready');
  assert.equal(actors[1].root.hidden, true);
  assert.equal(f.doc.activeElement, go);
  go.fire('click');
  go.fire('click');
  assert.equal(stage.dataset.reversePhase, 'seek');
  await f.advance(1550);
  assert.equal(actors[0].root.dataset.action, 'look', 'seeker pauses after running past the hider');
  await f.advance(1450);
  assert.equal(stage.dataset.reversePhase, 'found');
  assert.ok(actors.every(actor => !actor.root.hidden));
  go.fire('click');
  assert.equal(stage.dataset.reversePhase, 'choose');
  assert.equal(actors[0].root.dataset.reverseRole, 'hider', 'roles swap after a completed search');
  const positions = coverLayout(stage.clientWidth, stage.clientHeight, 72, 88);
  covers.forEach((cover, i) => {
    const {x, y} = positions[i];
    cover.getBoundingClientRect = () => ({left:x, top:y, right:x+72, bottom:y+88});
  });
  const drop = {clientX:positions[0].x+36, clientY:positions[0].y+44};
  f.pointer('pointerdown', actors[0].root, 4);
  f.pointer('pointermove', actors[0].root, 4, drop);
  assert.equal(covers[0].dataset.drop, 'true');
  f.pointer('pointerup', actors[0].root, 4, drop);
  assert.equal(covers[0].dataset.chosen, 'true', 'dropping on a cover selects the correct hiding place');
  assert.equal(stage.captured.size, 0);
  go.fire('click');
  f.view.hideRoleButtons[0].fire('click');
  assert.equal(stage.dataset.hideRound, 'search');
  await f.advance(5000);
  assert.equal(stage.dataset.reversePhase, undefined);
  assert.ok(actors.every(actor => actor.root.hidden));
  assert.ok(covers.every(cover => !cover.disabled), 'the new normal game accepts input on every cover');
  f.controller.close();
  assert.equal(f.tasks.size, 0);
}
console.log('PASS: duplicate initialization/open/close, scroll/focus restoration, multi-touch and pointer cancellation, mid-animation mode changes, snowman completion, hide/reveal/restart, prop-effect cleanup, hidden-page cleanup, resize, reduced-motion completion, dialog failure recovery/fallback, and lost pointer capture');
console.log('PASS: helper hints, optional rabbit, alternate reunions, lift-and-reach, follow leader choice, reverse hide and seek, replay and interruption');
