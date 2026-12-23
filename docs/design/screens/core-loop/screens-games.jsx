/* IIFE-WRAPPED */
;(function(){
/* screens-games.jsx — SQUAD Games tab (v1 core loop).
   Title · sport chips · open upcoming games, soonest first · Create game FAB.
   States: list, loading, empty (sport), error. */
const { MIcon:Ig, SPORTS, SPORT_ORDER, GAMES, OWN, AppFrame, Btn, EmptyBlock, GameCard, SkeletonCard } = window;

const UPCOMING = GAMES.filter(g=>!g.past && !g.cancelled);

function Head(){ return <div className="v1-head"><h1>Games</h1></div>; }
function Chips({ sport='all' }){
  return (
    <div className="v1-chips">
      <button className={'sq-chip'+(sport==='all'?' is-active':'')}>All</button>
      {SPORT_ORDER.map(k=>(
        <button key={k} className={'sq-chip'+(sport===k?' is-active':'')}><Ig name={SPORTS[k].icon} size={18} wght={500}/>{SPORTS[k].name}</button>
      ))}
    </div>
  );
}

function GamesScreen({ state='list', sport='all' }){
  const list = sport==='all' ? UPCOMING : UPCOMING.filter(g=>g.sport===sport);
  const empty = state==='empty';
  return (
    <AppFrame tab="games" fab={!empty}>
      <Head/>
      <Chips sport={sport}/>
      {state==='list' && (
        <React.Fragment>
          <div className="v1-listhead">
            <span className="v1-listhead-title">{list.length} open games</span>
            <span className="v1-listhead-count">Soonest first</span>
          </div>
          <div className="v1-list">{list.map(g=> <GameCard key={g.id} g={g} own={OWN[g.id]}/>)}</div>
        </React.Fragment>
      )}
      {state==='loading' && (
        <React.Fragment>
          <div className="v1-listhead"><span className="sq-skeleton sq-skeleton-line" style={{width:120,height:16}}></span><span className="sq-skeleton sq-skeleton-line" style={{width:72}}></span></div>
          <div className="v1-list"><SkeletonCard/><SkeletonCard/><SkeletonCard/></div>
        </React.Fragment>
      )}
      {empty && (
        <EmptyBlock icon={SPORTS[sport].icon} title={`No open ${SPORTS[sport].name.toLowerCase()} games yet`} sub="Be the first to get one going.">
          <Btn icon="add">Create game</Btn>
        </EmptyBlock>
      )}
      {state==='error' && (
        <EmptyBlock icon="cloud_off" title="Games didn't load" sub="Check your connection, then try again.">
          <Btn variant="outline" icon="refresh">Try again</Btn>
        </EmptyBlock>
      )}
    </AppFrame>
  );
}

Object.assign(window, { GamesScreen });
})();
