/* IIFE-WRAPPED */
;(function(){
/* screens-home.jsx — SQUAD Home (v1 core loop).
   Greeting + account · sport rail · CREATE GAME · Hosting · Playing · Open games soon.
   States: active, account sheet, new user (empty). */
const { MIcon:Ic, SPORTS, SPORT_ORDER, GAMES, OWN, game, tint, AppFrame, SectionHead, Badge, Btn, EmptyBlock, GameCard, GameRow, Sheet } = window;

function Header(){
  return (
    <div className="v1-head">
      <div><h1>Hi, Farid</h1><p className="hm-sub">Tuesday, 2 June</p></div>
      <button className="sq-iconbtn" aria-label="Account"><Ic name="person" size={22} wght={500}/></button>
    </div>
  );
}
function SportRail(){
  return (
    <div className="hm-srail">
      {SPORT_ORDER.map(k=>{ const S = SPORTS[k]; return (
        <button key={k} className="hm-sport">
          <span className="hm-sport-ic" style={tint(S.hue)}><Ic name={S.icon} size={22} wght={500}/></span>
          <span className="hm-sport-name">{S.name}</span>
        </button> ); })}
    </div>
  );
}
function Hosting(){
  const g = game('fives');
  return (
    <React.Fragment>
      <SectionHead title="Hosting" link="See all"/>
      <div className="v1-rows">
        <GameRow g={g} badges={<React.Fragment><Badge kind="host"/><Badge kind="pending">3 pending requests</Badge></React.Fragment>}/>
        <GameRow g={game('lunchrun')} badges={<React.Fragment><Badge kind="host"/><span className="v1-row-sub" style={{marginTop:0}}>No requests yet</span></React.Fragment>}/>
      </div>
    </React.Fragment>
  );
}
function Playing(){
  return (
    <React.Fragment>
      <SectionHead title="Playing" link="See all"/>
      <div className="v1-rows">
        <GameRow g={game('pickup')} badges={<Badge kind={OWN.pickup}/>}/>
        <GameRow g={game('padel')} badges={<Badge kind={OWN.padel}/>}/>
      </div>
    </React.Fragment>
  );
}
function OpenSoon(){
  return (
    <React.Fragment>
      <SectionHead title="Open games soon" link="See all"/>
      <div className="v1-list">
        <GameCard g={game('hoops')}/>
        <GameCard g={game('rally')}/>
      </div>
    </React.Fragment>
  );
}
function AccountSheet({ theme }){
  return (
    <Sheet title="Account" sub="Farid Quliyev · farid@example.com">
      <div className="v1-opt">
        <span className="v1-opt-ic"><Ic name={theme==='dark'?'dark_mode':'light_mode'} size={20}/></span>
        <span className="v1-opt-title">Theme</span>
        <div className="sq-segment">
          <button className={theme==='dark'?'':'is-active'}>Light</button>
          <button className={theme==='dark'?'is-active':''}>Dark</button>
        </div>
      </div>
      <button className="v1-opt is-danger" style={{border:'none',cursor:'pointer',textAlign:'left'}}>
        <span className="v1-opt-ic"><Ic name="logout" size={20}/></span>
        <span className="v1-opt-title">Sign out</span>
      </button>
    </Sheet>
  );
}

/* ---------- screens ---------- */
function HomeActive({ sheet=null, theme='light' }){
  return (
    <AppFrame tab="home" fixedH={sheet?900:null} overlay={sheet==='account' ? <AccountSheet theme={theme}/> : null}>
      <Header/>
      <SportRail/>
      <div style={{marginTop:14}}><Btn icon="add">Create game</Btn></div>
      <Hosting/>
      <Playing/>
      <OpenSoon/>
    </AppFrame>
  );
}
function HomeEmpty(){
  return (
    <AppFrame tab="home">
      <Header/>
      <SportRail/>
      <SectionHead title="Your games"/>
      <EmptyBlock icon="sports" title="No games yet" sub="Create a game, or find an open one and request a spot.">
        <Btn icon="add">Create game</Btn>
        <Btn variant="outline">Browse games</Btn>
      </EmptyBlock>
      <OpenSoon/>
    </AppFrame>
  );
}

Object.assign(window, { HomeActive, HomeEmpty });
})();
