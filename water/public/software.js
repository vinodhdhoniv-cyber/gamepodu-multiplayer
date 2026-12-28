// Fallback for browsers with GPU acceleration disabled. Uses the same Three.js meshes,
// material maps, perspective camera, light direction and vehicle transforms.
import * as T from './lib/three.js';
const stride=12;const S=1024;const pixels=new WeakMap(),scratch=new WeakMap();
const lut=new Uint8Array(8192),linear=new Float32Array(256);
for(let i=0;i<256;i++)linear[i]=2048*(i/255)**2;
for(let i=0;i<8192;i++){let a=i/2048;lut[i]=Math.min(255,Math.round(265*Math.pow(a/(1+.58*a),.47)))}
// Pre-filter the dense surface maps once for the fixed miniature camera.
function texture(map,kind){
 if(!pixels.has(map)){
  let c=map.image;
  const cap=kind==='road'?640:kind==='plaster'?224:kind==='stone'?96:kind==='leaf'?96:kind==='enamel'?640:192;
  while(c.width>cap){
   const smaller=document.createElement('canvas');
   smaller.width=Math.max(cap,Math.floor(c.width*.5));
   smaller.height=Math.round(c.height*smaller.width/c.width);
   const ctx=smaller.getContext('2d');ctx.imageSmoothingQuality='high';
   ctx.drawImage(c,0,0,smaller.width,smaller.height);
   c=smaller
  }
  pixels.set(map,c.getContext('2d').getImageData(0,0,c.width,c.height))
 }
 return pixels.get(map)
}
function draw(o,camera,cp,sm,pass,out,rgb,depth,W,H,ox,oz,L){
 const geo=o.geometry,m=o.material,A=geo.attributes,ps=A.position.array,ns=A.normal.array,col=A.color.array,uv=A.uv.array,ix=geo.index.array;
 const mw=o.matrixWorld.elements,me=cp.elements,ww=pass?S:W,hh=pass?S:H;
 const nx=L.x/L.y,nz=L.z/L.y,scale=S/30;
 let data=scratch.get(o);if(!data){data=new Float32Array(A.position.count*stride);scratch.set(o,data)}
 const map=m.map,image=map&&texture(map,m.name),tex=image?.data,tw=image?.width||1,th=image?.height||1;
 const shiny=1-m.roughness;
 const half=camera.getWorldDirection(new T.Vector3()).negate().add(L).normalize();
 const bx=half.x,by=half.y,bz=half.z;
 if(pass||!o.castShadow||o.parent.userData.static){
 const reuse=o.parent.userData.static&&o.userData.lit;for(let i=0,j=0,k=0;i<ps.length;i+=3,j+=stride,k+=2){
  let x=ps[i],y=ps[i+1],z=ps[i+2];
  const X=mw[0]*x+mw[4]*y+mw[8]*z+mw[12],Y=mw[1]*x+mw[5]*y+mw[9]*z+mw[13],Z=mw[2]*x+mw[6]*y+mw[10]*z+mw[14];
  let w=me[3]*X+me[7]*Y+me[11]*Z+me[15];
  data[j]=(1+(me[0]*X+me[4]*Y+me[8]*Z+me[12])/w)*.5*W;
  data[j+1]=(1-(me[1]*X+me[5]*Y+me[9]*Z+me[13])/w)*.5*H;
  data[j+2]=w>0?1/w:-1;
  data[j+3]=(X-Y*nx-ox)*scale+S/2;data[j+4]=(Z-Y*nz-oz)*scale+S/2;data[j+5]=Y;
  if(reuse)continue; x=ns[i];y=ns[i+1];z=ns[i+2];
  let u=mw[0]*x+mw[4]*y+mw[8]*z,t=mw[1]*x+mw[5]*y+mw[9]*z,v=mw[2]*x+mw[6]*y+mw[10]*z;
  let inv=1/Math.sqrt(u*u+t*t+v*v+.000001);u*=inv;t*=inv;v*=inv;
  let direct=L.x*u+L.y*t+L.z*v;
  if(m.side===2&&direct<0)direct=-direct*.68;
  const power=Math.max(0,direct),spec=shiny>.3?Math.pow(Math.max(0,u*bx+t*by+v*bz),18+shiny*62)*shiny*(1.16+(m.clearcoat||0)*1.18):0;
  const hemi=.287+.159*t,ref=shiny*shiny*.036*(1+t);
  data[j+6]=col[i]*(hemi*.92+power*1.82)+spec+ref;
  data[j+7]=col[i+1]*(hemi+power*1.255)+spec*.91+ref*1.16;
  data[j+8]=col[i+2]*(hemi*1.31+power*.752)+spec*.78+ref*1.36;
  data[j+9]=uv[k]*tw;data[j+10]=(1-uv[k+1])*th;data[j+11]=power
 }o.userData.lit=true;
 }
 const offset=pass?3:0,alpha=m.transparent,shadowColor=alpha&&map;
 for(let n=0;n<ix.length;n+=3){
  let a=ix[n]*stride,b=ix[n+1]*stride,c=ix[n+2]*stride;
  const ax=data[a+offset],ay=data[a+offset+1],dx=data[b+offset],dy=data[b+offset+1],ex=data[c+offset],ey=data[c+offset+1];
  const D=(dy-ey)*(ax-ex)+(ex-dx)*(ay-ey);
  if(Math.abs(D)<.012||(!pass&&((D>=0&&m.side!==2)||data[a+2]<0||data[b+2]<0||data[c+2]<0)))continue;
  let x0=Math.max(0,Math.ceil(Math.min(ax,dx,ex))),x1=Math.min(ww-1,Math.max(ax,dx,ex)|0);
  let y0=Math.max(0,Math.ceil(Math.min(ay,dy,ey))),y1=Math.min(hh-1,Math.max(ay,dy,ey)|0);
  if(x0>x1||y0>y1)continue;
  let dr=(dy-ey)/D,ds=(ey-ay)/D,dt=(ex-dx)/D,du=(ax-ex)/D;
  const za=data[a+offset+2],zb=data[b+offset+2],zc=data[c+offset+2];
  for(let y=y0;y<=y1;y++){
   let first=x0,end=x1;
   if(x1-x0>24&&y1-y0>6){
    let xA,xB;
    if((y>=ay)===(y<dy)){xA=ax+(dx-ax)*(y-ay)/(dy-ay);xB=(y>=dy)===(y<ey)?dx+(ex-dx)*(y-dy)/(ey-dy):ex+(ax-ex)*(y-ey)/(ay-ey)}
    else if((y>=dy)===(y<ey)){xA=dx+(ex-dx)*(y-dy)/(ey-dy);xB=ex+(ax-ex)*(y-ey)/(ay-ey)}
    if(xA!==undefined){first=Math.max(x0,Math.ceil(Math.min(xA,xB)-.001));end=Math.min(x1,Math.max(xA,xB)+.001)}
   }
   let r=(first-ex)*dr+(y-ey)*dt,s=(first-ex)*ds+(y-ey)*du;
   for(let x=first,p=y*ww+first;x<=end;x++,p++,r+=dr,s+=ds){
    const t=1-r-s;if(r<-.00001||s<-.00001||t<-.00001)continue;
    let z=za*r+zb*s+zc*t;
    if(pass){if(z>sm[p])sm[p]=z;continue}
    if(z<depth[p]-.0000002)continue;
    let h=p<<2,red=2048,green=2048,blue=2048;
    if(tex){
     let u=Math.floor(r*data[a+9]+s*data[b+9]+t*data[c+9]),v=Math.floor(r*data[a+10]+s*data[b+10]+t*data[c+10]);
     if(u<0||u>=tw)u-=Math.floor(u/tw)*tw;if(v<0||v>=th)v-=Math.floor(v/th)*th;
     let ci=(v*tw+u)<<2;
     if(shadowColor){
      let f=1-tex[ci+3]*.00324;out[h]*=f;out[h+1]*=f;out[h+2]*=f;continue
     }
     red=linear[tex[ci]];green=linear[tex[ci+1]];blue=linear[tex[ci+2]]
    }
    depth[p]=z;
    const d=r*data[a+11]+s*data[b+11]+t*data[c+11];
    let dark=0;
    if(d>.01){
     let tx=r*data[a+3]+s*data[b+3]+t*data[c+3],ty=r*data[a+4]+s*data[b+4]+t*data[c+4];
     if(tx>0&&tx<S-1&&ty>0&&ty<S-1){
      const i=(ty|0)*S+(tx|0),f=tx-(tx|0),g=ty-(ty|0);
      const h0=r*data[a+5]+s*data[b+5]+t*data[c+5]+.044+.084*(1-d);
      const a0=+(sm[i]>h0),a1=+(sm[i+1]>h0),a2=+(sm[i+S]>h0),a3=+(sm[i+S+1]>h0);
      const row=a0+f*(a1-a0);
      dark=(row+g*(a2+f*(a3-a2)-row))*Math.min(1,d*1.86)
     }
    }
    let R=(data[a+6]*r+data[b+6]*s+data[c+6]*t)*red*(1-.776*dark),G=(data[a+7]*r+data[b+7]*s+data[c+7]*t)*green*(1-.717*dark),B=(data[a+8]*r+data[b+8]*s+data[c+8]*t)*blue*(1-.595*dark);
    let r0=lut[Math.min(8191,R)|0],g0=lut[Math.min(8191,G)|0],b0=lut[Math.min(8191,B)|0];
    if(z<.037037){
     const fog=Math.min(.38,(1/z-27)*.016);
     r0+=(244-r0)*fog;g0+=(196-g0)*fog;b0+=(145-b0)*fog
    }
    rgb[p]=0xff000000|r0|(g0<<8)|(b0<<16)
   }
  }
 }
}
export class Software {
 constructor(canvas,L){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.L=L;
  this.sm=new Float32Array(S*S);
 }
 render(scene,cam,center,still){
  const scale=Math.min(1.5,devicePixelRatio,1590/Math.max(innerWidth,innerHeight),Math.sqrt(1600000/(innerWidth*innerHeight)));
  let w=innerWidth*scale|0,h=innerHeight*scale|0;
  if(!this.img||this.canvas.width!==w||this.canvas.height!==h){
   this.canvas.width=w;this.canvas.height=h;this.img=this.ctx.createImageData(w,h);
   this.dep=new Float32Array(w*h);this.rgb=new Uint32Array(this.img.data.buffer);
  }
  const ctx=this.ctx,sm=this.sm,dep=this.dep,pix=this.img.data;
  this.rgb.fill(0xffb4d6ec);dep.fill(0);
  cam.updateMatrixWorld();scene.updateMatrixWorld();
  let cp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),list=[],decal=[];
  scene.traverseVisible(o=>{if(o.isMesh)(o.material.transparent?decal:list).push(o)});
  const ox=Math.round(center.x/5)*5,oz=Math.round(center.z/4)*4;
  const render=(o,pass)=>draw(o,cam,cp,sm,pass,pix,this.rgb,dep,w,h,ox,oz,this.L);
  let key=ox+','+oz+','+S;
  if(key!==this.prev){
   sm.fill(-10);
   for(let o of list)if(o.castShadow&&o.parent.userData.static)render(o,true);
   this.prev=key;this.baked=sm.slice(0,S*S);
  }else sm.set(this.baked);
  for(let o of list)if(o.castShadow&&!o.parent.userData.static)render(o,true);
  const frustum=new T.Frustum().setFromProjectionMatrix(cp);
  // Shade nearer objects first so the z-buffer rejects hidden pixels cheaply.
  const visible=[],centerPoint=new T.Vector3();
  for(let o of list)if(frustum.intersectsObject(o)){
   const point=centerPoint.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
   o.userData.depth=point.distanceToSquared(cam.position);
   visible.push(o)
  }
  visible.sort((a,b)=>a.userData.depth-b.userData.depth);
  for(let o of visible)render(o,false);
  for(let o of decal)if(frustum.intersectsObject(o))render(o,false);
  ctx.putImageData(this.img,0,0);
 }
}
