import * as T from './lib/three.js';
import {EffectComposer} from './lib/addons/postprocessing/EffectComposer.js';
import {RenderPass} from './lib/addons/postprocessing/RenderPass.js';
import {SSAOPass} from './lib/addons/postprocessing/SSAOPass.js';
import {UnrealBloomPass} from './lib/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from './lib/addons/postprocessing/ShaderPass.js';

// A floating-point lighting dome. Bright areas reflect like long studio windows
// between shaded rooftops. PMREM convolves the dome for each roughness level.
export function studio(scene,renderer,L){
 const room=new T.Scene(),sphere=new T.Mesh(new T.SphereGeometry(34,56,32),new T.ShaderMaterial({
  side:T.BackSide,uniforms:{sun:{value:L}},toneMapped:false,
  vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir; uniform vec3 sun;
   float card(vec3 d, vec3 n, vec2 halfSize){
     n=normalize(n);vec3 side=normalize(cross(vec3(0.,1.,0.),n));
     vec2 uv=abs(vec2(dot(d,side),dot(d,cross(n,side))))/max(.001,dot(n,d));
     return 1.-smoothstep(.88,1.,max(uv.x/halfSize.x,uv.y/halfSize.y));
   }
   void main(){
    vec3 d=normalize(dir);float k=max(0.,dot(d,sun));float y=d.y;
    vec3 sky=mix(vec3(1.5,1.08,.73),vec3(.21,.46,1.02),smoothstep(.025,.92,y));
    vec3 ground=mix(vec3(.23,.17,.118),vec3(.47,.377,.295),y+1.);
    float az=atan(d.x,d.z);float block=floor(az*6.);
    float h=.02+.19*fract(sin(block*43.29)*372.31);
    vec3 buildings=mix(vec3(.098,.116,.147),vec3(.23,.17,.15),fract(block*.41));
    vec3 radiance=mix(ground,buildings,smoothstep(-.29,-.13,y));
    radiance=mix(radiance,sky,smoothstep(h,h+.014,y));
    radiance+=vec3(1.,.73,.43)*(pow(k,22.)*1.43+pow(k,900.)*56.);
    radiance+=vec3(5.1,5.8,7.4)*card(d,vec3(.08,.65,1.),vec2(.62,.074));
    radiance+=vec3(3.7,4.2,5.6)*card(d,vec3(-1.,.53,.27),vec2(.24,.49));
    radiance+=vec3(4.4,3.8,2.73)*card(d,vec3(-.33,.84,-1.),vec2(.66,.058));
    radiance+=vec3(2.4,2.9,3.3)*card(d,vec3(.88,.32,-.56),vec2(.067,.29));
    gl_FragColor=vec4(radiance*.86,1.);
   }`
 }));
 room.add(sphere);
 const generator=new T.PMREMGenerator(renderer);
 const env=generator.fromScene(room,.009,.1,85);
 scene.environment=env.texture;
 generator.dispose();sphere.geometry.dispose();sphere.material.dispose();
 scene.background=new T.Color(0xffdfb8);scene.fog=new T.Fog(0xffe3c6,32,58);
 const hemi=new T.HemisphereLight(0x7aa2e8,0x3d2e24,.98);
 const sun=new T.DirectionalLight(0xffcf87,3.2);
 sun.castShadow=true;
 const size=Math.min(4096,renderer.capabilities.maxTextureSize,renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE));
 sun.shadow.mapSize.set(size,size);
 Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:58});
 sun.shadow.bias=-.0003;sun.shadow.normalBias=.02;sun.shadow.camera.updateProjectionMatrix();
 // Light reflected from the sunlit shop fronts softens deep shade under the cab.
 const bounce=new T.DirectionalLight(0xffe5c6,.54);
 bounce.position.set(-5,3.3,2.6);
 scene.add(hemi,bounce,sun,sun.target);
 return {env,sun}
}

class DetailAO extends SSAOPass {
 constructor(scene,cam,small){
  super(scene,cam,1,1,small?12:24);
  this.ratio=small?.52:.77;
  this.kernelRadius=.46;this.minDistance=.00016;this.maxDistance=.0063;
  // A deterministic hemisphere avoids lighting changes after a restart.
  this.kernel.forEach((sample,i)=>{
   const phase=i*2.399963,alt=(i+.5)/this.kernel.length,r=Math.sqrt(1-alt*alt);
   sample.set(Math.cos(phase)*r,Math.sin(phase)*r,alt).multiplyScalar(.126+.874*((i*7%this.kernel.length)+.5)/this.kernel.length)
  });
  this.ssaoMaterial.fragmentShader=this.ssaoMaterial.fragmentShader
   // Analytic tangent basis instead of a tiled screen-space noise rotation.
   .replace('vec3 random = vec3( texture2D( tNoise, vUv * noiseScale ).r );', `
    vec3 random=abs(viewNormal.y)<.96?vec3(0.,1.,0.):vec3(1.,0.,0.);`)
   .replace('occlusion += 1.0;', 'occlusion += 1.0 - smoothstep(maxDistance*.43,maxDistance,delta);')
   .replace('vec3( 1.0 - occlusion )','vec3( max(.29,1.-1.72*occlusion) )');
  this.blurMaterial.fragmentShader=`
    varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 resolution;uniform highp sampler2D zBuffer;
    void main(){
      float z=texture2D(zBuffer,vUv).x;
      float sum=0.,wSum=0.;
      for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
       vec2 o=vec2(float(i),float(j));vec2 p=vUv+o/resolution;
       float w=exp(-dot(o,o)*.31-abs(texture2D(zBuffer,p).x-z)*20900.);
       sum+=w*texture2D(tDiffuse,p).r;wSum+=w;
      }
      gl_FragColor=vec4(vec3(sum/max(.001,wSum)),1.);
    }`;
  this.blurMaterial.uniforms.zBuffer={value:this.normalRenderTarget.depthTexture};
 }
 setSize(w,h){super.setSize(Math.max(1,Math.round(w*this.ratio)),Math.max(1,Math.round(h*this.ratio)))}
 overrideVisibility(){
  this.scene.traverseVisible(o=>{if(o.isMesh&&o.material.transparent){this._visibilityCache.set(o,true);o.visible=false}})
 }
 restoreVisibility(){for(let o of this._visibilityCache.keys())o.visible=true;this._visibilityCache.clear()}
 render(r,w,read){
  const u=this.ssaoMaterial.uniforms;
  u.cameraProjectionMatrix.value.copy(this.camera.projectionMatrix);
  u.cameraInverseProjectionMatrix.value.copy(this.camera.projectionMatrixInverse);
  const prev=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;
  try{super.render(r,w,read)}finally{r.shadowMap.autoUpdate=prev}
 }
}
const focus={
 uniforms:{tDiffuse:{value:null},px:{value:new T.Vector2()},lens:{value:5.3}},
 vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 px;uniform float lens;varying vec2 uv0;
 float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 void main(){
  vec3 base=texture2D(tDiffuse,uv0).rgb;
  // A small Gaussian at the outer edges only. No history or speed-dependent blur.
  float edge=smoothstep(.38,.50,abs(uv0.y-.50));
  vec3 col=base;
  if(edge>.001){
   vec2 delta=px*lens*edge;
   vec3 softened=vec3(0.);
   for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
    vec2 offset=vec2(float(i),float(j));
    float w=exp(-.5*dot(offset,offset));
    softened+=texture2D(tDiffuse,uv0+delta*offset).rgb*w;
   }
   col=mix(base,softened*.16210282,edge);
  }
  float light=luma(col);
  col=mix(vec3(light),col,1.01);
  col*=mix(vec3(.963,.995,1.085),vec3(1.065,1.019,.977),smoothstep(.04,.7,light));
  col+=vec3(.022,.019,.017);
  vec2 q=uv0-.5;
  col*=1.-.34*dot(q,q);
  gl_FragColor=vec4(max(vec3(0.),col),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
};
export function optics(r,scene,cam){
 const hdr=r.capabilities.isWebGL2&&r.extensions.has('EXT_color_buffer_float');
 const small=matchMedia('(pointer:coarse)').matches;
 const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,samples:!small&&hdr?2:0});
 const fx=new EffectComposer(r,target);
 fx.addPass(new RenderPass(scene,cam));
 if(hdr){
  fx.addPass(new DetailAO(scene,cam,small));
  const bloom=new UnrealBloomPass(new T.Vector2(1,1),.25,.30,.85);
  // A degenerate fragment (e.g. a glancing, subpixel triangle) must never
  // propagate an invalid highlight through the entire blur pyramid.
  bloom.materialHighPassFilter.fragmentShader=bloom.materialHighPassFilter.fragmentShader
    .replace('float v = dot( texel.xyz, luma );', `float v = dot( texel.xyz, luma );
    if(!(v>0.0)){gl_FragColor=vec4(0.);return;}
    texel.rgb=min(texel.rgb,vec3(9.));`);
  const resize=bloom.setSize.bind(bloom);
  bloom.setSize=(w,h)=>resize(Math.max(32,Math.floor(w*.75)),Math.max(32,Math.floor(h*.75)));
  fx.addPass(bloom)
 }
 const grade=new ShaderPass(focus);
 grade.material.depthTest=false;grade.material.depthWrite=false;
 fx.addPass(grade);
 return {fx,grade,target}
}
