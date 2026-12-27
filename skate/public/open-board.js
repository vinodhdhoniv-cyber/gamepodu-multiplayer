function showGamePoduRankings(){
 if(location.hash==='#leaderboard'&&!document.getElementById('rankings').open)document.getElementById('rank-open').click()
}
showGamePoduRankings()
window.addEventListener('hashchange',showGamePoduRankings)
