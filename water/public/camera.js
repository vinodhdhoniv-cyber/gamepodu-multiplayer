import * as T from './lib/three.js';
import {v,pi} from './model.js';
import {slope,clamp} from './drive.js';
import {configureFiltering} from './surfaces.js';
import {Software} from './software.js';
import {studio,optics} from './optics.js';
const L=v(.98,.808,.64).normalize();
export class View {
 constructor(canvas,fixedFraming=false){
  this.canvas=canvas;this.fixedFraming=fixedFraming;
  this.scene=new T.Scene();this.cam=new T.PerspectiveCamera(26,1,.2,90);
  this.pos=v();this.angle=0;this.zoom=0;this.center=v();this.jolt=0;
  const opt={powerPreference:'high-performance',alpha:false,antialias:false};
  let ctx=canvas.getContext('webgl2',opt)||canvas.getContext('webgl',opt);
  if(ctx){
   try {this.init(canvas,ctx);return}catch(e){console.warn('GPU setup',e);let c=canvas.cloneNode();canvas.replaceWith(c);canvas=c}
  }
  this.canvas=canvas;this.soft=new Software(canvas,L);this.resize()
 }
 init(canvas,context){
  const scene=this.scene,r=this.gpu=new T.WebGLRenderer({canvas,context,antialias:true});
  configureFiltering(r);
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.085;r.outputColorSpace=T.SRGBColorSpace;
  const {env,sun}=studio(scene,r,L);this.env=env;this.sun=sun;
  const {fx,grade,target}=optics(r,scene,this.cam);this.fx=fx;this.post=grade;this.rt=target;
  this.resize()
 }
 resize(){
  const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight;
  const pr=Math.min(devicePixelRatio,1.5);
  if(!w||!h||(this.w===w&&this.h===h&&this.pr===pr))return false;
  this.w=w;this.h=h;this.pr=pr;
  if(this.soft)return true;
  if(this.gpu.getPixelRatio()!==pr)this.gpu.setPixelRatio(pr);
  this.gpu.setSize(w,h,false);
  const size=this.gpu.getDrawingBufferSize(new T.Vector2());
  this.fx.setSize(size.x,size.y);
  this.post.uniforms.px.value.set(1/size.x,1/size.y);
  this.post.uniforms.lens.value=Math.min(2.3,Math.max(.85,size.y*.00185))
  return true
 }
 draw(a,dt,still,snap=false,pose=a.car){
  let p=pose.position,dir=v(1,0,0).applyQuaternion(pose.quaternion),cam=this.cam;
  let k=snap?1:1-Math.exp(-dt*6.7),speed=Math.abs(a.speed);
  let heading=clamp(Math.atan2(dir.z,dir.x),-.73,.73);
  let portrait=this.w/this.h<1.05;
  let targetAngle=(portrait?.548:.654)+heading*.46+Math.atan(slope(p.x+2))*.46-Math.min(.225,speed*.024);
  this.angle+=(targetAngle-this.angle)*(snap?1:1-Math.exp(-dt*3.7));
  // Keep the lens distance fixed on touchscreens, including after braking.
  if(this.fixedFraming)this.zoom=.5;
  else this.zoom+=(Math.min(speed/10,1)-this.zoom)*k;
  let aim=v(p.x+(portrait?.56:.225)+Math.min(speed*.34,3.66),1.747+(p.y-.7)*.48,p.z+Math.sin(heading)*Math.min(3,speed*.22)-.32);
  this.center.lerp(aim,k);
  const az=this.angle,el=(portrait?.754:.529)+.077*this.zoom;
  cam.aspect=this.w/this.h;
  let dist=22.8+3.8*this.zoom;
  cam.fov=Math.atan(Math.tan(13*pi/180)*Math.max(1,1.26/cam.aspect))*360/pi;
  cam.updateProjectionMatrix();
  cam.position.set(-Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(dist).add(this.center);
  // A damped bump response keeps the image steady between impacts.
  const impulse=Math.min(.068,Math.max(0,a.shock-.12)*.26);
  this.jolt=snap?0:this.jolt+(impulse-this.jolt)*(1-Math.exp(-dt*15));
  if(!still)cam.position.y+=this.jolt;
  cam.lookAt(this.center);
  if(this.soft){this.soft.render(this.scene,cam,this.center,still);return}
  const sun=this.sun;
  // Snap parallel to the shadow camera's image plane to avoid crawling shadows.
  const right=v(L.z,0,-L.x).normalize(),up=v().crossVectors(L,right);
  const target=sun.target.position.set(this.center.x,0,p.z);
  const texel=26/sun.shadow.mapSize.x;
  for(const axis of [right,up]){
   const along=target.dot(axis);
   target.addScaledVector(axis,Math.round(along/texel)*texel-along)
  }
  sun.position.copy(L).multiplyScalar(30).add(sun.target.position);sun.target.updateMatrixWorld();
  this.fx.render(dt)
 }
}
