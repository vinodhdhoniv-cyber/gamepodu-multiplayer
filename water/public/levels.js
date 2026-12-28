// One more pair of full pots for every win. Divide long orders into two-tier truckloads.
export const maxLoad=40;
const upperSlots=[[1,0],[2,-1],[2,1],[3,0],[4,-1],[4,1],[0,0],[1,-1],[3,1],[1,1],[3,-1],[2,0],[4,0],[0,-1],[0,1]];
export function placeLoad(count,add){
 if(count>=28){
  // Four columns of smaller kodams. Stagger the second layer across all six rows.
  for(let i=0;i<6;i++)for(let j=0;j<4;j++)add(i,j,0);
  for(let n=0;n<count-24;n++)add([2,3,1,4,5,0][n%6],(n+1+Math.floor(n/12))%4,1);
  return
 }
 for(let i=0;i<5;i++)for(let j=-1;j<=1;j++)add(i,j,0);
 for(let n=0;n<count-15;n++){
  const [i,j]=upperSlots[n];
  add(i,j,1)
 }
}
export function mission(level=1,run=1){
 const total=18+2*level,runs=Math.ceil(total/maxLoad);
 // Keep each pair together so the left and right sides remain balanced.
 const pairs=total/2,count=2*(Math.floor(pairs/runs)+(run<=pairs%runs?1:0));
 const scale=count>=28?.81:1;
 const goal=Math.ceil(count*.60);
 // The same placements are used for vehicle meshes and physics barriers.
 const extra=[];
 const bays=[ [64,-1],[101,1],[29,1],[50,-1],[119,-1],[81,1],[138,1],[9,-1],[94,-1],[132,1] ];
 const n=level-1;
 for(let k=0;k<Math.min(n,bays.length);k++){
  let [x,s]=bays[k];
  const variant=n>=10?(n-10+run-1):0;
  if(variant&&((variant*19+k*37)%7)<3)s=-s;
  // Leave enough steering room on the two steepest approaches.
  const gap=x===50||x===64?2.98:2.65;
  extra.push([x,s,Math.max(gap,3.31-.067*n)])
 }
 return {level,run,total,runs,count,goal,scale,extra}
}

// A checkpoint points to the next outstanding load, never the last result.
export function advance(job){
 return job.run<job.runs?mission(job.level,job.run+1):mission(job.level+1)
}
const key='dayzero.next.v1';
export function checkpoint(job){
 try{localStorage.setItem(key,JSON.stringify([job.level,job.run]))}catch{}
}
export function restore(){
 try{
  const [level,run]=JSON.parse(localStorage.getItem(key));
  if(Number.isSafeInteger(level)&&level>0&&level<1e7&&Number.isSafeInteger(run)&&run>0&&run<=mission(level).runs)return mission(level,run)
 }catch{}
 return mission()
}
