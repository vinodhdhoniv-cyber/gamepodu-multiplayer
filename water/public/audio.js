// Preload compressed bytes without creating an AudioContext before a user gesture.
const track=fetch(new URL('./Chennai-Pulse.mp3',import.meta.url))
 .then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
export class Engine {
 constructor(){this.muted=false;this.active=false;this.offset=0}
 start(){
  if(!this.ctx){
   try{
    const c=this.ctx=new AudioContext();
    const master=this.master=c.createGain(),limiter=c.createDynamicsCompressor();
    limiter.threshold.value=-10;limiter.ratio.value=6;limiter.knee.value=8;
    limiter.attack.value=.003;limiter.release.value=.21;
    master.gain.value=this.muted?0:.95;master.connect(limiter);limiter.connect(c.destination);
    const gain=this.gain=c.createGain();gain.gain.value=0;gain.connect(master);
    this.motor=c.createOscillator();this.motor.type='triangle';this.motor.frequency.value=62;this.motor.connect(gain);this.motor.start();
    const harmonic=this.harmonic=c.createOscillator(),blend=c.createGain();
    harmonic.type='sine';blend.gain.value=.34;harmonic.connect(blend);blend.connect(gain);harmonic.start();
    this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);const a=this.noise.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
    track.then(bytes=>bytes&&c.decodeAudioData(bytes)).then(buf=>{this.music=buf;this.play()}).catch(()=>{});
   }catch{this.ctx=null;return}
  }
  if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
  this.active=true;this.play()
 }
 play(){
  if(!this.active||!this.music||this.source)return;
  const c=this.ctx,t=c.currentTime;
  const src=this.source=c.createBufferSource(),gain=this.fader=c.createGain();
  src.buffer=this.music;src.loop=true;src.connect(gain);gain.connect(this.master);
  gain.gain.value=0;gain.gain.linearRampToValueAtTime(.39,t+.42);
  this.began=t;src.start(t,this.offset%this.music.duration)
 }
 stop(rewind=false){
  this.active=false;this.set(0,0);
  if(this.source){
   const c=this.ctx,t=c.currentTime;
   this.offset+=Math.max(0,t-this.began);this.fader.gain.cancelScheduledValues(t);
   this.fader.gain.setTargetAtTime(0,t,.046);this.source.stop(t+.22);this.source=null
  }
  if(rewind)this.offset=0
 }
 toggle(){
  this.muted=!this.muted;
  if(this.ctx)this.master.gain.setTargetAtTime(this.muted?0:.95,this.ctx.currentTime,.024);
  return this.muted
 }
 hit(volume,frequency){
  if(!this.ctx||!this.noise)return;
  const c=this.ctx,t=c.currentTime,g=c.createGain(),src=c.createBufferSource(),f=c.createBiquadFilter();
  src.buffer=this.noise;f.type='lowpass';f.frequency.value=frequency;
  g.gain.setValueAtTime(volume*1.46,t);g.gain.exponentialRampToValueAtTime(.0001,t+.68);
  src.connect(f);f.connect(g);g.connect(this.master);src.start(t,Math.random()*.26);src.stop(t+.7)
 }
 set(speed,gas){
  if(!this.ctx)return;
  const t=this.ctx.currentTime,hz=43+speed*6+gas*12;
  this.motor.frequency.setTargetAtTime(hz,t,.081);this.harmonic.frequency.setTargetAtTime(hz*2.01,t,.082);
  this.gain.gain.setTargetAtTime((speed>.1||gas) ? .086+.046*gas : 0,t,.059)
 }
}
