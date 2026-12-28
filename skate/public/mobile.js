'use strict';

// The game stays inside its own viewport. Driving touches are independent of
// keyboard input and each other, including two thumbs and duplicate pedal taps.
function installSkateMobile({playing, drive, resize, help}) {
  const root=document.documentElement, stage=document.querySelector('main');
  const controls=document.getElementById('touch'), full=document.getElementById('fullscreen');
  const pad=document.getElementById('pad');
  const buttons={push:document.getElementById('push'),brake:document.getElementById('brake')};
  const held=new Map();
  const mobile=()=>navigator.maxTouchPoints>0 || matchMedia('(any-pointer:coarse)').matches;
  const cancel=e=>{if(e.cancelable)e.preventDefault()};
  const options={passive:false,capture:true};
  const inDialog=e=>!!e.target.closest?.('dialog,#sheet');
  const getControl=el=>el?.closest?.('#pad,#push,#brake')?.id;
  let last={axis:0,push:false,brake:false};

  function update(){
    let steering=[...held.values()].find(v=>v.key==='pad');
    const w=pad.getBoundingClientRect().width;
    const v=steering?steering.axis:0;
    const next={axis:v,push:[...held.values()].some(v=>v.key==='push'),brake:[...held.values()].some(v=>v.key==='brake')};
    if(next.axis!==last.axis || next.push!==last.push || next.brake!==last.brake){
      drive(next, next.push && !last.push);
      last=next;
    }
    pad.querySelector('i').style.transform=steering?'translateX('+v*Math.max(0,w/2-30)+'px)':'';
    pad.setAttribute('aria-valuenow',String(Math.round(v*100)/100));
    for(const key of ['push','brake'])buttons[key].classList.toggle('pressed',next[key]);
  }
  function axisAt(clientX){
    const r=pad.getBoundingClientRect();
    const value=Math.max(-1, Math.min(1,(clientX-r.left-r.width/2)/Math.max(1,r.width*.36)));
    return Math.abs(value)<.073?0:value;
  }
  function down(id,key,x){
    if(!playing()||!key||held.has(id))return;
    held.set(id,{key,axis:key==='pad'?axisAt(x):0});update();
  }
  function move(id,x){
    const v=held.get(id);if(v?.key==='pad'){v.axis=axisAt(x);update()}
  }
  function release(id){
    if(held.delete(id))update();
  }
  function clear(){
    const ids=[...held.keys()];
    held.clear();update();
    for(const id of ids)try{if(controls.hasPointerCapture?.(id))controls.releasePointerCapture(id)}catch{}
  }

  // WebKit can still recognize pinch and double-tap in spite of touch-action.
  // Preserve scrolling and text entry in the leaderboard and help sheets.
  for(const name of ['gesturestart','gesturechange','gestureend','dblclick']){
    document.addEventListener(name,e=>{if(name!=='dblclick'||!inDialog(e))cancel(e)},options);
  }
  document.addEventListener('touchmove',e=>{
    if(e.touches.length>1 || (playing()&&!inDialog(e)))cancel(e);
  },options);
  for(const name of ['contextmenu','dragstart'])controls.addEventListener(name,cancel,options);
  if(window.PointerEvent){
    controls.addEventListener('pointerdown',e=>{
      const key=getControl(e.target);
      if(!key||!playing()||e.button!==0)return;
      cancel(e);
      try{controls.setPointerCapture(e.pointerId)}catch{}
      down(e.pointerId,key,e.clientX);
    });
    window.addEventListener('pointermove',e=>{if(held.has(e.pointerId)){cancel(e);move(e.pointerId,e.clientX)}},options);
    for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>release(e.pointerId),true);
    controls.addEventListener('lostpointercapture',e=>{if(e.target===controls)release(e.pointerId)});
    for(const name of ['touchstart','touchend'])controls.addEventListener(name,cancel,options);
  }else{
    for(const name of ['touchstart','touchmove','touchend','touchcancel']){
      controls.addEventListener(name,e=>{
        cancel(e);
        for(const touch of e.changedTouches){
          if(name==='touchstart')down(touch.identifier,getControl(touch.target),touch.clientX);
          else if(name==='touchmove')move(touch.identifier,touch.clientX);
          else release(touch.identifier);
        }
      },options);
    }
  }
  window.addEventListener('blur',clear);
  window.addEventListener('pagehide',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});

  // Fit the buffers to the CSS stage, never a pinch-zoomed visual viewport.
  // Only change framebuffer sizes when the actual stage dimensions change.
  let pending=false,width=0,height=0,density=0;
  function fit(){
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{
      pending=false;
      const w=stage.clientWidth,h=stage.clientHeight,d=Math.min(window.devicePixelRatio||1,1.5);
      if(!w||!h||(w===width&&h===height&&d===density))return;
      width=w;height=h;density=d;resize();
    });
  }
  window.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('resize',fit);
  window.addEventListener('orientationchange',()=>{clear();fit()});
  window.addEventListener('pageshow',fit);
  if(window.ResizeObserver)new ResizeObserver(fit).observe(stage);

  const current=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const installed=()=>navigator.standalone===true||matchMedia('(display-mode:standalone)').matches||
    (matchMedia('(display-mode:fullscreen)').matches&&!current());
  const apple=()=>/iPhone|iPod|iPad/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const supported=()=>(root.requestFullscreen&&document.fullscreenEnabled!==false)||
    (root.webkitRequestFullscreen&&document.webkitFullscreenEnabled!==false);
  let attempted=false, toggling=false, previous=false;
  function sync(){
    const active=!!current();
    if(active!==previous){clear();previous=active}
    full.hidden=!active&&(installed()||(!supported()&&!mobile()));
    full.title=active?'Exit full screen':'Full screen';
    full.setAttribute('aria-label',full.title);
    full.setAttribute('aria-pressed',String(active));
    full.querySelector('use').setAttribute('href',active?'#skate-contract':'#skate-expand');
    fit();
  }
  async function enter(manual){
    if(current()||installed()||toggling)return;
    attempted=true;
    if(supported()){
      toggling=true;
      try{
        if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'});
        else await root.webkitRequestFullscreen();
        sync();return;
      }catch{}finally{toggling=false}
    }
    if(manual&&!current())help(apple());
  }
  full.addEventListener('click',async()=>{
    if(toggling)return;
    if(!current())return enter(true);
    toggling=true;
    try{
      if(document.exitFullscreen)await document.exitFullscreen();
      else await document.webkitExitFullscreen();
    }catch{}finally{toggling=false;sync()}
  });
  for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,sync);
  sync();
  return {clear,fit,onPlay(){if(mobile()&&!attempted&&!installed()&&supported())enter(false)}};
}
