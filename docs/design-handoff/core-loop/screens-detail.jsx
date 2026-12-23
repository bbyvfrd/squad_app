/* IIFE-WRAPPED */
;(function(){
/* screens-detail.jsx — SQUAD Game detail (v1 core loop). Tuesday Pickup.
   view: 'player' | 'organizer'. Sport-tinted header (no photo), title + level,
   when / location, Who's going, organizer, About, bottom action bar per state.
   Sheets: level picker, confirm request, confirm destructive actions. */
const { MIcon:Id, SPORTS, LEVELS, LEVEL_DESC, PEOPLE, game, tint, avTint, timeText,
  AppFrame, SectionHead, Badge, SkillTag, SpotsBar, Avatar, Btn, Banner, Sheet, ConfirmSheet, Toast, gameStatus, plural } = window;

const BASE = game('pickup');
const PENDING = [
  { id:'farid', level:'Intermediate', when:'2 h ago' },
  { id:'orxan', level:null, when:'5 h ago' },
  { id:'leyla', level:'Advanced', when:'Yesterday' },
];
/* derive the game for a given state */
function variant(state){
  const g = { ...BASE };
  if (state==='full' || state==='orgFull'){ g.confirmed = 14; g.roster = [...BASE.roster,'orxan','leyla','murad','farid','aydan','emin']; }
  if (state==='gameCancelled' || state==='orgCancelled') g.cancelled = true;
  if (state==='started' || state==='orgStarted') g.started = true;
  if (state==='confirmed'){ g.confirmed = 9; g.roster = [...BASE.roster,'farid']; }
  return g;
}

/* ---------- header band ---------- */
function Hero({ g, view }){
  const S = SPORTS[g.sport], st = gameStatus(g);
  return (
    <div className={'v1-hero'+(g.cancelled?' is-muted':'')} style={{background:tint(S.hue).background}}>
      <div className="v1-hero-top">
        <button className="sq-iconbtn"><Id name="arrow_back" size={22} wght={600}/></button>
        <div className="v1-badges">{view==='organizer' && <Badge kind="host" lg/>}<Badge kind={st} lg/></div>
      </div>
      <div className="v1-hero-bottom">
        <span className="v1-hero-glyph" style={avTint(S.hue)}><Id name={S.icon} size={44} wght={500}/></span>
        <span className="v1-hero-kicker">{S.name}</span>
      </div>
    </div>
  );
}
function Info({ g }){
  return (
    <div className="v1-info">
      <div className="v1-infocard">
        <span className="v1-info-ic"><Id name="event" size={22} wght={500}/></span>
        <div className="v1-info-body"><div className="v1-info-title">{g.dayLong}</div><div className="v1-info-sub">{timeText(g)}{g.end ? '' : ' · No end time'}</div></div>
      </div>
      <div className="v1-infocard">
        <span className="v1-info-ic"><Id name="location_on" size={22} wght={500}/></span>
        <div className="v1-info-body"><div className={'v1-info-title'+(g.location?'':' is-unset')}>{g.location||'Location not set'}</div>{g.location && <div className="v1-info-sub">Baku</div>}</div>
      </div>
    </div>
  );
}
function Roster({ g }){
  const shown = g.roster.slice(0, 7), extra = g.confirmed - shown.length;
  const empties = Math.min(Math.max(0, 8 - shown.length - (extra>0?1:0)), g.capacity - g.confirmed);
  return (
    <div className="v1-roster">
      <SpotsBar g={g}/>
      <div className="v1-people">
        {shown.map(id=>{ const p = PEOPLE[id], host = id===g.organizer; return (
          <div key={id} className="v1-person">
            <Avatar id={id} size={48} className="v1-person-av"/>
            <span className={'v1-person-nm'+(host?' is-host':'')}>{p.n}</span>
          </div> ); })}
        {extra>0 && <div className="v1-person is-more"><span className="v1-person-av">{'+'+extra}</span><span className="v1-person-nm">more</span></div>}
        {Array.from({length:empties}).map((_,i)=>(
          <div key={'e'+i} className="v1-person is-empty"><span className="v1-person-av"><Id name="add" size={20} wght={500}/></span><span className="v1-person-nm">Open</span></div>
        ))}
      </div>
    </div>
  );
}
function Organizer({ g }){
  const p = PEOPLE[g.organizer];
  return (
    <div className="v1-host">
      <span className="v1-host-av" style={avTint(p.hue)}>{p.i}</span>
      <div><div className="v1-host-name">{p.n} Məmmədov</div><div className="v1-host-role">Organizer</div></div>
    </div>
  );
}
function About({ g }){ return <div className="gd-about"><p>{g.notes}</p></div>; }

/* organizer-only: pending requests row */
function PendingRow({ state }){
  const closed = state==='orgCancelled' || state==='orgStarted';
  const none = state==='orgNone';
  const n = state==='orgFull' ? 2 : 3;
  const names = state==='orgFull' ? 'Farid and Orxan asked to play' : 'Farid, Orxan and Leyla asked to play';
  return (
    <button className={'v1-row v1-reqrow'+((closed||none)?' is-static':'')}>
      <span className="v1-info-ic"><Id name="inbox" size={22} wght={500}/></span>
      <div className="v1-row-body">
        <div className="v1-row-title">Pending requests {!closed && !none && <span className="v1-count">{n}</span>}</div>
        <div className="v1-row-sub">
          {closed ? 'Requests are closed.' : none ? 'No requests yet. Players who request a spot appear here.' : names}
          {state==='orgFull' && ' · Approve opens when someone leaves.'}
        </div>
      </div>
      {!closed && !none && <span className="v1-row-go"><Id name="chevron_right" size={24} wght={500}/></span>}
    </button>
  );
}

/* ---------- bottom action bar ---------- */
function Status({ kind, children }){ return <div className="v1-status"><Badge kind={kind}/><span>{children}</span></div>; }
function ActionBar({ view, state }){
  let body;
  if (view==='organizer'){
    if (state==='orgCancelled') body = <Banner icon="event_busy" title="You cancelled this game" msg="Everyone sees it as cancelled."/>;
    else if (state==='orgStarted') body = <Banner kind="neutral" icon="schedule" title="This game has started" msg="Requests and changes are closed."/>;
    else body = <Btn variant="danger">Cancel game</Btn>;
  } else switch(state){
    case 'request': body = <Btn>Request spot</Btn>; break;
    case 'pending': body = <React.Fragment><Status kind="pending">Waiting for <b>Elvin</b> to respond</Status><Btn variant="outline">Cancel request</Btn></React.Fragment>; break;
    case 'confirmed': body = <React.Fragment><Status kind="confirmed"><b>You're in.</b> See you there.</Status><Btn variant="outline">Leave game</Btn></React.Fragment>; break;
    case 'declined': body = <Status kind="declined">Elvin declined your request.</Status>; break;
    case 'cancelledByYou': body = <React.Fragment><Status kind="cancelled">You cancelled your request.</Status><Btn>Request spot</Btn></React.Fragment>; break;
    case 'removed': body = <Status kind="removed">Elvin removed you from this game.</Status>; break;
    case 'full': body = <React.Fragment><Btn disabled>Request spot</Btn><div className="v1-note"><Id name="group" size={16}/>This game is full</div></React.Fragment>; break;
    case 'gameCancelled': body = <Banner icon="event_busy" title="This game was cancelled" msg="Elvin cancelled it. Nothing more to do here."/>; break;
    case 'started': body = <Banner kind="neutral" icon="schedule" title="This game has started" msg="Requests are closed."/>; break;
  }
  return <div className="v1-action">{body}</div>;
}

/* ---------- request-a-spot sheets ---------- */
function LevelMeter({ lv }){ return <span className="gd-lvl">{[1,2,3,4,5].map(i=> <i key={i} className={i<=lv?'on':''}></i>)}</span>; }
function LevelSheet({ level }){
  const sel = LEVELS.indexOf(level)+1;
  return (
    <Sheet title="Set your football level" sub="It helps Elvin balance the game. It never blocks your request."
      foot={<div className="v1-sheet-foot is-col" style={{flex:1}}><Btn disabled={!level}>Continue</Btn><button className="v1-skip">Skip for now</button></div>}>
      <div className="gd-skill-list" style={{margin:0}}>
        {LEVELS.map((n,i)=>(
          <span key={n} className={'gd-skill-opt'+(sel===i+1?' is-sel':'')}>
            <LevelMeter lv={i+1}/>
            <span className="gd-skill-meta"><span className="gd-skill-name">{n}</span><span className="gd-skill-desc">{LEVEL_DESC[n]}</span></span>
            <span className="gd-radio"></span>
          </span>
        ))}
      </div>
    </Sheet>
  );
}
function ConfirmRequestSheet({ g, level }){
  return (
    <Sheet title="Request a spot" sub="Elvin approves requests. You'll see the answer here." foot={<Btn icon="send">Send request</Btn>}>
      <div className="v1-summary">
        <div className="v1-summary-top">
          <span className="sq-sportchip" style={tint(SPORTS[g.sport].hue)}><Id name={SPORTS[g.sport].icon} size={24}/></span>
          <div className="v1-card-head"><div className="v1-card-title">{g.title}</div><div className="v1-card-when">Hosted by Elvin</div></div>
        </div>
        <div className="v1-summary-lines">
          <span className="v1-summary-line"><Id name="event" size={17}/>{g.dayLong} · <b>{timeText(g)}</b></span>
          <span className="v1-summary-line"><Id name="location_on" size={17}/>{g.location||'Location not set'}</span>
          <span className="v1-summary-line"><Id name="signal_cellular_alt" size={17}/>Your level: <b>{level||'Not set'}</b></span>
          <span className="v1-summary-line"><Id name="group" size={17}/>{plural(g.capacity-g.confirmed,'spot')} left</span>
        </div>
      </div>
    </Sheet>
  );
}

/* ════════════════════════════════════════════════════════════
   GameDetail — static, prop-driven.
   view: 'player' | 'organizer'
   state (player): request | pending | confirmed | declined | cancelledByYou | removed | full | gameCancelled | started
   state (organizer): orgPending | orgNone | orgFull | orgCancelled | orgStarted
   sheet: level | confirm | cancelRequest | leave | remove | cancelGame
   toast: sent | created | ...
   ════════════════════════════════════════════════════════════ */
function GameDetail({ view='player', state='request', sheet=null, level=null, toast=null }){
  const g = variant(state);
  let overlay = null;
  if (sheet==='level') overlay = <LevelSheet level={level}/>;
  else if (sheet==='confirm') overlay = <ConfirmRequestSheet g={g} level={level}/>;
  else if (sheet) overlay = <ConfirmSheet kind={sheet}/>;
  return (
    <AppFrame flush fixedH={overlay?900:null} overlay={overlay} toast={toast ? <Toast kind={toast}/> : null}>
      <Hero g={g} view={view}/>
      <div className="v1-titleblock"><h1 className="v1-title">{g.title}</h1><SkillTag level={g.skill}/></div>
      {g.cancelled && <div className="v1-pagebanner"><Banner icon="event_busy" title="Cancelled" msg="This game is not happening."/></div>}
      <Info g={g}/>
      {view==='organizer' && <PendingRow state={state}/>}
      <SectionHead title="Who's going" link="See all"/>
      <Roster g={g}/>
      {view==='player' && <React.Fragment><SectionHead title="Organizer"/><Organizer g={g}/></React.Fragment>}
      <SectionHead title="About this game"/>
      <About g={g}/>
      <ActionBar view={view} state={state}/>
    </AppFrame>
  );
}

Object.assign(window, { GameDetail, PENDING });
})();
