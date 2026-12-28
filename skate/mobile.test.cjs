// Run with node --test skate/mobile.test.cjs
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/public/mobile.js','utf8');
const tick=()=>new Promise(r=>setImmediate(r));

function phone({native=true,standalone=false,pointers=true,denied=false,touch=true}={}){
  class Target extends EventTarget {
    emit(type,fields={}){
      const e=Object.assign(new Event(type,{cancelable:true}),fields);
      this.dispatchEvent(e);
      return e.defaultPrevented;
    }
    setAttribute(k,v){this[k]=v}
    querySelector(){return this.child??this}
    closest(){return null}
    setPointerCapture(id){this.capture??=new Set();this.capture.add(id)}
    hasPointerCapture(id){return this.capture?.has(id)}
    releasePointerCapture(id){this.capture?.delete(id)}
    getBoundingClientRect(){return {left:10,width:140}}
  }
  const stage=Object.assign(new Target(),{clientWidth:390,clientHeight:844});
  const window=new Target(),document=new Target(),root=new Target(),controls=new Target(),viewport=new Target();
  const full=new Target(),pad=new Target(),push=new Target(),brake=new Target();
  pad.child={style:{}};
  for(const [key,btn] of Object.entries({pad,push,brake})){
    btn.id=key;btn.classList={toggle:(c,v)=>btn[c]=v};btn.closest=()=>btn;
  }
  const sizes=[],help=[],moves=[];
  let playing=true,requests=0,state={axis:0,push:false,brake:false};
  Object.assign(document,{
    fullscreenEnabled:native,documentElement:root,
    getElementById:id=>({touch:controls,fullscreen:full,pad,push,brake})[id],
    querySelector:()=>stage,
    exitFullscreen:async()=>{document.fullscreenElement=null;document.emit('fullscreenchange')}
  });
  if(native)root.requestFullscreen=async opts=>{
    requests++;assert.equal(opts.navigationUI,'hide');
    if(denied)throw new Error('declined');
    document.fullscreenElement=root;document.emit('fullscreenchange');
  };
  Object.assign(window,{PointerEvent:pointers,visualViewport:viewport,devicePixelRatio:3});
  // Synthetic direct target dispatch does not bubble like a browser; the
  // currentTarget reproduces the relevant matched control for the handler.
  controls.closest=()=>controls.activeButton;
  const install=vm.runInNewContext(source+'\ninstallSkateMobile',{
    window,document,navigator:{maxTouchPoints:touch?5:0,standalone,userAgent:native?'Android':'iPhone'},
    matchMedia:()=>({matches:false}),requestAnimationFrame:cb=>cb()
  });
  const installed=install({
    playing:()=>playing,drive:(next,kick)=>{state={...next};moves.push({state,kick})},
    resize:()=>sizes.push([stage.clientWidth,stage.clientHeight]),help:apple=>help.push(apple)
  });
  function down(key,pointerId,x=80){
    controls.activeButton={pad,push,brake}[key];
    return controls.emit('pointerdown',{pointerId,button:0,clientX:x});
  }
  return {window,document,controls,stage,full,pad,push,brake,installed,sizes,help,moves,down,requests:()=>requests,
    state:()=>state,stop:()=>{playing=false;installed.clear()}};
}
test('hold push while steering, braking, releasing and canceling independent fingers',()=>{
  const p=phone();
  assert(p.down('push',1));assert(p.down('pad',2,130));
  assert.deepEqual(p.state(),{axis:0.9920634920634921,push:true,brake:false});
  p.window.emit('pointermove',{pointerId:2,clientX:12});
  assert.equal(p.state().axis,-1);assert(p.state().push);
  p.down('brake',3);assert(p.state().brake);
  p.down('push',4);p.window.emit('pointerup',{pointerId:1});assert(p.state().push);
  p.window.emit('pointercancel',{pointerId:2});assert.equal(p.state().axis,0);
  p.controls.emit('lostpointercapture',{pointerId:4});assert(!p.state().push);
  p.window.emit('pointerup',{pointerId:3});assert(!p.state().brake);
  assert.equal(p.moves.filter(x=>x.kick).length,1);
});
test('cancel zoom gestures, ignore transient visual viewport changes, fit rotation',()=>{
  const p=phone();
  p.down('push',1);
  for(let i=0;i<12;i++){
    p.down('pad',2,35);p.window.emit('pointerup',{pointerId:2});
    assert(p.controls.emit('touchend'));assert(p.state().push);
    p.window.visualViewport.emit('resize');
  }
  for(const name of ['gesturestart','gesturechange','gestureend','dblclick'])assert(p.document.emit(name));
  assert(p.document.emit('touchmove',{touches:[{},{}]}));
  assert.deepEqual(p.sizes,[[390,844]]);
  p.stage.clientWidth=844;p.stage.clientHeight=390;p.window.emit('orientationchange');
  assert.deepEqual(p.state(),{axis:0,push:false,brake:false});
  assert.deepEqual(p.sizes,[[390,844],[844,390]]);
  p.down('brake',3);p.stop();p.down('push',4);
  assert.deepEqual(p.state(),{axis:0,push:false,brake:false});
});
test('legacy Safari touch fallback, steering and simultaneous gas',()=>{
  const p=phone({pointers:false,native:false});
  const thumb=(target,identifier,x)=>({target,identifier,clientX:x});
  const a=thumb(p.pad,1,130),b=thumb(p.push,2,0);
  assert(p.controls.emit('touchstart',{changedTouches:[a,b]}));
  assert(p.state().push);assert(p.state().axis>.9);
  a.clientX=12;p.controls.emit('touchmove',{changedTouches:[a]});
  assert.equal(p.state().axis,-1);
  p.controls.emit('touchcancel',{changedTouches:[a,b]});
  assert.deepEqual(p.state(),{axis:0,push:false,brake:false});
});
test('native full screen auto-enters on play, toggle exits and re-enters',async()=>{
  const p=phone();p.installed.onPlay();assert.equal(p.requests(),1);await tick();
  assert.equal(p.full.title,'Exit full screen');
  p.full.emit('click');await tick();assert.equal(p.full.title,'Full screen');
  p.installed.onPlay();assert.equal(p.requests(),1);
  p.full.emit('click');await tick();assert.equal(p.requests(),2);
  const d=phone({touch:false});d.installed.onPlay();assert.equal(d.requests(),0);
});
test('iPhone home screen instructions and declined fullscreen fallback',async()=>{
  const p=phone({native:false});p.installed.onPlay();assert.equal(p.requests(),0);
  assert(!p.full.hidden);p.full.emit('click');assert.deepEqual(p.help,[true]);
  const app=phone({native:false,standalone:true});assert(app.full.hidden);app.installed.onPlay();assert.equal(app.requests(),0);
  const denied=phone({denied:true});denied.installed.onPlay();await tick();
  assert.deepEqual(denied.help,[]);denied.down('push',2);assert(denied.state().push);
  denied.full.emit('click');await tick();assert.deepEqual(denied.help,[false]);
});
