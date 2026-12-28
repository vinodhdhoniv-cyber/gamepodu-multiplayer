import * as T from './lib/three.js';
import {pi,tau,v,group,box,mesh,ring,rod,cyl,ball,bake,sign,shade,mat,paint,gloss,metal,glass,rubber,grain,rand,pick} from './model.js';
const blue=0x508ec5,rim=0xdad0b8,steel=0x46535c,dark=0x20262a,tire=0x232023,ochre=0xffb314;
const paintwork=mat(.25,.6,{surface:'paint',clearcoat:1,clearcoatRoughness:.10,envMapIntensity:1.36});
const shell=mat(.15,0,{surface:'pot',clearcoat:.85,clearcoatRoughness:.17,envMapIntensity:1.18});
const bronze=mat(.15,.84,{surface:'brass',clearcoat:.85,clearcoatRoughness:.155,envMapIntensity:1.27});
const chrome=mat(.135,.96,{surface:'chrome',clearcoat:.58,clearcoatRoughness:.08,envMapIntensity:1.51});
const lens=mat(.12,.2,{surface:'glass',clearcoat:1,clearcoatRoughness:.04,emissive:0xffcc77,emissiveIntensity:.68});
const mouth=mat(.19,.04,{surface:'glass',envMapIntensity:.22});
export const colors=[0x2eadde,0xea4d8e,0x62c86f,0xffcc33,0xc59a49];
const palette=[0,2,1,4,1,0,1,0,3,3,2,4,0,3,2,3,2,1,0,4];
export function pots(scene,limit=20){
 const made=colors.map((color,k)=>{
  const g=group(),m=k===4?bronze:shell;
  let profile=[[0,-.26],[.174,-.26],[.19,-.256],[.212,-.232],[.244,-.18],[.276,-.082],[.289,.014],[.289,.09],[.278,.145],[.248,.19],[.188,.232],[.141,.26],[.122,.287],[.122,.337],[.143,.35],[.153,.367],[.152,.388],[.141,.401],[.122,.401],[.111,.388],[.11,.353],[.102,.3],[.099,.28]];
  const geometry=new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),36);
  mesh(g,geometry,0,0,0,color,m).userData.occ=i=>{let j=i%profile.length;return j>=19?.085:j<5?.55:j===13?.8:1};
  cyl(g,0,.29,0,.107,.005,0x101c24,mouth,32);
  ring(g,0,.322,0,.123,.006,color,m,24,4).rotation.x=pi/2;
  ring(g,0,.073,0,.289,.0035,color,m,24,4).rotation.x=pi/2;
  return bake(g)
 });
 return Array.from({length:limit},(_,i)=>{
  const p=made[palette[i%palette.length]].clone();scene.add(p);return p
 })
}
const board=mat(.82,0,{surface:'wood',map:paint(512,64,(c,w,h)=>{
 c.fillStyle='#e2b380';c.fillRect(0,0,w,h);
 for(let i=0;i<160;i++){c.fillStyle=pick(['#80552844','#f9d89c55','#462c1424']);c.fillRect(rand()*w,rand()*h,rand()*w*.42,rand()*2)}
 grain(c,w,h,31)
})});
function wheel(scene){
 const g=group(scene);
 let profile=[[.177,-.113],[.21,-.14],[.294,-.14],[.341,-.121],[.365,-.085],[.37,-.056],[.37,.056],[.365,.085],[.341,.121],[.294,.14],[.21,.14],[.177,.113]];
 mesh(g,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),28),0,0,0,tire,rubber).rotation.x=pi/2;
 for(let j=0;j<24;j++){
  let a=tau*j/24;
  box(g,.367*Math.cos(a),.367*Math.sin(a),0,.009,.025,.185,0x161519,rubber).rotation.z=a
 }
 const ax=(z,r,w,c,m=metal,n=24,x=0,y=0)=>{cyl(g,x,y,z,r,w,c,m,n).rotation.x=pi/2};
 ax(0,.208,.255,rim);
 for(let s of [-1,1]){
  ring(g,0,0,.137*s,.298,.005,0x443f39,rubber,24,4);
  ring(g,0,0,.132*s,.199,.013,rim,metal,24);
  ax(.134*s,.169,.016,steel);ax(.145*s,.134,.026,0xb0a895);ax(.174*s,.071,.055,rim);
  for(let j=0;j<6;j++){
   let a=tau*j/6;ax(.163*s,.016,.027,0x343433,metal,6,.103*Math.cos(a),.103*Math.sin(a))
  }
 }
 return bake(g)
}
function arch(g,x,z){
 const shape=new T.Shape();shape.moveTo(-.486,0);shape.absarc(0,0,.486,pi,0,true);shape.lineTo(.428,0);shape.absarc(0,0,.428,0,pi,false);shape.closePath();
 mesh(g,new T.ExtrudeGeometry(shape,{depth:.052,curveSegments:12,bevelSize:.011,bevelThickness:.01,bevelSegments:2}),x,-.303,z-.026,0x4f86a9,paintwork);
}
export function truck(scene){
 const g=group(scene),wheels=[wheel(scene),wheel(scene),wheel(scene),wheel(scene)];
 const b=(...args)=>box(g,...args);
 for(let s of [-1,1]){
  b(0,-.12,s*.53,4.53,.2,.135,dark);
  b(-.75,.158,s*.992,3.21,.147,.06,0x42637b,metal,.013);
  b(-.75,.23,s*.992,3.21,.022,.066,0x93adba,metal);
  for(let i=0;i<10;i++)cyl(g,-2.245+i*.332,.169,1.026*s,.017,.018,0xd6bf88,metal,8).rotation.x=pi/2;
  b(-1.49,.033,s*.84,1.02,.086,.35,0x455259,metal,.03);
  b(-1.997,-.21,s*.82,.043,.55,.34,0x28282a,rubber,.02);
  for(let x of [-.67,-.23])b(x,-.156,.78*s,.058,.379,.407,0x514a3c,metal,.027);
  b(-.45,-.156,s*.78,.795,.35,.382,0xb4a080,metal,.065,2);
  b(.441,-.181,s*.785,.65,.206,.22,steel,metal,.026);
  b(-2.323,-.018,.75*s,.122,.218,.422,dark,metal,.033);
  b(-2.39,-.004,.68*s,.036,.122,.218,0xe62917,gloss,.014);
  b(-2.39,-.004,.853*s,.036,.122,.098,ochre,gloss,.013);
  b(-2.355,.181,.84*s,.024,.057,.231,0xff4a33,gloss);
 }
 for(let x of [1.48,-1.48])cyl(g,x,-.287,0,.082,1.81,dark,metal).rotation.x=pi/2;
 b(-.75,.126,0,3.2,.105,1.99,0x524331);
 for(let i=0;i<10;i++)b(-.75,.212,(i-4.5)*.192,3.19,.076,.188,pick([0xdbc4a8,0xfff8f4,0xe1dfd5,0xe6ccb0]),board,.009);
 b(-2.347,.147,0,.045,.136,2.04,0x486a81,metal,.012);
 b(-2.27,-.208,0,.155,.13,1.93,steel,metal,.027);
 b(-2.366,-.14,0,.05,.206,.777,ochre,metal,.017);
 sign(g,-2.398,-.14,0,.762,.186,'TN 09 AX 2020','#ffbd22','#34210c').rotation.y=-pi/2;
 // One self-contained cab. The edge strips finish flush with the wood.
 b(1.585,.516,0,1.5,.671,1.952,blue,paintwork,.112,3);
 b(1.564,1.124,0,1.404,1.05,1.907,blue,paintwork,.17,3);
 b(1.54,1.615,0,1.329,.091,1.85,0x6b9ac3,paintwork,.046,2);
 b(.892,.893,0,.126,1.362,1.805,blue,paintwork,.056,2);
 for(let i=-2;i<=2;i++)b(1.527,1.666,.292*i,1.09,.016,.04,0x498eca,paintwork,.008);
 b(.81,1.208,0,.07,.54,1.229,0x1d2930,rubber,.035,3);
 b(.775,1.208,0,.026,.452,1.108,0x4e6571,glass,.012);
 b(.758,1.208,0,.028,.465,.039,dark,metal);
 for(let j=-2;j<=2;j++)b(.811,.568,.289*j,.049,.429,.071,0x3683b8,paintwork,.022);
 b(2.264,1.154,0,.079,.737,1.758,dark,rubber,.036,2).rotation.z=.113;
 b(2.3,1.154,0,.049,.654,1.687,0x354f60,glass,.024,2).rotation.z=.113;
 b(2.34,.379,0,.082,.31,1.17,dark,metal,.038);
 for(let i=0;i<4;i++)b(2.387,.27+i*.072,0,.025,.023,1.12,rim,chrome);
 b(2.284,.029,0,.229,.288,1.992,0x303841,metal,.072,2);
 b(2.388,.118,0,.054,.059,1.921,0xe3e2db,chrome,.02);
 b(-2.361,-.151,0,.037,.034,1.843,0xe1d9cf,chrome,.009);
 b(2.406,.055,0,.045,.139,.624,ochre,gloss);
 for(let s of [-1,1]){
  b(2.18,.17,s*.819,.339,.548,.293,blue,paintwork,.065);
  b(.951,.12,s*.79,.246,.627,.318,blue,paintwork,.058);
  b(1.607,.525,.966*s,1.162,.718,.041,0x164972,paintwork,.02);
  b(1.607,.535,.99*s,1.122,.687,.034,0x5b9ed2,paintwork,.017);
  b(1.56,1.155,.947*s,1.095,.698,.069,0x172936,rubber,.034,3);
  b(1.565,1.155,.978*s,1.005,.616,.045,0x69828f,glass,.022,2);
  b(1.42,1.166,1.003*s,.062,.567,.008,0x83949c,glass).rotation.z=-.327;
  b(1.52,1.166,1.003*s,.017,.567,.008,0x89999e,glass).rotation.z=-.327;
  b(1.98,1.166,1.005*s,.044,.595,.023,steel,metal).rotation.z=.127;
  b(1.187,.737,1.024*s,.201,.054,.046,dark,metal,.02);
  b(1.56,.844,1.012*s,1.092,.026,.023,0xdce4e8,chrome,.009);
  b(2.226,.186,.981*s,.245,.053,.054,0xece1d8,chrome,.017);
  b(1.61,.537,1.012*s,1.091,.029,.019,0xf2d5a4,metal);
  b(1.538,.41,1.013*s,.927,.017,.014,0x226194);
  arch(g,1.48,.994*s);
  rod(g,[2.094,.93,.954*s],[2.12,1.057,1.185*s],.024,dark);
  b(2.12,1.151,1.188*s,.107,.276,.165,0x172331,gloss,.045,2);
  b(2.059,1.16,1.188*s,.021,.23,.133,0xbecbd4,chrome,.01);
  b(2.334,.478,.781*s,.101,.36,.292,rim,metal,.048,2);
  b(2.38,.523,.781*s,.046,.226,.239,0xffefc2,lens,.022);
  b(2.38,.35,.781*s,.035,.075,.228,ochre,gloss);
  rod(g,[2.368,.872,.317*s],[2.351,.951,.789*s],.012,dark)
 }
 const shadow=group(scene);shade(shadow,0,.022,0,6.64,3.36);shade(shadow,-.42,.024,0,4.93,2.17);for(let x of [1.48,-1.48])for(let z of [-.815,.815])shade(shadow,x,.026,z,1.29,.74);
 return {body:bake(g),wheels,shadow:bake(shadow)}
}
export function auto(g){
 const b=(...a)=>box(g,...a);
 b(-.09,.499,0,2.375,.509,1.367,ochre,gloss,.13);
 b(-1.077,1.156,0,.406,1.048,1.35,dark,rubber,.12);
 b(-.12,1.779,0,2.392,.305,1.488,0x383337,rubber,.14,2);
 b(-.641,.894,0,.48,.219,1.264,0x512f21,rubber,.065);
 b(-.874,1.129,0,.19,.493,1.254,0x42241e,rubber,.04);
 b(.23,.861,0,.453,.352,.637,0x4c3721,rubber,.054);
 b(.951,.761,0,.52,.605,1.304,ochre,gloss,.188,2);
 b(1.02,1.31,0,.117,.726,1.258,0x66808a,glass,.05).rotation.z=.211;
 for(let s of [-1,1]){
  b(-1.289,1.278,.268*s,.028,.385,.505,0x455963,glass,.014);
  b(-1.263,.572,.487*s,.078,.237,.151,0xd52d1b,gloss,.033);
  b(1.243,.709,.496*s,.051,.048,.158,0xfc7b18,gloss,.016);
  rod(g,[1.076,1.028,.588*s],[1.08,1.114,.777*s],.014,0x34332e);
  b(.771,1.304,s*.62,.507,.693,.064,0x27404b,glass,.032);
  for(let x of [-.095,.55])b(x,1.124,s*.68,.057,1.096,.057,steel,metal);
  b(-.566,.719,s*.679,1.145,.228,.078,0x2b7849,gloss);
  rod(g,[1.138,.963,s*.62],[.984,1.681,s*.62],.045,ochre);
  ball(g,1.08,1.114,.777*s,.073,.106,.065,dark);
  b(1.21,.814,.476*s,.044,.153,.232,0xffe3ac,metal,.02);
 }
 for(let [x,z] of [[1.088,0],[-.801,.628],[-.801,-.628]]){
  cyl(g,x,.273,z,.254,.192,dark,rubber,16).rotation.x=pi/2;
  cyl(g,x,.273,z,.143,.206,rim,metal,12).rotation.x=pi/2;
 }
 b(1.234,.804,0,.06,.29,.329,steel,metal,.024);
 for(let i=0;i<4;i++)b(1.267,.716+i*.06,0,.013,.013,.279,0x101114,metal);
 rod(g,[1.146,1.046,-.468],[1.139,1.17,.178],.021,0x242526);
 rod(g,[1.139,1.17,.178],[1.13,1.07,.376],.016,0x282729);
 b(1.276,.568,0,.094,.123,.532,0xf4ab21,gloss,.017);
 b(-1.313,.566,0,.047,.161,.473,0xf5b126,gloss,.019);
 b(-1.317,.318,0,.13,.113,1.3,dark,rubber,.049);
 b(.9,1.959,0,.272,.197,.476,ochre,gloss,.069);
 b(1.125,.521,0,.501,.143,.296,ochre,gloss,.053);
 shade(g,0,.016,0,3.91,2.2);shade(g,-.095,.018,0,2.99,1.49)
}
