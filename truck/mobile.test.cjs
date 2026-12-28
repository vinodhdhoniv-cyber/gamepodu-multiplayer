// Run with node --test truck/mobile.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(__dirname + '/public/mobile.js','utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

function phone({native=true,standalone=false,pointers=true,denied=false,touch=true}={}) {
  class Target extends EventTarget {
    emit(type, fields={}) {
      const e = Object.assign(new Event(type, {cancelable:true}),fields);
      this.dispatchEvent(e);
      return e.defaultPrevented;
    }
    setAttribute(k,v){this[k]=v}
    querySelector(){return this}
    setPointerCapture(id){this.captured=id}
    closest(){return null}
  }
  const window = new Target(), document = new Target(), root = new Target();
  const stage = Object.assign(new Target(),{clientWidth:390,clientHeight:844});
  const touchPad = new Target(), full = new Target(), viewport = new Target();
  const buttons = Object.fromEntries(['gas','left','right','brake'].map(key=>[key,{dataset:{key}}]));
  const live = new Set(), sizes = [], help = [];
  let requests = 0, playing = true;
  Object.assign(document,{
    documentElement:root, fullscreenEnabled:native,
    getElementById:id=>({stage,touch:touchPad,full})[id],
    elementFromPoint:x=>({closest:()=>buttons[x]}),
    exitFullscreen:async()=>{document.fullscreenElement=null; document.emit('fullscreenchange')}
  });
  if(native) root.requestFullscreen=async()=>{
    requests++;
    if(denied) throw new Error('declined');
    document.fullscreenElement=root;
    document.emit('fullscreenchange');
  };
  Object.assign(window,{PointerEvent:pointers,visualViewport:viewport,devicePixelRatio:3});
  const install = vm.runInNewContext(source+'\ninstallCakeControls',{
    window,document,navigator:{maxTouchPoints:touch?5:0,standalone,userAgent:native?'Android':'iPhone'},
    matchMedia:()=>({matches:false}),requestAnimationFrame:cb=>cb()
  });
  const controls = install({
    playing:()=>playing, drive:(key,on)=>on?live.add(key):live.delete(key),
    resize:(w,h)=>sizes.push([w,h]), help:isApple=>help.push(isApple)
  });
  function down(key,pointerId) {
    touchPad.closest=()=>buttons[key];
    return touchPad.emit('pointerdown',{pointerId,button:0});
  }
  return {window,stage,document,full,controls,live,sizes,help,down,pad:touchPad,
    stop:()=>{playing=false; controls.clear()}, requests:()=>requests};
}

test('two thumbs, arrow changes, duplicate pedal touches and cancellation',()=>{
  const {window,pad,live,down,stop}=phone();
  assert(down('gas',1)); down('left',2);
  assert.deepEqual([...live],['gas','left']);
  pad.emit('pointermove',{pointerId:2,clientX:'right'});
  assert.deepEqual([...live],['gas','right']);
  window.emit('pointercancel',{pointerId:2});
  assert.deepEqual([...live],['gas']);
  down('gas',3); window.emit('pointerup',{pointerId:1});
  assert(live.has('gas'));
  pad.emit('lostpointercapture',{pointerId:3});
  assert(!live.size);
  down('brake',4); stop(); down('gas',5);
  assert(!live.size);
});

test('rapid taps and gestures do not trigger page zoom or reframe the game',()=>{
  const {window,pad,document,down,live,sizes,stage}=phone();
  down('gas',1);
  for(let i=0;i<12;i++) {
    down('right',2); window.emit('pointerup',{pointerId:2});
    assert(pad.emit('touchend'));
    assert.deepEqual([...live],['gas']);
    window.visualViewport.emit('resize');
  }
  for(const name of ['gesturestart','gesturechange','gestureend','dblclick']) assert(document.emit(name));
  assert(document.emit('touchmove',{touches:[{},{}]}));
  assert.deepEqual(sizes,[[390,844]]);
  stage.clientWidth=844; stage.clientHeight=390;
  window.emit('orientationchange'); window.emit('resize');
  assert(!live.size);
  assert.deepEqual(sizes,[[390,844],[844,390]]);
});

test('old touch events and keyboard input release separately',()=>{
  const {pad,live,controls}=phone({pointers:false});
  const thumb=(key,identifier)=>({identifier,target:{closest:()=>({dataset:{key}})}});
  const steering=thumb('left',1), gas=thumb('gas',2);
  assert(pad.emit('touchstart',{changedTouches:[steering,gas]}));
  controls.input('KeyW','gas');
  assert.deepEqual([...live],['left','gas']);
  pad.emit('touchcancel',{changedTouches:[gas,steering]});
  assert.deepEqual([...live],['gas']);
  controls.input('KeyW'); assert(!live.size);
});

test('Play asks once, manual exit sticks, toggle still works',async()=>{
  const p=phone();
  p.controls.onPlay();
  assert.equal(p.requests(),1);
  await tick(); assert.equal(p.full.title,'Exit full screen');
  p.full.emit('click'); await tick();
  assert.equal(p.full.title,'Full screen');
  p.controls.onPlay(); assert.equal(p.requests(),1);
  p.full.emit('click'); await tick(); assert.equal(p.requests(),2);
  const desktop=phone({touch:false});
  desktop.controls.onPlay(); assert.equal(desktop.requests(),0);
});

test('iPhone Home Screen, standalone mode and fullscreen rejection',async()=>{
  const p=phone({native:false});
  p.controls.onPlay(); assert.equal(p.requests(),0);
  assert.equal(p.full.hidden,false); p.full.emit('click'); assert.deepEqual(p.help,[true]);
  const app=phone({standalone:true});
  app.controls.onPlay(); assert.equal(app.full.hidden,true); assert.equal(app.requests(),0);
  const limited=phone({denied:true});
  limited.controls.onPlay(); await tick();
  assert.deepEqual(limited.help,[]);
  limited.down('gas',1); assert(limited.live.has('gas'));
  limited.full.emit('click'); await tick();
  assert.deepEqual(limited.help,[false]);
});
