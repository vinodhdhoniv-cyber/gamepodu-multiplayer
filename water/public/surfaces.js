// Texture generation is independent of the seeded world and game simulation.
// Red stores height and green stores micro-roughness in a shared linear map.
import * as T from './lib/three.js';
const sets=new Map();
let filtering=4;
export function configureFiltering(renderer){
 filtering=Math.max(1,renderer.capabilities.getMaxAnisotropy());
 for(const {albedo,relief} of sets.values())for(const t of [albedo,relief]){
  t.anisotropy=filtering;t.needsUpdate=true
 }
}
function canvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function tex(c,color=false,repeat=true){
 const t=new T.CanvasTexture(c);
 if(color)t.colorSpace=T.SRGBColorSpace;
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
 t.magFilter=T.LinearFilter;t.anisotropy=filtering;return t
}
function generator(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function noise(c,scale,strength,rnd){
 const size=Math.ceil(c.canvas.width/scale),h=Math.ceil(c.canvas.height/scale);
 const n=canvas(size,h),nc=n.getContext('2d'),im=nc.createImageData(size,h),d=im.data;
 for(let i=0;i<d.length;i+=4){d[i]=d[i+1]=d[i+2]=rnd()*255;d[i+3]=255}
 nc.putImageData(im,0,0);c.globalAlpha=strength;c.drawImage(n,0,0,c.canvas.width,c.canvas.height);c.globalAlpha=1
}
function line(c,stroke,w,pts){
 c.strokeStyle=stroke;c.lineWidth=w;c.beginPath();c.moveTo(pts[0],pts[1]);
 for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke()
}
function build(kind){
 let rnd=generator(99013+kind.charCodeAt(0)*263+kind.length*77);
 const size=kind==='road'?1024:kind==='plaster'?768:['pot','brass','paint','leaf','glass'].includes(kind)?512:256;
 const w=size,h=size,base=canvas(w),detail=canvas(w),c=base.getContext('2d',{willReadFrequently:true}),d=detail.getContext('2d');
 const stone=kind==='stone'||kind==='plaster',brass=kind==='brass',wet=kind==='pot'||brass,road=kind==='road',leaf=kind==='leaf';
 c.fillStyle=road?'#77777a':stone?'#fffefa':'#ffffff';c.fillRect(0,0,w,h);
 if(road||stone||kind==='bark'||kind==='wood'||kind==='tyre'){
  noise(c,64,road?.15:.055,rnd);noise(c,12,road?.10:.054,rnd);noise(c,3,road?.115:.074,rnd)
 }
 if(road){
  // Long rubber streaks follow the bend through the road's centreline UVs.
  for(let s of [-1,1])for(let t of [-1,1]){
   const y=h*(.5+s*.222+t*.092);
   for(let a=0;a<24;a++){
    const points=[],j=(rnd()-.5)*35;
    for(let k=0;k<=32;k++)points.push(k*w/32,y+j+Math.sin(k*Math.PI/8+s)*2.6+Math.sin(k*Math.PI/16)*6);
    line(c,'rgba(21,20,22,.041)',rnd()*4+1,points)
   }
  }
  for(let s of [0,1]){
   const gr=c.createLinearGradient(0,h*s,0,h*s+(s?-116:116));gr.addColorStop(0,'#42291283');gr.addColorStop(.56,'#c9ad8134');gr.addColorStop(1,'#b99b6000');c.fillStyle=gr;c.fillRect(0,0,w,h)
  }
  for(let j=0;j<57;j++){
   let x=rnd()*w,y=j>17?(rnd()<.5?1-rnd()*.12:rnd()*.12)*h:rnd()*h;
   let a=rnd()*Math.PI*2,p=[x,y];
   for(let i=0;i<8+rnd()*22;i++){
    a+=(rnd()-.5)*1.78;x+=Math.cos(a)*(2+rnd()*6);y+=Math.sin(a)*(2+rnd()*5);p.push(x,y);
    if(rnd()<.11)line(c,'#261d1a72',.94,[x,y,x-4,y-7,x-9,y-8,x-12,y-14])
   }
   c.save();c.translate(0,1.15);line(c,'#d3bb962d',2,p);c.restore();line(c,'#2d241e95',.76+rnd()*1.6,p)
  }
  for(let i=0;i<72000;i++){c.fillStyle=i%3===0?'#f9e7c81e':i%3===1?'#bfb9af28':'#2923262e';c.fillRect(w*rnd(),h*rnd(),.4+rnd()*2.3,.4+rnd()*1.7)}
 }
 if(kind==='plaster'){
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#674c3757');g.addColorStop(.052,'#83664507');g.addColorStop(.64,'#e6c49500');g.addColorStop(.925,'#84593126');g.addColorStop(1,'#33271298');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let k=0;k<360;k++){
   const x=w*rnd(),y=h*(1-rnd()**3*.18),r=2+rnd()**3*31;
   c.fillStyle=k%4?'#59472d20':'#f9f7ef40';c.beginPath();c.ellipse(x,y,r,.64*r,rnd(),0,Math.PI*2);c.fill();
   if(k<112)line(c,'#593b1c0e',rnd()*8,[x,0,x,rnd()*h*.28])
  }
  for(let k=0;k<13;k++){
   const x=rnd()*w,y=rnd()*h;
   line(c,'#51393426',.8,[x,y,x+8,y+19,x+5,y+31,x+16,y+39,x+20,y+56])
  }
 }
 if(kind==='glass'){
  // Soft, tinted interior bounce behind the reflected sky.
  const gr=c.createLinearGradient(0,0,w*.2,h);gr.addColorStop(0,'#f5f7fe');gr.addColorStop(.42,'#c3d5da');gr.addColorStop(.52,'#7b898b');gr.addColorStop(.83,'#b6b7a8');gr.addColorStop(1,'#c8bea5');c.fillStyle=gr;c.fillRect(0,0,w,h);
  for(let i=0;i<6;i++)line(c,'#eeffff31',i%3?3:41,[w*(.17+i*.074),0,w*(.5+i*.074),h])
 }
 if(kind==='metal'||kind==='chrome'||brass||kind==='wood'||kind==='bark'){
  const wood=kind==='wood'||kind==='bark';
  for(let j=0;j<2*h;j++){
   const x=rnd()*w,y=rnd()*h;c.fillStyle=j%2?'#673e2224':'#ddccb022';c.globalAlpha=wood?.88:brass?.34:.21;
   c.fillRect(x,y,rnd()*w*.73,wood?rnd()*3:1)
  }c.globalAlpha=1
 }
 if(leaf){
  let g=c.createLinearGradient(0,0,w,0);for(let [u,col] of [[0,'#a4b96f'],[.43,'#fafdac'],[.486,'#b8ce74'],[.5,'#fff9bd'],[.53,'#d5ed91'],[.8,'#e1f59e'],[1,'#bac673']])g.addColorStop(u,col);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let j=0;j<48;j++)for(let s of [-1,1]){
   let y=j*13;line(c,'#55644760',1.5,[w*.5,y,w*(.5+.22*s),y-41,w*(.5+.5*s),y-110]);line(c,'#ffffbe7b',1,[w*.5,y+2,w*(.5+.22*s),y-39,w*(.5+.5*s),y-108])
  }
 }
 const a=c.getImageData(0,0,w,h),b=d.createImageData(w,h),opacity=road?15:stone?12:kind==='tyre'?32:kind==='glass'?2:kind==='paint'?12:6;
 for(let i=0;i<a.data.length;i+=4){
  let fine=rnd()-.5,mid=(a.data[i]-(road?127:226)),coarse=road?mid*.87:stone?mid*.74:leaf?mid*.62:0;
  const q=opacity*fine+(kind==='paint'&&rnd()>.973?-22:0);
  for(let j=0;j<3;j++)a.data[i+j]+=q;
  b.data[i]=129+coarse+fine*(road?48:stone?49:brass?38:kind==='paint'?34:19);
  b.data[i+1]=(road?231:stone?222:237)+fine*(stone?53:34)-coarse*.22;
  b.data[i+2]=255;b.data[i+3]=255
 }
 c.putImageData(a,0,0);d.putImageData(b,0,0);
 if(brass)for(let i=0;i<512;i++){d.fillStyle='rgba(72,188,190,.32)';d.fillRect(rnd()*w,rnd()*h,rnd()*w*.63,1)}
 if(wet)for(let j=0;j<148;j++){
  const x=rnd()*w,y=h*(.21+rnd()*.68),r=.9+rnd()**3*4.8;
  const g=d.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fd4dff');g.addColorStop(.76,'#ab75ff');g.addColorStop(1,'#7488ff00');d.fillStyle=g;d.fillRect(x-r,y-r,r*2,r*2);
  c.fillStyle='#292a321c';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.fillStyle='#ffffffda';c.beginPath();c.arc(x+r*.28,y-r*.32,r*.28,0,Math.PI*2);c.fill()
 }
 return {albedo:tex(base,true),relief:tex(detail)}
}
const amounts={road:.006,plaster:.005,stone:.0025,paint:.00072,glass:.00012,pot:.0021,brass:.0017,leaf:.004,tyre:.0045,metal:.00092,chrome:.00036,wood:.0048,bark:.009,decal:0};
export function physical(roughness=.82,metalness=0,opts={}){
 const {surface:kind='stone',...params}=opts;
 if(!sets.has(kind))sets.set(kind,build(kind));
 const {albedo,relief}=sets.get(kind);
 let m=new T.MeshPhysicalMaterial({vertexColors:true,roughness,metalness,map:albedo,roughnessMap:relief,bumpMap:relief,bumpScale:amounts[kind]??.002,...params});
 m.name=kind;
 if(kind==='leaf'){
  m.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float scatter=pow(1.0-abs(dot(normal,normalize(vViewPosition))),2.);
    outgoingLight+=diffuseColor.rgb*vec3(.29,.40,.115)*(.34+scatter);
    #include <opaque_fragment>`)
  }
 }
 return m
}
