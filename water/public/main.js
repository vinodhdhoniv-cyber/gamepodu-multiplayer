import {Engine} from './audio.js';
import {Motion} from './motion.js';
import {maxLoad,restore,advance,checkpoint} from './levels.js';
import {v,group,mesh,ball,geo,bake,mat,rand,tau,shade,gloss} from './model.js';
import {Drive,step,finish,deadline,clamp,surface} from './drive.js';
import {truck,pots} from './vehicles.js';
import {City} from './neighborhood.js';
import {View} from './camera.js';
import {driveControls,fitScreen} from './mobile.js';
const $=id=>document.getElementById(id);
let touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
if(touch)document.body.classList.add('touch');
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!touch){touch=true;view.fixedFraming=true;document.body.classList.add('touch')}},{passive:true});
const view=new View($('street'),touch),scene=view.scene,city=new City(scene);
const rig=truck(scene),load=pots(scene,maxLoad);
const pool=group(),splash=group(),pc=[],ix=[],colors=[1,1,1];pc.push(0,0,0);
for(let i=0;i<36;i++){
 const a=tau*i/36,r=.78+rand()*.22;
 pc.push(r*Math.cos(a),0,r*Math.sin(a)*.63);ix.push(0,(i+1)%36+1,i+1);colors.push(.49,.58,.61)
}
const waterUV=[];for(let i=0;i<pc.length;i+=3)waterUV.push(.5+pc[i]*.47,.5+pc[i+2]*.48);
mesh(pool,geo(pc,ix,waterUV,colors),0,0,0,0x37566c,mat(.12,.29,{surface:'glass',clearcoat:1,clearcoatRoughness:.045,envMapIntensity:1.8})).castShadow=false;
bake(pool);ball(splash,0,0,0,1,1,1,0x9ae9ff,gloss,6);bake(splash);
const effects=group(scene),drops=[],puddles=[];
const dot=group();shade(dot,0,0,0,.85,.85);bake(dot);
const contact=load.map(()=>{let g=dot.clone();scene.add(g);return g});
function spill(p){
 const spot=pool.clone();effects.add(spot);spot.position.set(p.x,Math.max(.018,surface(p.x,p.z)+.016),p.z);spot.rotation.y=rand()*tau;spot.scale.setScalar(.08);puddles.push(spot);
 for(let i=0;i<26;i++){
  let a=tau*i/26,s=rand()*2.65+.53,m=splash.clone();
  m.position.copy(p);m.scale.setScalar(.016+rand()*.036);m.scale.y*=1.77;effects.add(m);
  drops.push({m,vel:v(s*Math.cos(a),1.2+rand()*3.23,s*Math.sin(a))})
 }
 sound.hit(.43,1700);$('hud').classList.add('lost');clearTimeout(flash);flash=setTimeout(()=>$('hud').classList.remove('lost'),550)
}
function animate(dt){
 for(let a of puddles)a.scale.setScalar(Math.min(1,a.scale.x+dt*2.12));
 for(let i=drops.length-1;i>=0;i--){
  let {m,vel}=drops[i];m.position.addScaledVector(vel,dt);vel.y-=9.81*dt;
  if(m.position.y<0){effects.remove(m);drops.splice(i,1)}
 }
}
const sound=new Engine(),motion=new Motion(rig,load,contact);
let job=restore(),next=null;
let drive,keys=new Set(),input={steer:0,gas:false,brake:false},state='ready',acc=0,last=0,flash,hit=0,ending=0;
const releaseControls=driveControls(input,start,()=>state==='ready'||state==='running');
// Ignore millimetres of suspension settling at the depot. Reserve zero for reaching the line.
function metresLeft(x){return x>=finish?0:Math.max(1,Math.round(finish-x))}
function render(dt=0,snap=false){
 const {car}=drive;
 motion.sync(drive,(snap||state!=='running')?1:clamp(acc/step,0,1));
 city.update(rig.body.position.x);
 const count=String(state==='over'?drive.onboard():drive.live);
 if($('count').textContent!==count)$('count').textContent=count;
 const remain=Math.max(0,Math.ceil(deadline-drive.time)),left=metresLeft(car.position.x);
 const clock=String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');
 if($('clock').textContent!==clock)$('clock').textContent=clock;
 if($('distance').textContent!==left+' m')$('distance').textContent=left+' m';
 $('fill').style.transform='scaleX('+clamp(1-car.position.x/finish,0,1)+')';
 $('sun').style.right=(1.6+clamp(drive.time/deadline,0,1)*96.8)+'%';
 $('hud').classList.toggle('low',drive.time>=deadline-10);
 view.draw(drive,dt,state!=='running',snap,rig.body)
}
// After a new or resized WebGL canvas is composited, WebKit can discard
// the first stationary frame. Present it once more without ticking physics.
let presentation=0;
function redraw(){
 const id=++presentation;
 render(0,true);
 if(view.soft||state==='running'){$('loading').hidden=true;return}
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(id!==presentation)return;
  if(state!=='running')render(0,true);
  $('loading').hidden=true
 }))
}
function reset(){
 sound.stop(true);clear();clearTimeout(flash);next=null;
 drive=new Drive(job);motion.beforeStep(drive.vehicle);city.setTraffic(job.extra);
 $('capacity').textContent='/ '+job.count;
 $('level').textContent='Level '+job.level;
 $('target').textContent='Goal '+job.goal;
 $('trip').hidden=job.runs===1;
 $('trip').textContent='Trip '+job.run+' of '+job.runs;
 state='ready';ending=0;effects.clear();puddles.length=drops.length=0;hit=0;acc=0;last=0;
 $('curtain').hidden=true;$('hud').className='';redraw()
}
function clear(){
 keys.clear();releaseControls();document.body.classList.remove('driving');sound.set(0,0)
}
function dialog(type){
 const paused=type==='pause',won=type==='win';
 state=paused?'paused':'over';sound.stop();clear();
 const n=drive.onboard(),{level,run,runs,count,goal,total}=job;
 const more=run<runs,loadName=runs===1?'':' · Trip '+run+' of '+runs;
 if(won){next=advance(job);checkpoint(next)}
 $('curtain').hidden=false;$('restart').hidden=!paused;
 $('home').hidden=false;$('dialog').scrollTop=0;
 $('eyebrow').textContent='Chennai · Level '+level+loadName;
 $('headline').textContent=({pause:'Day Zero',win:more?'Water delivered':'Level complete',late:'Time ran out',lost:'Too little water',roll:'Truck overturned'})[type];
 let message;
 if(paused){
  message='Deliver at least '+goal+' of '+count+' kodams to Kaveri Apartments. '+Math.max(0,Math.ceil(deadline-drive.time))+' seconds left. ';
  if(runs>1)message+='This level has '+total+' kodams across '+runs+' trips. ';
  message+=touch?'Drag the wheel to steer. Press low on the tall pedal to slow down. Hold the short pedal to brake and reverse.':'Drive with WASD or the arrows. Hold Shift for a gentle drive. Hold brake to reverse. Press R to restart.'
 }else if(won){
  message=n+' of '+count+' kodams delivered in '+drive.time.toFixed(1)+' seconds. ';
  if(more)message+='Next trip, bring at least '+next.goal+' of '+next.count+' kodams.';
  else message+='Level '+next.level+' adds two more kodams. '+(next.runs===1?'Deliver at least '+next.goal+' of '+next.count+' past the parked autos.':next.total+' kodams across '+next.runs+' trips. Deliver at least '+next.goal+' on the first trip.')
 }else if(type==='late')message='Day Zero arrived with '+metresLeft(drive.car.position.x)+' m left to the apartments.';
 else if(type==='roll')message='Take corners more slowly to keep the truck upright.';
 else message=n+' of '+count+' kodams remain. You need at least '+goal+'. Ease off before the next speed breaker.';
 $('detail').textContent=message;
 $('mute').hidden=!paused;
 $('play').textContent=paused?'Resume':won?(more?'Next trip':'Next level'):'Try again';
 $('play').focus({preventScroll:true})
}
function resume(){
 if(state==='over'){if(next)job=next;reset();return}
 if(state==='paused'){state=drive.time>0?'running':'ready';last=0;acc=0;$('curtain').hidden=true;if(state==='running')start()}
}
function start(){if(state==='over'||state==='paused')return;document.body.classList.add('driving');sound.start();if(state==='ready'){last=0;state='running'}}
function pause(){if(state==='running'||state==='ready')dialog('pause');else if(state==='paused')resume()}
$('mute').onclick=()=>{const muted=sound.toggle();$('mute').textContent=muted?'Sound off':'Sound on';$('mute').setAttribute('aria-pressed',String(!muted))};
$('hud').onclick=pause;$('play').onclick=resume;$('restart').onclick=reset;
addEventListener('keydown',e=>{
 const k=e.code;
 if(k==='Escape'||k==='KeyP'){if(!e.repeat)pause();return}
 if(k==='KeyR'){if(!e.repeat)reset();return}
 if(k==='Enter'&&e.repeat&&state!=='running'){e.preventDefault();return}
 if(!/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space)$/.test(k)||!$('curtain').hidden)return;
 e.preventDefault();if(e.repeat)return;keys.add(k);if(!k.startsWith('Shift'))start()
});
addEventListener('keyup',e=>keys.delete(e.code));
function suspend(){if(state==='running')pause();else clear()}
addEventListener('blur',suspend);
addEventListener('pagehide',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
let resizeFrame=0;
function resize(){
 if(resizeFrame)return;
 resizeFrame=requestAnimationFrame(()=>{
  resizeFrame=0;
  if(view.resize())redraw()
 })
}
addEventListener('resize',resize);
if(window.ResizeObserver)new ResizeObserver(resize).observe($('street'));
fitScreen(message=>{
 if(state!=='running'&&state!=='ready')return;
 dialog('pause');
 $('headline').textContent='Full screen';$('detail').textContent=message;
 $('play').textContent='Back to game';$('restart').hidden=$('mute').hidden=$('home').hidden=true
},resize,releaseControls);
const key=(a,b)=>keys.has(a)||keys.has(b);
function frame(now){
 requestAnimationFrame(frame);
 if(state!=='running')return;
 let dt=last?Math.min(view.soft?.21:.12,(now-last)*.001):step;
 last=now;acc+=dt;
 let turn=input.steer||Number(key('KeyD','ArrowRight'))-Number(key('KeyA','ArrowLeft'));
 const creep=key('ShiftLeft','ShiftRight')||input.gas===.5;
 let gas=(input.brake||key('KeyS','ArrowDown')||keys.has('Space'))?-1:(input.gas||key('KeyW','ArrowUp'))?1:0;
 while(acc>=step){
  if(acc<step*2)motion.beforeStep(drive.vehicle);
  drive.tick(creep&&gas>0&&drive.speed>3.06?0:gas,turn);acc-=step;
  while(drive.spills.length)spill(drive.spills.shift());
  if(drive.shock>.093&&drive.time-hit>.33){sound.hit(Math.min(.47,drive.shock*1.8),215);hit=drive.time}
  if(drive.live<job.goal)ending+=step;
  const b=drive.car;
  let result=drive.time>=deadline?'late':b.position.x>=finish?(drive.onboard()>=job.goal?'win':'lost'):ending>1.28?'lost':b.quaternion.x**2+b.quaternion.z**2>.64||b.position.y<-.5?'roll':'';
  if(result){dialog(result);break}
 }
 if(state==='running')sound.set(Math.abs(drive.speed),Math.max(0,gas));animate(dt);render(dt)
}
reset();requestAnimationFrame(frame);
