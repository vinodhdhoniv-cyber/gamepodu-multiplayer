import * as T from './lib/three.js';
import {physical} from './surfaces.js';
import {RoundedBoxGeometry} from './lib/rounded.js';
export const pi=Math.PI, tau=2*pi, v=(x,y,z)=>new T.Vector3(x,y,z);
let seed=8975;
export function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
export const pick=arr=>arr[Math.floor(rand()*arr.length)];
export function group(parent,x=0,y=0,z=0){const g=new T.Group();if(parent)parent.add(g);g.position.set(x,y,z);return g}
export function paint(size,h,fn,repeat=false){
 const c=document.createElement('canvas');c.width=size;c.height=h;const ctx=c.getContext('2d');fn(ctx,size,h);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex
}
export const mat=physical;
export const stone=mat(),gloss=mat(.27,.2,{surface:'enamel',clearcoat:.68}),metal=mat(.31,.72,{surface:'metal'}),rubber=mat(.82,0,{surface:'tyre'}),glass=mat(.124,.31,{surface:'glass',clearcoat:1,clearcoatRoughness:.053,envMapIntensity:1.45,ior:1.52}),leaf=mat(.58,0,{surface:'leaf',side:T.DoubleSide,sheen:.32,sheenColor:0xabc65b,sheenRoughness:.64});
export function grain(ctx,w,h,amount){
 let data=ctx.getImageData(0,0,w,h);for(let i=0;i<data.data.length;i+=4){let c=(rand()-.5)*amount;for(let j=0;j<3;j++)data.data[i+j]+=c}ctx.putImageData(data,0,0)
}
export const plaster=mat(.94,0,{surface:'plaster'});
const cache=new Map(),box0=new T.BoxGeometry(1,1,1),plane=new T.PlaneGeometry(1,1);
function cached(id,maker){if(!cache.has(id))cache.set(id,maker());return cache.get(id)}
export function mesh(g,geo,x,y,z,c,m=stone){
 const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.userData.color=new T.Color(c);o.castShadow=!m.transparent;o.receiveShadow=true;g.add(o);return o
}
export function box(g,x,y,z,a,b,d,c,m=stone,r=0,seg=1){
 const geom=r?cached([a,b,d,r,seg].join(),()=>new RoundedBoxGeometry(a,b,d,seg,r)):box0;
 const o=mesh(g,geom,x,y,z,c,m);if(!r)o.scale.set(a,b,d);return o
}
export function ball(g,x,y,z,w,h,d,c,m=stone,n=8){
 let o=mesh(g,cached('s'+n,()=>new T.SphereGeometry(1,n,Math.max(4,n*.65|0))),x,y,z,c,m);o.scale.set(w,h,d);return o
}
export function cyl(g,x,y,z,r,h,c,m=stone,n=12,t=1){
 const o=mesh(g,cached('c'+n+','+t,()=>new T.CylinderGeometry(t,1,1,n)),x,y,z,c,m);
 o.scale.set(r,h,r);return o
}
export function rod(g,a,b,r,c,m=stone,n=7,t=1){
 const A=v(...a),B=v(...b),M=A.clone().lerp(B,.5);
 let o=cyl(g,M.x,M.y,M.z,r,A.distanceTo(B),c,m,n,t);
 o.quaternion.setFromUnitVectors(v(0,1,0),B.sub(A).normalize());return o
}
export function ring(g,x,y,z,r,t,c,m=stone,n=16,k=6){const geo=cached('t'+[r,t,n,k].join(),()=>new T.TorusGeometry(r,t,k,n));return mesh(g,geo,x,y,z,c,m)}
export function rect(g,x,y,z,w,h,c,m,flat=false){
 const o=mesh(g,plane,x,y,z,c,m);o.scale.set(w,h,1);if(flat)o.rotation.x=-pi/2;o.castShadow=false;return o
}
export function geo(pos,idx,uv,colors){
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(idx);if(uv)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(colors)geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();return geometry
}
// Bake the small hand-modelled pieces into a few indexed meshes per city block.
export function bake(g){
 g.updateWorldMatrix(true,true);let inv=g.matrixWorld.clone().invert(),sets=new Map(),p=v(),n=v(),matrix=new T.Matrix4(),nm=new T.Matrix3();
 g.traverse(o=>{
  if(!o.isMesh)return;let mat=o.material,k=mat.id+'-'+o.castShadow;if(!sets.has(k))sets.set(k,{mat,cast:o.castShadow,ps:[],ns:[],cs:[],uv:[],ix:[]});
  const {ps,ns,cs,uv,ix}=sets.get(k),geom=o.geometry,A=geom.attributes,C=o.userData.color||new T.Color(),base=ps.length/3;
  matrix.multiplyMatrices(inv,o.matrixWorld);nm.getNormalMatrix(matrix);
  for(let i=0;i<A.position.count;i++){
   p.fromBufferAttribute(A.position,i).applyMatrix4(matrix);n.fromBufferAttribute(A.normal,i).applyNormalMatrix(nm);
   ps.push(p.x,p.y,p.z);ns.push(n.x,n.y,n.z);uv.push(A.uv?.getX(i)||0,A.uv?.getY(i)||0);
   const a=A.color,occ=o.userData.occ?o.userData.occ(i):1;
   cs.push(C.r*(a?a.getX(i):1)*occ,C.g*(a?a.getY(i):1)*occ,C.b*(a?a.getZ(i):1)*occ)
  }
  if(geom.index)for(let i of geom.index.array)ix.push(i+base);else for(let i=0;i<A.position.count;i++)ix.push(i+base)
 });
 g.clear();
 for(let {mat,cast,ps,ns,cs,uv,ix} of sets.values()){
  const t=new T.BufferGeometry();for(let [a,d] of [['position',ps],['normal',ns],['color',cs],['uv',uv]])t.setAttribute(a,new T.Float32BufferAttribute(d,a==='uv'?2:3));
  t.setIndex(ix);t.computeBoundingSphere();const o=new T.Mesh(t,mat);o.castShadow=cast;o.receiveShadow=true;g.add(o)
 }
 return g
}
const labels=new Map();
export function sign(g,x,y,z,w,h,name,bg,ink,font='bold'){
 const key=[name,bg,ink,w,h,font].join();
 if(!labels.has(key))labels.set(key,mat(.71,0,{surface:'enamel',map:paint(640,Math.round(640*h/w),(c,W,H)=>{
 c.fillStyle=bg;c.fillRect(0,0,W,H);c.strokeStyle=c.fillStyle=ink;c.lineWidth=4;c.strokeRect(8,8,W-16,H-16);
 c.textAlign='center';c.textBaseline='middle';c.font=font+' '+H*.62+'px sans-serif';c.fillText(name,W/2,H*.545,W*.9);grain(c,W,H,17)
 })}));
 return rect(g,x,y,z,w,h,0xffffff,labels.get(key))
}
export const shadowMat=mat(1,0,{surface:'decal',transparent:true,depthWrite:false,map:paint(128,128,c=>{
 let a=c.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'rgba(13,9,7,.89)');a.addColorStop(.47,'rgba(23,13,11,.59)');a.addColorStop(.78,'rgba(34,19,16,.17)');a.addColorStop(1,'rgba(34,20,15,0)');c.fillStyle=a;c.fillRect(0,0,128,128)
})});
export function shade(g,x,y,z,w,d){return rect(g,x,y,z,w,d,0xffffff,shadowMat,true)}
