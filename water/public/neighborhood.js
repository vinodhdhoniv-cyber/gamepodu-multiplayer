import * as T from './lib/three.js';
import {pi,tau,v,rand,pick,group,box,mesh,cyl,ball,ring,rod,rect,sign,shade,bake,paint,mat,grain,geo,plaster,stone,glass,leaf,gloss,metal} from './model.js';
import {road,slope,bumps,pits,surface,finish,half,autos,clamp} from './drive.js';
import {auto} from './vehicles.js';
const cream=0xffedc9,iron=0x574840,white=0xeee2cd,roof=0xb48b72,teak=0x774636,shadeBlue=0x253d42,pipe=0x746960,soil=0x684329,clay=0xbb603a;
const wall=[0xe8ad83,0x8ccbc4,0xffd67d,0xe5a999,0xbae1cc,0x9ac5d6,0xffcf9a];
const asphalt=mat(.985,0,{surface:'road'}),bark=mat(.94,0,{surface:'bark'});
const stripes=mat(.94,0,{map:paint(256,64,(c,w,h)=>{c.fillStyle='#f4e7d5';c.fillRect(0,0,w,h);for(let i=0;i<890;i++){c.fillStyle='#5e4d3d99';c.fillRect(rand()*w,rand()*h,rand()*3,rand()*6)}grain(c,w,h,60)},true)});
const pitMat=mat(.99,0,{surface:'road'});
function street(g,start,end){
 let P=[],I=[],uv=[],C=[],sz=42;
 for(let i=0;i<=Math.round(5*(end-start));i++){
  const x=start+i*.2;
  for(let j=0;j<=sz;j++){
   let off=(j-sz/2)*.22,z=road(x)+off,y=Math.min(surface(x,z),0);
   let d=1;for(let [a,b,r] of pits)if(Math.abs(a-x)<1.5)d=Math.min(d,Math.hypot((x-a)/r,(z-b)/(r*.79))*.91+.15*(rand()-.5));
   let f=(1-.32*Math.max(0,(Math.abs(off)-3.55)))*(d<.99?Math.max(.16,.08+d**2*.8):1)*(.95+rand()*.08);
   P.push(x,y,z);C.push(f,f*.986,f*.986);uv.push(x/11,off/9.24+.5);
   if(i&&j){let k=i*(sz+1)+j;I.push(k-sz-2,k-sz-1,k,k-sz-2,k,k-1)}
  }
 }
 mesh(g,geo(P,I,uv,C),0,0,0,0xffffff,asphalt).castShadow=false;
 for(let x=start;x<end;x+=.75){
  let dx=Math.min(end-x,.75),a=x+dx/2,r=road(a),s=slope(a),l=dx*Math.hypot(1,s),ang=-Math.atan(s);
  for(let side of [-1,1]){
   let z=r+side*(half+.075),color=Math.round((x-start)/.75)%2?0x534e48:0xeadcca;
   box(g,a,.079,z,l+.009,.199,.231,color).rotation.y=ang;
   let tile=box(g,a,.058,z+side*1.19,l-.005,.206,2.24,pick([0xd4bfa5,0xc9ae91,0xcebaa5,0xd9c6b1]),plaster);
   tile.rotation.y=ang;
   box(g,a,.051,z+side*1.28,l+.04,.186,2.35,0x78685e).rotation.y=ang;
   rect(g,a,.006,r+side*3.94,l+.006,.068,0xe2d7c5,stripes,true).rotation.order='YXZ';
   g.children.at(-1).rotation.y=ang;
   for(let j=0;j<4;j++){
    let off=rand()*.64-.32;
    let rock=box(g,a+off,.01,r+s*off+side*(4.25-rand()**3*.9),rand()*.085+.025,.008+rand()*.03,rand()*.066+.016,pick([0xae9871,0xe3c797,0xa56231,0xf9e5cb,0x5e5148]));rock.rotation.y=rand()*pi;rock.castShadow=false
   }
  }
 }
 for(let x=start+1.75;x<end;x+=3.75){
  if(bumps.some(b=>Math.abs(b-x)<1.35)||pits.some(([px,pz,r])=>Math.abs(x-px)<1.8&&Math.abs(road(x)-pz)<r))continue;
  let stripe=rect(g,x,.013,road(x),1.5,.115,0xf9efd9,stripes,true);stripe.rotation.order='YXZ';stripe.rotation.y=-Math.atan(slope(x))
 }
 for(let [x,z,r] of pits)if(x>=start&&x<end){
  for(let j=0;j<47;j++){
   let a=rand()*tau,s=.885+rand()*.22,k=rand()*.08+.026;
   let rock=box(g,x+Math.sin(a)*r*s,.013,z+Math.cos(a)*r*s*.79,k,.038*rand(),k*1.5,pick([0x524741,0x887b61,0x433b35,0x423c35,0x978770]),pitMat);rock.rotation.y=a+rand()
  }
 }
 for(let b of bumps)if(b>=start&&b<end){
  for(let i=0;i<16;i++){
   let p=[],ix=[],u=[],col=[];
   for(let j=0;j<=12;j++){
    let x=b-.6+j*.1;
    for(let k=0;k<2;k++){
     p.push(x,.015+.078*(1-Math.cos(j/12*tau)),road(b)+(i-8+k)*.516);
     u.push(j/12,k);col.push(1,1,1)
    }
    if(j){let k=j*2;ix.push(k-2,k-1,k,k,k-1,k+1)}
   }
   mesh(g,geo(p,ix,u,col),0,0,0,i%2?0xffba15:0x272524,stripes);
   for(let s of [-1,1])cyl(g,b+s*.435,.052,road(b)+(i-7.5)*.516,.036,.019,0x494038,metal,7);
  }
 }
}
function palm(g,x,y,z,h=5,r=2.32){
 const a=group(g,x,y,z);let bend=rand()*.66-.33;
 for(let j=0;j<12;j++){
  let t=j/12,t1=t+1/12;
  rod(a,[bend*t*t,h*t,0],[bend*t1*t1,h*t1+.022,0],.142-.052*t,j%2?0x866145:0x936d4f,bark,8,.86)
 }
 shade(a,0,.012,0,1.48,1.36);
 const top=group(a,bend,h,0);
 for(let i=0;i<13;i++){
  const yaw=i*2.4,spread=r*(.68+rand()*.32)*(i>9?.62:1),bend=1.2+rand()*.48,rise=i>9?2.45:i<6?.44:1.24;
  const frond=group(top);frond.rotation.y=yaw;let pos=[],idx=[],C=[],uv=[],n=15;
  const height=t=>rise*t-bend*t*t,wt=t=>.018+.315*Math.pow(Math.max(0,Math.sin(pi*t)),.69);
  // Curved central spine, with swept and individually folded pinnae.
  for(let j=0;j<n;j++){
   let t=j/n,end=(j+.99)/n,w=wt(t);
   for(let side of [-1,1]){
    const s=pos.length/3,light=.77+.39*rand(),skew=.105+.083*Math.sin(pi*t),curl=.32+.21*Math.sin(11*t+i);
    for(let k=0;k<3;k++){
     let u=k/2,outer=t+u*skew,tip=end+u*(skew-.043),z=w*u*side;
     let drop=w*(u*.12+u*u*curl);
     pos.push(outer*spread,height(outer)-drop,z,tip*spread,height(tip)-drop,z);
     const high=light*(.91+.19*Math.sin(pi*u))*(1-.16*u);
     C.push(high,high,.87*high,.95*high,.98*high,.85*high);uv.push(.5+side*u*.498,1-t,.5+side*u*.498,1-end);
     if(k){let q=s+k*2;idx.push(q-2,q-1,q,q,q-1,q+1)}
    }
   }
  }
  mesh(frond,geo(pos,idx,uv,C),0,0,0,pick([0x5f8a3d,0x708e4d,0x93ac52,0x477535,0x7b993e,0x9cb64d]),leaf)
 }
 for(let s=0;s<4;s++)ball(top,rand()*.32-.16,-.18,rand()*.34-.17,.113,.142,.109,0x70722f)
}
function plant(g,x,y,z,k=1){
 const a=group(g,x,y,z);a.scale.setScalar(k);shade(a,0,.009,0,1.03,.77);
 cyl(a,0,.135,0,.148,.283,clay,stone,10,1.32);cyl(a,0,.278,0,.212,.059,0xd07b50,stone,10);cyl(a,0,.315,0,.18,.018,soil,stone,10);
 for(let i=0;i<9;i++){
 let dir=i*2.4,l=rand()*.37+.17;
 const tip=group(a,0,.298,0),tone=pick([0x7e9a41,0x528039,0x42632e,0x8ca74d]);
 tip.rotation.order='YXZ';tip.rotation.y=-dir;tip.rotation.z=-.24-rand()*.82;
 const pts=[],faces=[],st=[];
 for(let j=0;j<=6;j++){
  const t=j/6,w=.084*Math.sin(t*pi)+.001,h=l*t,dx=.23*t*t;
  pts.push(dx,h,-w,dx-.045*Math.sin(t*pi),h+.01,0,dx,h,w);st.push(0,t,.5,t,1,t);
  if(j)for(let k=0;k<2;k++){let v=j*3+k;faces.push(v-3,v,v-2,v-2,v,v+1)}
 }
 mesh(tip,geo(pts,faces,st),0,0,0,tone,leaf)
 }
}
function tank(g,x,y,z){
 cyl(g,x,y+.676,z,.692,1.337,0x353233,stone,16);
 for(let j=0;j<6;j++)cyl(g,x,y+.08+.229*j,z,.713,.055,0x4b4440,stone,16);
 cyl(g,x,y+1.38,z,.686,.157,0x413c38,stone,16,.71);
 cyl(g,x,y+1.492,z,.276,.074,0x373432,stone,12);
 rod(g,[x-.84,y,z],[x-.84,y+1.5,z],.038,pipe);rod(g,[x-.84,y+1.5,z],[x-.43,y+1.5,z],.038,pipe);
 shade(g,x,y+.015,z,2.55,2.15)
}
function windowPane(g,x,y,z,w=1.45){
 box(g,x,y,z,w+.22,1.53,.087,0x514339);
 box(g,x,y,z+.053,w,1.277,.031,shadeBlue,glass);
 for(let side of [-1,1]){
  box(g,x+side*(w/2+.061),y,z+.102,.125,1.507,.206,0xd2a475,plaster);
  box(g,x,y+side*.677,z+.125,w+.105,.085,.22,0xaa7754,plaster);
  box(g,x+side*(w/2-.028),y,z+.125,.057,1.317,.119,teak);
 }
 box(g,x,y,z+.121,.058,1.33,.117,teak);
 for(let i=0;i<5;i++)box(g,x,y-.47+i*.241,z+.166,w,.018,.026,iron,metal);
 box(g,x,y-.737,z+.172,w+.29,.104,.381,white,plaster);
 box(g,x,y+.86,z+.206,w+.35,.099,.632,roof,plaster).rotation.x=.17;
 shade(g,x,y-.677,z+.129,w+.22,.38)
}
function home(g,w,col,levels,stair=false){
 const h=levels*3.23;
 box(g,0,h/2,-2.38,w,h,4.76,col,plaster);
 box(g,0,.112,.032,w,.224,.126,0xa19079);
 for(let k=0;k<levels;k++){
  let y=k*3.23;
  box(g,0,y+3.2,-2.36,w+.22,.175,5.12,cream,plaster);
  windowPane(g,w*.251,y+1.568,.055,w*.227);
  if(!stair||k>0)windowPane(g,-w*.305,y+1.568,.055,w*.214);
  box(g,-.39,y+1.211,.065,1.163,2.437,.159,0x542e20);
  box(g,-.39,y+1.162,.16,.976,2.295,.055,teak);
  for(let a=0;a<3;a++)box(g,-.39,y+.473+a*.683,.19,.777,.577,.04,0x925538);
  ball(g,.012,y+1.142,.224,.052,.072,.038,0xe8b84a,metal);
  if(k){
   box(g,0,y,.546,w-.311,.149,1.333,white);
   for(let i=-7;i<8;i++)box(g,i*(w-.6)/14,y+.558,1.156,.061,.93,.073,iron);
   box(g,0,y+1.023,1.156,w-.433,.084,.136,cream);
   if(k%2)box(g,.77,y+.753,1.204,.929,.619,.069,pick([0xe27d61,0xf2bd63,0xb6d6bf]))
  }
 }
 box(g,0,h+.3,.011,w,.542,.137,col,plaster);box(g,0,h+.585,.011,w+.05,.052,.167,cream);
 box(g,0,h+.3,-4.781,w,.58,.132,col,plaster);
 for(let s of [-1,1]){
  box(g,(w/2-.064)*s,h+.3,-2.38,.134,.566,4.79,col,plaster);
  box(g,(w/2-.118)*s,h*.5,.139,.075,h,.097,pipe)
 }
 tank(g,-w*.22,h+.1,-1.859);
 if(w>5){
  box(g,w*.211,h+.82,-2.025,1.857,1.47,1.802,col,plaster);
  box(g,w*.211,h+1.594,-2.025,2.01,.125,1.98,cream);
  box(g,w*.211,h+.742,-1.1,.696,1.275,.084,0x8e6e56)
 }
 if(stair){
  for(let k=0;k<14;k++){
   const x=-w/2+.16+.247*k,y=.218*(k+1);
   box(g,x,y/2,.751,.249,y,1.167,0xe5b068,plaster);
   box(g,x,y,.751,.25,.058,1.211,0x8c7460);
   rod(g,[x,y,1.304],[x,y+.742,1.304],.016,iron)
  }
  rod(g,[-w/2+.1,.924,1.303],[-w/2+3.53,3.937,1.303],.033,iron)
 }
 for(let s of [-1,1]){
  box(g,s*(w+1.48)*.25,.542,1.662,(w-1.48)/2,1.084,.171,col,plaster);
  box(g,s*(w+1.48)*.25,1.107,1.662,(w-1.48)/2,.068,.215,cream);
  box(g,s*.8,.671,1.665,.183,1.345,.238,col,plaster)
 }
 for(let i=-4;i<=4;i++)box(g,i*.162,.589,1.654,.037,1.165,.053,iron);
 for(let i of [.218,1.094])box(g,0,i,1.674,1.454,.049,.065,iron);
 plant(g,w/2-.663,.007,1.998);plant(g,w/2-1.261,.009,2.034,.714);
 shade(g,0,.008,1.67,w*1.41,1.39)
}
function stall(g,name,bg='#ffda85',ink='#722e14'){
 box(g,0,1.559,-1.791,5.289,3.118,3.58,0x53857f,plaster);
 box(g,0,1.551,.041,4.36,2.368,.105,0x47322b);
 box(g,0,1.53,.135,4.154,2.191,.107,0x332925);
 box(g,0,1.656,.311,3.832,.093,.341,teak);
 box(g,0,.508,.335,4.316,1.016,.628,0x488684,plaster);
 box(g,0,1.041,.497,4.641,.134,.994,0xa6724b);
 for(let i=0;i<9;i++){
  const x=i*.418-1.655,h=.179+rand()*.272;
  cyl(g,x,1.104+h/2,.65,.152,h,pick([0xb48645,0xb2a184,0xc7b79f,0x96683f]),gloss);
  cyl(g,x,1.112+h,.65,.159,.053,0x888075,metal);
  cyl(g,x,1.83,.3,.123,.277,pick([0xf3b53f,0x924432,0xc1b675,0x557944]),gloss,8)
 }
 for(let i=0;i<3;i++)cyl(g,1.46+i*.171,1.197,.854,.059,.174,cream,stone,9,1.213);
 for(let s of [-1,1])box(g,2.26*s,1.385,.407,.116,2.766,.132,teak);
 box(g,0,2.717,.429,5.623,.088,1.794,0x8a8077,metal).rotation.x=.17;
 for(let i=-18;i<=18;i++)box(g,i*.15,2.774,.429,.046,.056,1.8,0xad9883,metal).rotation.x=.17;
 box(g,0,3.217,.128,4.814,.88,.303,iron);
 sign(g,0,3.217,.289,4.728,.801,name,bg,ink);
 for(let s of [-1,1]){
  let a=group(g,1.58*s,0,1.43);
  box(a,0,.473,0,1.713,.099,.424,0xaa7041);
  for(let t of [-1,1])box(a,t*.712,.224,0,.119,.451,.36,teak);
  shade(a,0,.014,0,2.347,1.007)
 }
 plant(g,2.483,.004,.647,1.295);shade(g,0,.011,.718,6.114,2.707)
}
function poles(g,x){
 let z=road(x)-4.977;
 cyl(g,x,2.99,z,.094,5.98,0x887c70,stone,9,.73);box(g,x,3.691,z+.129,.333,.566,.209,0xa79784);box(g,x,5.584,z,.14,.129,1.438,iron);
 for(let s of [-1,0,1]){
  let z0=z+.588*s;
  cyl(g,x,5.707,z0,.09,.243,0x746457,metal,7);
  let prev=[x,5.746,z0];
  for(let i=1;i<=8;i++){
   let t=i/8;
   let next=[x+t*11,5.746-(.66+s*.16)*Math.sin(t*pi),z0+(road(x+11)-road(x))*t];
   rod(g,prev,next,.014,0x251f20,stone,4);prev=next
  }
 }
}
function destination(g){
 for(let s of [-1,1]){
  cyl(g,finish,2.23,s*4.009,.086,4.46,0x006461,metal);
  box(g,finish-2.75,.017,s*3.73,5.45,.016,.118,0xffd735);
  for(let j=0;j<5;j++)box(g,finish-1-j,.019,s*3.414,.406,.016,.197,cream).rotation.y=s*.619;
 }
 box(g,finish,4.226,0,.163,.828,8.316,0x216754);
 sign(g,finish-.096,4.225,0,7.943,.744,'KAVERI APARTMENTS   •   WATER DROP','#196756','#fff2bb').rotation.y=-pi/2;
 for(let i=-7;i<=7;i++)for(let j=0;j<2;j++)box(g,finish-.247+j*.499,.023,i*.5,.504,.017,.50,(i+j)%2?0xffffff:0x1b7458);
 for(let i=0;i<5;i++){
  let z=-3.642+i*.607;
  cyl(g,finish+2.9,.311,z,.224,.619,0x289fba,gloss,12,1.06);
  cyl(g,finish+2.9,.629,z,.25,.066,0xd9dfca,gloss,12)
 }
}
function build(g,x,z,phi,fn){
 const a=group(g,x,.162,z);a.rotation.y=phi;fn(a)
}
export class City {
 constructor(scene){
  this.blocks=[];
  this.parked=group(scene);this.autoModel=group();auto(this.autoModel);bake(this.autoModel);
  for(let i=-1;i<=11;i++){
   const x=i*15,a=group();street(a,x,x+15);
   box(a,x+7.5,-.4,road(x+7),15,.205,52,0xbb9d77).castShadow=false;
   for(let [u,s,d=3.37] of autos)if(u>=x&&u<x+15){
    let tr=group(a,u,0,road(u)+s*d);
    tr.rotation.y=-Math.atan(slope(u))+(u<0?-1.412:s<0?pi-.14:.066);auto(tr)
   }
   if(i===10)destination(a);
   this.keep(a,x+7.5,scene)
  }
  // Low foreground walls keep the load and both tyres visible at the bends.
  for(let i=-3;i<=24;i++){
   let x=i*7.71+.371,g=group();
   if(i===0){
    build(g,-.712,-7.669,0,a=>home(a,6.596,0x91c9be,1,true));
    build(g,6.288,-6.932,0,a=>stall(a,'Tea Stall'));
    palm(g,2.93,.168,-6.297,4.837);
    plant(g,-2.538,.173,-5.573,.99);palm(g,-6.732,.162,-6.674,5.2,2.494)
   }else if(i===-1){
    build(g,-9.61,-7.32,0,a=>{
     box(a,0,1.73,-1.965,5.62,3.46,4.02,0xe7bd73,plaster);
     box(a,0,3.532,-1.941,5.95,.152,4.45,white);tank(a,1.409,3.62,-1.83);
     box(a,0,2.821,.128,5.237,.786,.201,0x145272);
     sign(a,0,2.821,.235,5.19,.742,'WATER DEPOT','#155681','#f9eee2');
     for(let k=0;k<14;k++)box(a,0,.093+k*.158,.136,4.021,.151,.153,0x8a969a,metal);
     for(let s of [-1,1])cyl(a,s*2.35,.567,.981,.391,1.134,0x3f7e9f,gloss,16)
    });
    box(g,-5.355,.111,-9.481,2.806,.052,6.97,0x726765,asphalt);
    for(let y of [1.16,3.95]){
     box(g,-5.32,y,-12.431,3.171,2.974,1.74,0xfaaf89,plaster);windowPane(g,-5.32,y,-11.529)
    }
   }else if(i!==1){
    let x1=x-(i>=2?2.53:0),ang=-Math.atan(slope(x1));
    let loc=road(x1)-8.08;
    build(g,x1,loc,ang,a=>{
     if(i===5||i===9||i===13||i===17)stall(a,({5:'Filter Coffee',9:'Malar Stores',13:'Tea Stall',17:'Anna Bakery'})[i],i===9?'#904134':'#ffda85',i===9?'#ffe7bc':'#622c14');
     else home(a,6.22+rand()*.86,pick(wall),i>19?4:i%4===0?1:2,i%4===0)
    });
    if(i%2===0||i===3)palm(g,x1-3.59,.159,road(x1-3.59)-5.567,4.677+rand()*1.864)
   }
   let z=road(x),phi=-Math.atan(slope(x)),span=7.71*Math.hypot(1,slope(x));
   let bg=group(g,x,0,z-13.582);
   bg.rotation.y=phi;
   box(bg,0,2.881,-2.017,span+.121,5.763,4.95,pick(wall),plaster);
   for(let j of [-2,0,2])windowPane(bg,j,4.077,.512,1.097);
   box(bg,0,5.818,-2.012,span+.173,.141,5.163,cream);
   box(bg,0,4.05,-8.71,span+.8,8.24+(i%3)*1.3,5.7,wall[(i+6)%7],plaster);
   box(bg,0,4.62,-16.071,span+2.4,10.266,6.1,wall[(i+8)%7],plaster);
   for(let k=0;k<3;k++)windowPane(bg,-2.36+k*2.23,6.565,-5.818,1.19);
   palm(bg,2.92,0,1.619,6.729+rand()*1.422,2.588);
   let near=group(g,x,0,z+6.684);near.rotation.y=phi;
   box(near,0,.478,0,span+.131,.956,.257,0xe9b890,plaster);
   box(near,0,.979,0,span+.19,.092,.31,cream);
   box(near,0,.017,2.91,span+.195,.16,6.213,0xc3976d);
   if(i%2)plant(near,2.291,.166,-.616,1.31);
   box(near,0,1.308,6.973,span-.515,2.687,5.018,wall[(i+7)%7],plaster);
   box(near,0,2.649,6.973,span-.133,.125,5.369,cream);
   box(near,0,2.836,4.388,span-.236,.392,.167,wall[(i+7)%7]);
   if(i%2===0)tank(near,1.775,2.711,6.352);
   for(let j=0;j<4;j++)plant(near,-3.04+j*.64,.177,.599,.996+.19*(j%2));
   if(i%2===0)palm(near,1.741,.169,.899,2.884,1.639);
   this.keep(g,x,scene)
  }
  for(let x=-14.61;x<174;x+=11){const g=group();poles(g,x);this.keep(g,x+5.5,scene)}
 }
 keep(g,x,scene){bake(g);g.userData.static=true;scene.add(g);this.blocks.push([g,x])}
 setTraffic(extra){
  this.parked.clear();
  for(const [x,s,d] of extra){
   const model=this.autoModel.clone();
   model.position.set(x,0,road(x)+s*d);
   model.rotation.y=-Math.atan(slope(x))+(s<0?pi:0);
   this.parked.add(model)
  }
 }
 update(x){
  for(let [g,a]of this.blocks)g.visible=a>x-19&&a<x+32;
  for(const g of this.parked.children)g.visible=Math.abs(x-g.position.x)<18
 }
}
