/* IIFE-WRAPPED */
;(function(){
/* v1-shared.jsx — SQUAD v1 core-loop shared layer: device chrome (2-tab),
   sample data, badges, cards, rows, sheets, toasts, buttons. */
const { MIcon:I } = window;

/* ---------- vocabulary ---------- */
const SPORTS = {
  football:{name:'Football',icon:'sports_soccer',hue:150},
  basketball:{name:'Basketball',icon:'sports_basketball',hue:55},
  tennis:{name:'Tennis',icon:'sports_tennis',hue:110},
  volleyball:{name:'Volleyball',icon:'sports_volleyball',hue:255},
  padel:{name:'Padel',icon:'padel',hue:195},
  running:{name:'Running',icon:'directions_run',hue:340},
  gym:{name:'Gym',icon:'fitness_center',hue:290},
  swimming:{name:'Swimming',icon:'pool',hue:220},
};
const SPORT_ORDER = ['football','basketball','tennis','volleyball','padel','running','gym','swimming'];
const LEVELS = ['Beginner','Intermediate','Amateur','Advanced','Professional'];
const LEVEL_DESC = {
  Beginner:'New to the sport, or just starting out.',
  Intermediate:'Play now and then, know the basics.',
  Amateur:'Play regularly, comfortable in a game.',
  Advanced:'Strong, competitive level.',
  Professional:'Semi-pro or pro experience.',
};
const lvOf = n => n ? LEVELS.indexOf(n)+1 : 0;

const PEOPLE = {
  elvin:{i:'EM',n:'Elvin',hue:150}, aydan:{i:'AM',n:'Aydan',hue:20}, nicat:{i:'NR',n:'Nicat',hue:210},
  emin:{i:'EL',n:'Emin',hue:120}, resad:{i:'RS',n:'Rəşad',hue:300}, kenan:{i:'KV',n:'Kənan',hue:60},
  sebuhi:{i:'SƏ',n:'Səbuhi',hue:265}, tural:{i:'TM',n:'Tural',hue:175}, farid:{i:'FQ',n:'Farid',hue:30},
  orxan:{i:'OH',n:'Orxan',hue:95}, leyla:{i:'LA',n:'Leyla',hue:330}, murad:{i:'MB',n:'Murad',hue:240},
};

/* sample games — viewer is Farid (player); Elvin hosts Tuesday Pickup */
const GAMES = [
  { id:'pickup', sport:'football', title:'Tuesday Pickup', day:'Tue 2 Jun', dayLong:'Tuesday, 2 June', start:'19:30', end:'21:00',
    location:'Sahil Park', skill:'Intermediate', capacity:14, confirmed:8, organizer:'elvin',
    roster:['elvin','aydan','nicat','emin','resad','kenan','sebuhi','tural'],
    notes:'Weekly 7-a-side on the turf at Sahil Park. Teams are mixed each week so sides stay balanced. Astroturf boots only, bibs are provided. Arrive 10 minutes early so we kick off on time.' },
  { id:'hoops', sport:'basketball', title:'Hoops After Work', day:'Wed 3 Jun', dayLong:'Wednesday, 3 June', start:'18:00', end:'19:30',
    location:'Gənclik Court', skill:null, capacity:10, confirmed:6, organizer:'nicat', roster:['nicat','tural','emin','murad','leyla','orxan'] },
  { id:'rally', sport:'tennis', title:'Morning Rally', day:'Thu 4 Jun', dayLong:'Thursday, 4 June', start:'09:00', end:'10:00',
    location:null, skill:'Advanced', capacity:4, confirmed:3, organizer:'aydan', roster:['aydan','sebuhi','resad'] },
  { id:'lunchrun', sport:'running', title:'Lunchtime Run', day:'Thu 4 Jun', dayLong:'Thursday, 4 June', start:'12:30', end:null,
    location:'Baku Boulevard', skill:null, capacity:12, confirmed:4, organizer:'farid', roster:['farid','leyla','murad','emin'] },
  { id:'night', sport:'football', title:'Night League', day:'Fri 5 Jun', dayLong:'Friday, 5 June', start:'21:00', end:'22:30',
    location:'Baku Arena', skill:'Professional', capacity:10, confirmed:10, organizer:'kenan',
    roster:['kenan','elvin','emin','tural','nicat','resad','orxan','murad','aydan','sebuhi'] },
  { id:'run', sport:'running', title:'Boulevard Run', day:'Sat 6 Jun', dayLong:'Saturday, 6 June', start:'07:00', end:null,
    location:'Baku Boulevard', skill:null, capacity:20, confirmed:12, organizer:'tural', roster:['tural','leyla','orxan','murad','emin','aydan'] },
  { id:'fives', sport:'football', title:'Saturday Five-a-side', day:'Sat 6 Jun', dayLong:'Saturday, 6 June', start:'10:00', end:'11:30',
    location:'Sahil Park', skill:'Amateur', capacity:10, confirmed:7, organizer:'farid', roster:['farid','emin','kenan','orxan','murad','leyla','tural'] },
  { id:'padel', sport:'padel', title:'Padel Doubles', day:'Sat 6 Jun', dayLong:'Saturday, 6 June', start:'17:30', end:'19:00',
    location:'Port Baku Courts', skill:'Beginner', capacity:4, confirmed:2, organizer:'sebuhi', roster:['sebuhi','farid'] },
  /* past */
  { id:'kickabout', sport:'football', title:'Sunday Kickabout', day:'Sun 24 May', start:'18:00', end:'19:30', location:'Sahil Park',
    skill:null, capacity:10, confirmed:10, organizer:'farid', roster:['farid','emin','kenan'], past:true },
  { id:'courtnight', sport:'basketball', title:'Court Night', day:'Thu 21 May', start:'20:00', end:'21:30', location:'Gənclik Court',
    skill:'Amateur', capacity:10, confirmed:8, organizer:'farid', roster:['farid','nicat','tural'], past:true, cancelled:true },
  { id:'ladder', sport:'padel', title:'Padel Ladder', day:'Sat 23 May', start:'11:00', end:'12:30', location:'Port Baku Courts',
    skill:'Beginner', capacity:4, confirmed:4, organizer:'sebuhi', roster:['sebuhi','farid','aydan','resad'], past:true },
  { id:'swim', sport:'swimming', title:'Lane Swim', day:'Wed 20 May', start:'07:00', end:null, location:null,
    skill:'Advanced', capacity:6, confirmed:6, organizer:'emin', roster:['emin','leyla','murad'], past:true },
];
const game = id => GAMES.find(g=>g.id===id);
/* Farid's own status per game */
const OWN = { pickup:'pending', padel:'confirmed', night:'declined', ladder:'confirmed', swim:'declined' };

/* ---------- helpers ---------- */
function tint(hue){ return { background:`oklch(var(--tint-bg-l) var(--tint-bg-c) ${hue})`, color:`oklch(var(--tint-fg-l) var(--tint-fg-c) ${hue})`, boxShadow:'none' }; }
function avTint(hue){ return { background:`oklch(var(--av-bg-l) var(--av-bg-c) ${hue})`, color:`oklch(var(--av-fg-l) var(--av-fg-c) ${hue})` }; }
const timeText = g => g.end ? `${g.start} to ${g.end}` : g.start;
const whenText = g => `${g.day} · ${timeText(g)}`;
const spotsLeft = g => Math.max(0, g.capacity - g.confirmed);
function gameStatus(g){ if (g.cancelled) return 'cancelled'; if (g.confirmed >= g.capacity) return 'full'; return 'open'; }
const plural = (n, w) => `${n} ${w}${n===1?'':'s'}`;

/* ---------- device chrome ---------- */
function StatusIcons(){
  return (
    <div className="hm-stat-ic">
      <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
      <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor"><path d="M8.5 2.2c2.7 0 5.2 1.05 7 2.78l-1.5 1.6A7.7 7.7 0 0 0 8.5 4.3 7.7 7.7 0 0 0 3 6.58L1.5 4.98A10.1 10.1 0 0 1 8.5 2.2Z"/><path d="M8.5 6.1c1.6 0 3.05.62 4.13 1.64L8.5 12 4.37 7.74A5.95 5.95 0 0 1 8.5 6.1Z"/></svg>
      <svg width="26" height="13" viewBox="0 0 26 13" fill="none"><rect x="0.6" y="0.6" width="22" height="11.8" rx="3.2" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.1"/><rect x="2.2" y="2.2" width="16.5" height="8.6" rx="1.8" fill="currentColor"/><rect x="24" y="4.3" width="1.8" height="4.4" rx="0.9" fill="currentColor" fillOpacity="0.5"/></svg>
    </div>
  );
}
function TabBar({ active }){
  const tabs = [{ ic:'home', name:'Home', k:'home' }, { ic:'sports_soccer', name:'Games', k:'games' }];
  return (
    <div className="hm-tabs">
      {tabs.map(t=>{ const on = t.k===active; return (
        <button key={t.k} className={'hm-tab'+(on?' is-active':'')}>
          <I name={t.ic} size={24} fill={on?1:0} wght={on?600:500}/>
          <span className="hm-tab-name">{t.name}</span>
        </button> ); })}
    </div>
  );
}
function CreateFab(){ return <button className="gm-fab"><I name="add" size={22} wght={700}/>Create game</button>; }
/* tab: 'home' | 'games' | null (pushed screen). fixedH clips to a phone height (for sheets). */
function AppFrame({ tab=null, fab=false, overlay=null, toast=null, fixedH=null, flush=false, time='9:41', children }){
  return (
    <div className="hm-frame">
      <div className={'hm-screen'+(fixedH?' is-clip':'')} style={fixedH?{height:fixedH}:undefined}>
        <div className="hm-island"></div>
        <div className="hm-status"><div className="hm-time">{time}</div><StatusIcons/></div>
        <div className="hm-body"><div className={'v1-scroll'+(flush?' is-flush':'')}>{children}</div></div>
        {fab && <CreateFab/>}
        {tab && <TabBar active={tab}/>}
        <div className="hm-home-ind"></div>
        {toast && <div className={'v1-toastwrap'+(tab?'':' is-low')}>{toast}</div>}
        {overlay}
      </div>
    </div>
  );
}
function Topbar({ title, right }){
  return (
    <div className="v1-topbar">
      <button className="sq-iconbtn"><I name="arrow_back" size={22} wght={600}/></button>
      <h1 className="v1-topbar-title">{title}</h1>
      {right}
    </div>
  );
}
function SectionHead({ title, link }){
  return (
    <div className="hm-sec">
      <h2 className="hm-sec-title">{title}</h2>
      {link && <button className="v1-sec-link">{link}<I name="chevron_right" size={16} wght={700}/></button>}
    </div>
  );
}

/* ---------- atoms ---------- */
const BADGE = {
  open:['is-open','Open'], full:['is-full','Full'], cancelled:['is-cancelled','Cancelled'],
  pending:['is-pending','Pending'], confirmed:['is-confirmed','Confirmed'], declined:['is-declined','Declined'],
  removed:['is-declined','Removed'], host:['is-host','Hosting'],
};
function Badge({ kind, lg, children }){
  const [cls, label] = BADGE[kind];
  return (
    <span className={'sq-badge '+cls+(lg?' is-lg':'')}>
      {kind==='host' && <I name="verified" size={14} fill={1}/>}
      {kind==='pending' && <span className="sq-dot is-warning"></span>}
      {kind==='confirmed' && <I name="check" size={14} wght={700}/>}
      {children||label}
    </span>
  );
}
function SportChip({ sport, size=44 }){
  const S = SPORTS[sport];
  return <span className={'sq-sportchip'+(size===40?' sz-40':'')} style={tint(S.hue)}><I name={S.icon} size={size===40?22:24} wght={500}/></span>;
}
function SkillTag({ level, sm }){
  return <span className={'sq-skill lv-'+lvOf(level)+(sm?' is-sm':'')}><span className="dot"></span>{level||'All levels'}</span>;
}
function SpotsBar({ g }){
  const st = gameStatus(g), left = spotsLeft(g);
  const pct = Math.min(100, Math.round((g.confirmed/g.capacity)*100));
  const fill = st==='cancelled' ? 'is-cancelled' : (st==='full' ? 'is-full' : 'is-open');
  return (
    <div className="sq-spots">
      <div className="sq-spots-row">
        <span className="sq-spots-label">{g.confirmed} of {g.capacity} confirmed</span>
        <span className={'sq-spots-state '+fill}>{st==='cancelled' ? 'Cancelled' : (left===0 ? 'Full' : plural(left,'spot')+' left')}</span>
      </div>
      <div className="sq-spots-track"><div className={'sq-spots-fill '+fill} style={{width:pct+'%'}}></div></div>
    </div>
  );
}
function Avatar({ id, size=31, className='' }){
  const p = PEOPLE[id];
  return <span className={className||'sq-av'} style={{...avTint(p.hue), width:size, height:size, ...(className?{}:{fontSize:Math.round(size*0.34)})}}>{p.i}</span>;
}
function AvatarStack({ ids, max=3 }){
  return <div className="sq-avatars">{ids.slice(0,max).map(id=> <Avatar key={id} id={id}/>)}</div>;
}
function Btn({ variant='primary', sm, disabled, busy, icon, children, className='', style }){
  return (
    <button className={'hm-btn hm-btn-'+variant+(sm?' is-sm':'')+(busy?' is-busy':'')+' '+className} disabled={disabled} style={style}>
      {busy ? <span className="v1-spin"></span> : (icon && <I name={icon} size={sm?18:20} wght={700}/>)}
      {children}
    </button>
  );
}
function Banner({ kind='error', icon, title, msg }){
  return (
    <div className={'v1-banner'+(kind==='neutral'?' is-neutral':'')}>
      <span className="v1-banner-ic"><I name={icon} size={17} wght={600}/></span>
      <div><div className="v1-banner-title">{title}</div>{msg && <div className="v1-banner-msg">{msg}</div>}</div>
    </div>
  );
}
function EmptyBlock({ icon, title, sub, children }){
  return (
    <div className="hm-empty">
      <div className="hm-empty-ic"><I name={icon} size={30} wght={500}/></div>
      <h3 className="hm-empty-title">{title}</h3>
      {sub && <p className="hm-empty-sub">{sub}</p>}
      {children && <div className="hm-empty-actions">{children}</div>}
    </div>
  );
}

/* ---------- sheet + toast ---------- */
function Sheet({ title, sub, children, foot }){
  return (
    <div className="sq-scrim">
      <div className="sq-sheet">
        <div className="sq-sheet-grip"></div>
        <div className="sq-sheet-head">
          <div style={{flex:1,minWidth:0,display:'grid',gap:6}}>
            <h3 className="sq-sheet-title">{title}</h3>
            {sub && <p className="sq-sheet-sub">{sub}</p>}
          </div>
          <button className="sq-sheet-close"><I name="close" size={20} wght={600}/></button>
        </div>
        {children && <div className="sq-sheet-body">{children}</div>}
        {foot && <div className="v1-sheet-foot">{foot}</div>}
      </div>
    </div>
  );
}
/* confirm sheets — destructive confirms are solid Signal Red */
const CONFIRM = {
  cancelRequest:{ title:'Cancel your request?', sub:'Elvin will no longer see it. You can request again later.', keep:'Keep request', go:'Cancel request' },
  leave:{ title:'Leave this game?', sub:'Your spot opens up for someone else. You can request again later.', keep:'Stay in', go:'Leave game' },
  remove:{ title:'Remove Rəşad from this game?', sub:'Rəşad loses the spot and cannot request again.', keep:'Keep', go:'Remove player' },
  cancelGame:{ title:'Cancel this game?', sub:'Everyone sees it as cancelled. This cannot be undone.', keep:'Keep game', go:'Cancel game' },
};
function ConfirmSheet({ kind }){
  const c = CONFIRM[kind];
  return <Sheet title={c.title} sub={c.sub} foot={<React.Fragment><Btn variant="outline">{c.keep}</Btn><Btn variant="danger">{c.go}</Btn></React.Fragment>}/>;
}
const TOASTS = {
  sent:['info','send','Request sent'], reqCancelled:['warning','close','Request cancelled'], left:['warning','logout','You left the game'],
  approved:['success','check','Player approved'], declined:['warning','block','Request declined'], removed:['error','person_remove','Player removed'],
  gameCancelled:['error','event_busy','Game cancelled'], created:['success','check','Game created'], error:['error','error','Something went wrong. Try again.'],
};
function Toast({ kind }){
  const [sem, icon, msg] = TOASTS[kind];
  return (
    <div className="sq-toast">
      <span className={'sq-toast-ic is-'+sem}><I name={icon} size={16} wght={600}/></span>
      <span className="sq-toast-msg">{msg}</span>
    </div>
  );
}

/* ---------- game card (Games list · Home open games · My games) ---------- */
function GameCard({ g, own, right, past }){
  const st = gameStatus(g);
  return (
    <button className={'sq-card is-interactive v1-card'+(past?' is-past':'')}>
      <div className="v1-card-top">
        <SportChip sport={g.sport}/>
        <div className="v1-card-head">
          <div className="v1-card-title">{g.title}</div>
          <div className="v1-card-when">{whenText(g)}</div>
        </div>
        <Badge kind={st}/>
      </div>
      <div className="v1-card-meta">
        <span className={'v1-meta'+(g.location?'':' is-unset')}><I name="location_on" size={15} wght={500}/>{g.location||'Location not set'}</span>
        <SkillTag level={g.skill} sm/>
      </div>
      <SpotsBar g={g}/>
      <div className="v1-card-foot">
        <div className="v1-going"><AvatarStack ids={g.roster}/><span className="v1-going-n"><b>{g.confirmed}</b> going</span></div>
        <div className="v1-badges">{right}{own && <Badge kind={own}/>}</div>
      </div>
    </button>
  );
}
/* compact row — Home Hosting / Playing */
function GameRow({ g, badges }){
  return (
    <button className="v1-row">
      <SportChip sport={g.sport}/>
      <div className="v1-row-body">
        <div className="v1-row-title">{g.title}</div>
        <div className="v1-row-sub">{whenText(g)}{g.location ? ' · '+g.location : ''}</div>
        <div className="v1-row-badges">{badges}</div>
      </div>
      <span className="v1-row-go"><I name="chevron_right" size={24} wght={500}/></span>
    </button>
  );
}
function SkeletonCard(){
  return (
    <div className="v1-skel">
      <div className="v1-skel-row">
        <span className="sq-skeleton" style={{width:44,height:44,borderRadius:12}}></span>
        <div className="v1-skel-col"><span className="sq-skeleton sq-skeleton-line" style={{width:'62%',height:14}}></span><span className="sq-skeleton sq-skeleton-line" style={{width:'44%'}}></span></div>
        <span className="sq-skeleton" style={{width:52,height:22,borderRadius:6}}></span>
      </div>
      <span className="sq-skeleton sq-skeleton-line" style={{width:'50%'}}></span>
      <span className="sq-skeleton" style={{width:'100%',height:6,borderRadius:99}}></span>
      <div className="v1-skel-row"><span className="sq-skeleton sq-skeleton-circle" style={{width:31,height:31}}></span><span className="sq-skeleton sq-skeleton-line" style={{width:70}}></span></div>
    </div>
  );
}

Object.assign(window, {
  SPORTS, SPORT_ORDER, LEVELS, LEVEL_DESC, lvOf, PEOPLE, GAMES, OWN, game,
  tint, avTint, timeText, whenText, spotsLeft, gameStatus, plural,
  AppFrame, Topbar, SectionHead, Badge, SportChip, SkillTag, SpotsBar, Avatar, AvatarStack, Btn, Banner, EmptyBlock,
  Sheet, ConfirmSheet, Toast, TOASTS, GameCard, GameRow, SkeletonCard,
});
})();
