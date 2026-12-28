// Keep game gestures on this route. Ordinary taps still activate the HUD and menus.
export function fitScreen(hint,resize,release){
 const doc=document,root=doc.documentElement,btn=doc.getElementById('screenBtn');
 const visible=()=>doc.fullscreenElement||doc.webkitFullscreenElement;
 const standalone=matchMedia('(display-mode: standalone)');
 const fullscreen=matchMedia('(display-mode: fullscreen)');
 const apple=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 function sync(){
  const full=!!visible();
  btn.hidden=!full&&(navigator.standalone===true||standalone.matches||fullscreen.matches);
  btn.setAttribute('aria-pressed',String(full));
  btn.setAttribute('aria-label',full?'Exit full screen':'Full screen');
 }
 function changed(){sync();release();resize()}
 function unavailable(){
  if(visible())return;
  hint(apple
   ?'To hide the browser bars, open this game in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if shown, tap Add, then launch Day Zero from your Home Screen.'
   :'This browser can’t hide its bars here. Open this game in Chrome and tap Full screen, or use Add to Home screen in the browser menu. You can also rotate your phone to play in landscape.')
 }
 btn.onclick=async()=>{
  if(visible()){
   try{await (doc.exitFullscreen||doc.webkitExitFullscreen).call(doc)}catch{sync()}
   return
  }
  try{
   if(root.requestFullscreen&&doc.fullscreenEnabled!==false)await root.requestFullscreen({navigationUI:'hide'});
   else if(root.webkitRequestFullscreen&&doc.webkitFullscreenEnabled!==false)await root.webkitRequestFullscreen();
   else unavailable()
  }catch{unavailable()}
 };
 for(const name of ['fullscreenchange','webkitfullscreenchange'])doc.addEventListener(name,changed);
 for(const name of ['fullscreenerror','webkitfullscreenerror'])doc.addEventListener(name,unavailable);
 standalone.addEventListener?.('change',sync);fullscreen.addEventListener?.('change',sync);
 addEventListener('orientationchange',()=>{release();resize()});
 matchMedia('(orientation: portrait)').addEventListener?.('change',changed);
 window.visualViewport?.addEventListener('resize',resize);
 sync()
}

export function driveControls(input,start,active){
 const doc=document,controls=['steer','gas','brake'].map(id=>doc.getElementById(id));
 const held=new Map();
 const cancel=e=>{if(e.cancelable)e.preventDefault()};
 // WebKit also sends gesture events independently of Pointer Events.
 for(const name of ['gesturestart','gesturechange','gestureend']){
  doc.addEventListener(name,cancel,{capture:true,passive:false})
 }
 function touchGuard(e){
  if(e.touches.length>1||e.target.closest('#mobile,#street'))cancel(e)
 }
 for(const name of ['touchstart','touchmove','touchend']){
  doc.addEventListener(name,touchGuard,{capture:true,passive:false})
 }
 doc.addEventListener('contextmenu',e=>{if(e.target.closest('#mobile,#street'))cancel(e)});
 function update(e){
  const el=held.get(e.pointerId);
  if(!el)return;
  const box=el.getBoundingClientRect();
  if(el.id==='steer'){
   // Rotate only the drawing. The hit target and its centre must not move.
   const offset=(e.clientX-box.left)/box.width-.5;
   input.steer=Math.sign(offset)*Math.min(1,Math.max(0,(Math.abs(offset)-.045)/.37));
   el.style.setProperty('--turn',(72*input.steer)+'deg')
  }else if(el.id==='gas'){
   const gentle=e.clientY>box.top+box.height*.55;
   input.gas=gentle?.5:1;
   el.classList.toggle('gentle',gentle)
  }else input.brake=1
 }
 function release(id){
  const el=held.get(id);
  if(!el)return;
  held.delete(id);input[el.id]=0;
  el.classList.remove('pressed','gentle');el.style.removeProperty('--turn');
  if(el.hasPointerCapture?.(id))el.releasePointerCapture(id)
 }
 for(const el of controls){
  el.addEventListener('pointerdown',e=>{
   if(!active()||e.button!==0)return;
   cancel(e);
   if(held.has(e.pointerId)||el.classList.contains('pressed'))return;
   held.set(e.pointerId,el);
   // Window listeners also handle drags in browsers without explicit capture.
   try{el.setPointerCapture(e.pointerId)}catch{}
   el.classList.add('pressed');update(e);start()
  });
  el.addEventListener('lostpointercapture',e=>{if(held.get(e.pointerId)===el)release(e.pointerId)})
 }
 addEventListener('pointermove',update,{passive:true});
 for(const name of ['pointerup','pointercancel']){
  addEventListener(name,e=>release(e.pointerId),{capture:true})
 }
 return ()=>{for(const id of held.keys())release(id)}
}
