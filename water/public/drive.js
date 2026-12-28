import * as C from './lib/cannon-es.js';
import {mission,placeLoad} from './levels.js';
export const step=1/90, finish=156, deadline=65, half=4.35, floor=.25;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const road=x=>{let z=0; for(let [a,b,d] of [[14,38,6],[45,68,-8],[76,95,5],[99,122,-8],[126,147,5]])z+=.5*d*(1-Math.cos(Math.PI*clamp((x-a)/(b-a),0,1)));return z};
export const slope=x=>(road(x+.1)-road(x-.1))*5;
export const bumps=[5.6,41,73,97,124,150];
export const pits=[[12,-1,.94],[22,2,.85],[33,-2,.92],[46,.45,.96],[55,-1.65,1.04],[66,1,.8],[82,-.55,.91],[88,1.95,1],[102,-.87,.87],[111,1.24,1.12],[120,-2.2,.93],[134,.83,.97],[142,-1.3,.93]].map(([x,z,r])=>[x,road(x)+z,r]);
export const autos=[[-4.63,-1,3.4],[17,1],[37,-1],[56,1,2.76],[70,-1],[85,-1],[105,1],[129,-1],[145,1]];
export function surface(x,z){
 for(let b of bumps){let t=Math.abs(x-b);if(t<.6 && Math.abs(z-road(b))<half-.15)return .078*(1+Math.cos(t*Math.PI/.6))}
 for(let p of pits){let u=(x-p[0])/p[2];if(Math.abs(u)>1)continue;let d=u*u+((z-p[1])/(p[2]*.79))**2;if(d<1)return -.235*(1-d)**1.45}
 return 0
}
const V=(...v)=>new C.Vec3(...v);
function addBox(b,x,y,z,w,h,d){b.addShape(new C.Box(V(w*.5,h*.5,d*.5)),V(x,y,z))}
let groundShape;
function ground(){
 if(!groundShape){
 let heights=[];for(let i=0;i<=1000;i++){let line=[];for(let j=0;j<=160;j++)line.push(surface(i*.2-20,16-j*.2));heights.push(line)}
 groundShape=new C.Heightfield(heights,{elementSize:.2});
 }
 let g=new C.Body({mass:0,shape:groundShape,position:V(-20,0,16)});g.quaternion.setFromEuler(-Math.PI/2,0,0);return g
}
export class Drive {
 constructor(job=mission()){
  this.job=job;
  const world=this.world=new C.World({gravity:V(0,-9.81,0),allowSleep:true});
  world.broadphase=new C.SAPBroadphase(world);world.broadphase.axisIndex=0;
  world.solver.iterations=22;world.solver.tolerance=.0001;
  const deck=new C.Material('deck'),clay=new C.Material('pot'),street=new C.Material('street');
  function contact(a,b,friction,restitution,stiffness=3e6){world.addContactMaterial(new C.ContactMaterial(a,b,{friction,restitution,contactEquationStiffness:stiffness,contactEquationRelaxation:3,frictionEquationStiffness:2e6,frictionEquationRelaxation:3}))}
  contact(deck,clay,.22,.015);contact(clay,clay,.32,.015);contact(clay,street,.19,.28);contact(deck,street,.02,.08);
  const g=ground();g.material=street;g.collisionFilterGroup=2;world.addBody(g);
  const barrier=(x,z,w,d,h,a)=>{let b=new C.Body({mass:0,material:street,position:V(x,h/2,z),shape:new C.Box(V(w/2,h/2,d/2))});b.quaternion.setFromEuler(0,a,0);world.addBody(b)};
  for(let s of [-1,1])for(let i=-9;i<=168;i+=2){let dz=road(i+1)-road(i-1);barrier(i,road(i)+s*(half+.33),Math.hypot(2,dz)+.12,.62,.64,-Math.atan(dz/2))}
  barrier(-7.6,0,.4,9,1.2,0);barrier(163,0,.4,9,1.2,0);
  for(let [x,s,d=3.37] of autos.concat(job.extra))barrier(x,road(x)+s*d,2.65,1.38,1.65,x<0?-1.412:-Math.atan(slope(x)));
  const car=this.car=new C.Body({mass:920,collisionFilterMask:5,collisionFilterGroup:4,material:deck,angularDamping:.32,linearDamping:.025,position:V(0,.693,0),allowSleep:false});
  const safety=new C.Body({shape:new C.Box(V(105,.1,20)),position:V(75,-.42,0),collisionFilterMask:4});world.addBody(safety);
  addBox(car,0,-.115,0,4.36,.33,1.65);
  addBox(car,-.75,floor-.065,0,3.2,.13,2.04);
  addBox(car,1.575,.715,0,1.45,1.86,1.9);
  const vehicle=this.vehicle=new C.RaycastVehicle({chassisBody:car,indexRightAxis:2,indexUpAxis:1,indexForwardAxis:0});
  for(let x of [1.48,-1.48])for(let z of [-.815,.815]){
   vehicle.addWheel({radius:.37,directionLocal:V(0,-1,0),axleLocal:V(0,0,1),chassisConnectionPointLocal:V(x,.02,z),suspensionStiffness:32,suspensionRestLength:.44,maxSuspensionTravel:.29,maxSuspensionForce:13200,dampingCompression:2.7,dampingRelaxation:3.4,frictionSlip:2.45,rollInfluence:.86,isFrontWheel:x>0})
  }
  vehicle.addToWorld(world);
  this.pots=[];this.live=job.count;this.spills=[];this.shock=0;
  const add=(i,j,upper)=>{
   const compact=job.scale<1;
   const position=compact?V(-2.06+i*.52,.696+floor+.21546+upper*.5427,(j-1.5)*.509):V(-1.99+i*.62,.696+floor+.266+upper*.67,j*.63);
   const b=new C.Body({mass:compact?(upper?6:9):10,material:clay,position,linearDamping:.06,angularDamping:.41,sleepSpeedLimit:.06,sleepTimeLimit:1.5,allowSleep:false});
   const k=job.scale;
   addBox(b,0,-.219*k,0,.342*k,.082*k,.342*k);
   b.addShape(new C.Sphere(.284*k),V(0,.043*k,0));
   addBox(b,0,.357*k,0,.244*k,.092*k,.244*k);
   world.addBody(b);
   const p={body:b,lost:false,i,j,upper};
   b.addEventListener('collide',ev=>{if(!p.lost && ev.body.material===street && b.position.y<.81){this.drop(p)}});
   this.pots.push(p)
  };
  placeLoad(job.count,add);
  this.steer=0;this.speed=0;this.throttle=0;this.rev=0;this.time=0;
  for(let k=0;k<55;k++)this.tick(0,0,true);
 }
 drop(p){if(p.lost)return;p.lost=true;this.live--;p.body.allowSleep=true;this.spills.push(p.body.position.clone())}
 tick(gas,turn,initial=false){
  const b=this.car,v=this.vehicle,dir=b.vectorToWorldFrame(V(1,0,0)),speed=this.speed=b.velocity.dot(dir),u=Math.abs(speed),x=b.position.x;
  if(!initial)this.time+=step;
  // A light caster return follows the local direction of the street after steering is released.
  const heading=Math.atan2(dir.z,dir.x),diff=Math.atan(slope(x+1.6))-heading;
  const assist=clamp(diff*(speed<0?-.55:.55),-.29,.29);
  const steerMax=.54/(1+.008*u*u);
  const goal=-clamp(turn*steerMax+assist*(1-Math.abs(turn)*.8),-.56,.56);
  this.steer+=(goal-this.steer)*(1-Math.exp(-step*(turn?7:10)));
  if(gas<0 && speed<.28)this.rev+=step;else this.rev=0;
  this.throttle+=clamp(Math.max(0,gas)-this.throttle,-step*7,step*2.1);
  let braking=(gas<0&&this.rev<.45)||(gas>0&&speed<-.2);
  let accel=gas>0?this.throttle*Math.min(2.62+clamp((speed-4.4)*.59,0,1.28),(13-speed)*1.3):this.rev>=.45?-Math.min(2.15,(3.8+speed)*1.7):0;
  let brake=braking?24:gas===0?4.3:0;
  for(let i=0;i<4;i++){v.setBrake(brake,i);v.applyEngineForce(braking?0:280*accel,i);if(i<2)v.setSteeringValue(this.steer,i)}
  const oldY=b.velocity.y;
  this.world.step(step);
  this.shock=Math.max(this.shock*.9,Math.abs(b.velocity.y-oldY),Math.abs(speed-b.velocity.dot(dir))*.48);
  for(let p of this.pots)if(!p.lost && p.body.position.y<.42)this.drop(p)
 }
 onboard(){return this.pots.filter(p=>{let q=this.car.pointToLocalFrame(p.body.position);return !p.lost&&q.y>.23&&q.y<2&&Math.abs(q.z)<1.11&&q.x> -2.44&&q.x<.9}).length}
}
