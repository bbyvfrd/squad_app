/* IIFE-WRAPPED */
;(function(){
/* screens-mygames.jsx — My games (from Home · See all).
   seg: hosting | playing · tab: upcoming | past · empty: boolean */
const { GAMES, OWN, game, AppFrame, Topbar, Badge, Btn, EmptyBlock, GameCard } = window;

const HOST_PENDING = { fives:3, lunchrun:0 };

function Seg({ seg }){
  return (
    <div className="v1-seg">
      <button className={seg==='hosting'?'is-active':''}>Hosting</button>
      <button className={seg==='playing'?'is-active':''}>Playing</button>
    </div>
  );
}
function SubTabs({ tab }){
  return (
    <div className="v1-subtabs">
      <button className={'v1-subtab'+(tab==='upcoming'?' is-active':'')}>Upcoming</button>
      <button className={'v1-subtab'+(tab==='past'?' is-active':'')}>Past</button>
    </div>
  );
}

function MyGames({ seg='hosting', tab='upcoming', empty=false }){
  let body;
  if (empty){
    body = seg==='hosting'
      ? <EmptyBlock icon="sports" title="You're not hosting any games" sub="Set a time, a place and a capacity. Players request spots, you approve them."><Btn icon="add">Create game</Btn></EmptyBlock>
      : <EmptyBlock icon="inbox" title="No requests yet" sub="Find an open game and request a spot."><Btn icon="search">Browse games</Btn></EmptyBlock>;
  } else if (seg==='hosting'){
    const ids = tab==='upcoming' ? ['fives','lunchrun'] : ['kickabout','courtnight'];
    body = <div className="v1-list">{ids.map(id=>{ const g = game(id), n = HOST_PENDING[id]; return (
      <GameCard key={id} g={g} past={tab==='past'}
        right={<React.Fragment><Badge kind="host"/>{tab==='upcoming' && (n>0 ? <Badge kind="pending">{n} pending</Badge> : <span className="v1-going-n">No requests</span>)}</React.Fragment>}/>
    ); })}</div>;
  } else {
    const ids = tab==='upcoming' ? ['pickup','padel','night'] : ['ladder','swim'];
    body = <div className="v1-list">{ids.map(id=> <GameCard key={id} g={game(id)} own={OWN[id]} past={tab==='past'}/>)}</div>;
  }
  return (
    <AppFrame>
      <Topbar title="My games"/>
      <Seg seg={seg}/>
      <SubTabs tab={tab}/>
      {body}
    </AppFrame>
  );
}

Object.assign(window, { MyGames });
})();
