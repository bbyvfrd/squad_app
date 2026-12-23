/* IIFE-WRAPPED */
;(function(){
/* screens-manage.jsx — Manage requests (organizer only). Tuesday Pickup.
   state: pending | none | full | busy | readonly */
const { MIcon:Im, PEOPLE, game, avTint, AppFrame, Topbar, SectionHead, Badge, SkillTag, SpotsBar, Btn, Banner, EmptyBlock, plural } = window;

const BASE = game('pickup');
const PENDING = [
  { id:'farid', level:'Intermediate', when:'Asked 2 h ago' },
  { id:'orxan', level:null, when:'Asked 5 h ago' },
  { id:'leyla', level:'Advanced', when:'Asked yesterday' },
];
const LEVEL_OF = { elvin:'Advanced', aydan:'Intermediate', nicat:'Amateur', emin:'Intermediate', resad:'Amateur', kenan:'Advanced', sebuhi:null, tural:'Intermediate', orxan:null, leyla:'Advanced', murad:'Amateur', farid:'Intermediate' };

function Summary({ g }){
  const full = g.confirmed >= g.capacity;
  return (
    <div className="v1-sumcard">
      <div className="v1-sumcard-top">
        <div>
          <div className="v1-sumcard-big">{g.confirmed} of {g.capacity}<small>confirmed</small></div>
          <div className="v1-sumcard-sub">{full ? 'No spots left' : plural(g.capacity-g.confirmed,'spot')+' left'}</div>
        </div>
        <Badge kind={full?'full':'open'} lg/>
      </div>
      <SpotsBar g={g}/>
    </div>
  );
}
function Request({ r, mode, dim }){
  const p = PEOPLE[r.id];
  return (
    <div className={'v1-req'+(dim?' is-dim':'')}>
      <div className="v1-req-head">
        <span className="v1-req-av" style={avTint(p.hue)}>{p.i}</span>
        <div className="v1-req-body">
          <div className="v1-req-name">{p.n}</div>
          <div className="v1-req-sub">{r.level ? <SkillTag level={r.level} sm/> : <span style={{color:'var(--fg-caption)'}}>No level set</span>}<span className="sep"></span>{r.when}</div>
        </div>
        {mode==='readonly' && <Badge kind="pending"/>}
      </div>
      {mode==='active' && <div className="v1-req-actions"><Btn variant="secondary" sm icon="check">Approve</Btn><Btn variant="outline" sm>Decline</Btn></div>}
      {mode==='busy' && <div className="v1-req-actions"><Btn variant="secondary" sm busy>Approving</Btn><Btn variant="outline" sm disabled>Decline</Btn></div>}
      {mode==='waiting' && <div className="v1-req-actions"><Btn variant="secondary" sm disabled>Approve</Btn><Btn variant="outline" sm disabled>Decline</Btn></div>}
      {mode==='full' && <React.Fragment><div className="v1-req-actions"><Btn variant="secondary" sm disabled>Approve</Btn><Btn variant="outline" sm>Decline</Btn></div><div className="v1-req-hint">Game is full</div></React.Fragment>}
    </div>
  );
}
function Confirmed({ id, g, readonly }){
  const p = PEOPLE[id], host = id===g.organizer;
  return (
    <div className="v1-conf">
      <span className="v1-req-av" style={avTint(p.hue)}>{p.i}</span>
      <div className="v1-req-body">
        <div className="v1-req-name">{p.n}</div>
        <div className="v1-req-sub">{host ? <span className="v1-host-role" style={{marginTop:0}}>Organizer</span> : (LEVEL_OF[id] ? <SkillTag level={LEVEL_OF[id]} sm/> : <span style={{color:'var(--fg-caption)'}}>No level set</span>)}</div>
      </div>
      {!host && !readonly && <Btn variant="danger-text" sm>Remove</Btn>}
    </div>
  );
}

function ManageRequests({ state='pending' }){
  const g = { ...BASE };
  if (state==='full'){ g.confirmed = 14; g.roster = [...BASE.roster,'murad','aydan','emin','tural','nicat','resad']; }
  if (state==='readonly') g.started = true;
  const pend = state==='none' ? [] : state==='full' ? PENDING.slice(0,2) : PENDING;
  const roster = [...new Set(g.roster)];
  return (
    <AppFrame>
      <Topbar title="Manage requests"/>
      <div className="v1-topbar-sub">{g.title} · {g.day} · {g.start}</div>
      {state==='readonly' && <div style={{marginBottom:14}}><Banner kind="neutral" icon="schedule" title="This game has started" msg="Requests are closed and the roster is final."/></div>}
      <Summary g={g}/>
      <SectionHead title={`Pending requests (${pend.length})`}/>
      {pend.length===0
        ? <EmptyBlock icon="inbox" title="No requests yet" sub="Players who request a spot appear here."/>
        : <div className="v1-rows">{pend.map((r,i)=>(
            <Request key={r.id} r={r}
              mode={state==='readonly' ? 'readonly' : state==='full' ? 'full' : state==='busy' ? (i===0?'busy':'waiting') : 'active'}
              dim={state==='busy' && i>0}/>
          ))}</div>}
      <SectionHead title={`Confirmed (${g.confirmed})`}/>
      <div className="v1-rows">{roster.map(id=> <Confirmed key={id} id={id} g={g} readonly={state==='readonly'}/>)}</div>
    </AppFrame>
  );
}

Object.assign(window, { ManageRequests });
})();
