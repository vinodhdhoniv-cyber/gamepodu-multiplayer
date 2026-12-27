(async()=>{
 const target=document.getElementById('rush-count')
 try{
  const response=await fetch('/games/skate-cake-rush/api/board',{method:'POST',headers:{'content-type':'application/json'},body:'{}',cache:'no-store'})
  if(!response.ok)return
  const {players}=await response.json()
  if(!Number.isInteger(players))return
  target.querySelector('span').textContent=players===0?'Be the first to skate':players.toLocaleString('en-IN')+(players===1?' player':' players')
  target.hidden=false
 }catch{}
})()
