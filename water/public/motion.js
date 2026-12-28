// Interpolate the last two 90 Hz Cannon states without feeding the result back
// into the simulation. Wheel struts and shadows follow the same presentation time.
import * as T from './lib/three.js';
import {surface} from './drive.js';
const rotation=new T.Quaternion(),inverse=rotation.clone();
const local=new T.Vector3(),foot=local.clone(),up=new T.Vector3(0,1,0),axis=new T.Vector3(0,0,1);
const blend=T.MathUtils.lerp;
function pose(mesh,b,t){
 mesh.position.lerpVectors(b.previousPosition,b.position,t);
 mesh.quaternion.copy(b.previousQuaternion).slerp(rotation.copy(b.quaternion),t)
}
export class Motion {
 constructor(rig,meshes,contacts){
  this.rig=rig;this.meshes=meshes;this.contacts=contacts;
  this.struts=rig.wheels.map(()=>({}));
  this.rims=meshes.map(()=>new T.Vector3())
 }
 beforeStep(vehicle){
  vehicle.wheelInfos.forEach((wheel,k)=>{
   const prev=this.struts[k];
   prev.angle=wheel.steering;prev.spin=wheel.rotation;prev.length=wheel.suspensionLength
  })
 }
 sync(drive,t){
  const {car,vehicle,pots,job}=drive,scale=job.scale;
  const {body,shadow,wheels}=this.rig;
  pose(body,car,t);
  const pos=body.position,q=body.quaternion;
  inverse.copy(q).invert();
  shadow.position.set(pos.x,0,pos.z);
  shadow.rotation.y=Math.atan2(2*(q.w*q.y-q.x*q.z),1-2*(q.y*q.y+q.z*q.z));
  wheels.forEach((mesh,i)=>{
   const w=vehicle.wheelInfos[i],prev=this.struts[i];
   mesh.position.copy(w.chassisConnectionPointLocal);
   mesh.position.y-=blend(prev.length,w.suspensionLength,t);
   mesh.position.applyQuaternion(q).add(pos);
   mesh.quaternion.copy(q)
    .multiply(rotation.setFromAxisAngle(up,blend(prev.angle,w.steering,t)))
    .multiply(rotation.setFromAxisAngle(axis,blend(prev.spin,w.rotation,t)))
  });
  this.meshes.forEach((m,i)=>{
   this.contacts[i].visible=false;
   if(i>=pots.length){m.visible=false;return}
   pose(m,pots[i].body,t);
   m.scale.setScalar(scale);
   m.visible=Math.abs(m.position.x-pos.x)<16;
   this.rims[i].set(0,.406*scale,0).applyQuaternion(m.quaternion).add(m.position)
  });
  pots.forEach((p,i)=>{
   const m=this.meshes[i],s=this.contacts[i];
   if(!m.visible)return;
   local.subVectors(m.position,pos).applyQuaternion(inverse);
   s.scale.setScalar(scale);
   if(p.lost){
    if(m.position.y<.61*scale){
     s.position.set(m.position.x,surface(m.position.x,m.position.z)+.017,m.position.z);s.quaternion.identity();s.visible=true
    }
   }else if(local.y<.25+.37*scale){
    if(local.x< -2.34||local.x>.85||Math.abs(local.z)>1.02)return;
    local.y=.258;s.position.copy(local).applyQuaternion(q).add(pos);s.quaternion.copy(q);s.visible=true
   }else{
    foot.set(0,-.26*scale,0).applyQuaternion(m.quaternion).add(m.position);
    let index=-1,dist=.061*scale*scale;
    for(let k=0;k<pots.length;k++){
     if(k===i||pots[k].lost)continue;
     const d=this.rims[k].distanceToSquared(foot);
     if(d<dist){index=k;dist=d}
    }
    if(index!==-1){
     s.position.copy(this.rims[index]);s.quaternion.copy(this.meshes[index].quaternion);
     s.scale.setScalar(.51*(scale-Math.sqrt(dist)*3.54));s.visible=true
    }
   }
  })
 }
}
