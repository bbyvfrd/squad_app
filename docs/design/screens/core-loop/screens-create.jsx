/* IIFE-WRAPPED */
;(function(){
/* screens-create.jsx — Create game form.
   state: empty | filled | errors | submitting | failed */
const { MIcon:Ik, SPORTS, SPORT_ORDER, LEVELS, tint, AppFrame, Topbar, Btn, Banner } = window;

function Label({ children, req, opt }){
  return <label className="v1-label">{children}{req && <span className="req">*</span>}{opt && <span className="opt">· Optional</span>}</label>;
}
function Field({ label, req, opt, hint, error, children }){
  return (
    <div className="v1-field">
      <Label req={req} opt={opt}>{label}</Label>
      {children}
      {error && <div className="v1-hint is-error"><Ik name="error" size={15} wght={600}/>{error}</div>}
      {!error && hint && <div className="v1-hint">{hint}</div>}
    </div>
  );
}
function Input({ icon, value, ph, tail, focus, error, area }){
  return (
    <div className={'v1-input'+(area?' is-area':'')+(focus?' is-focus':'')+(error?' is-error':'')}>
      {icon && <Ik name={icon} size={20}/>}
      {value ? <span>{value}{focus && <span className="v1-caret"></span>}</span> : <span className="ph">{ph}</span>}
      {tail && <span className="tail"><Ik name={tail} size={20}/></span>}
    </div>
  );
}
function SportGrid({ sel }){
  return (
    <div className="v1-sportgrid">
      {SPORT_ORDER.map(k=>{ const S = SPORTS[k]; return (
        <button key={k} className={'v1-sporttile'+(sel===k?' is-sel':'')}>
          <span className="v1-sporttile-ic" style={tint(S.hue)}><Ik name={S.icon} size={20}/></span>
          <span className="v1-sporttile-nm">{S.name}</span>
        </button> ); })}
    </div>
  );
}
function Stepper({ value, error }){
  return (
    <div className="v1-stepper">
      <div className={'sq-stepper'+(error?' is-error':'')}>
        <button className={value<=0?'is-off':''}><Ik name="remove" size={20} wght={600}/></button>
        <span className="val">{value}</span>
        <button><Ik name="add" size={20} wght={600}/></button>
      </div>
      <span className="v1-stepper-cap">players, including you</span>
    </div>
  );
}
function Levels({ sel }){
  return (
    <div className="v1-levels">
      <button className={'sq-chip'+(sel==null?' is-active':'')}>All levels</button>
      {LEVELS.map(n=> <button key={n} className={'sq-chip'+(sel===n?' is-active':'')}>{n}</button>)}
    </div>
  );
}

function CreateGame({ state='empty' }){
  const filled = state!=='empty';
  const err = state==='errors';
  const busy = state==='submitting';
  const v = filled ? {
    sport:'football', title:'Tuesday Pickup', date:'Tue, 2 Jun 2026',
    start: err ? '18:00' : '19:30', end: err ? '17:30' : '21:00',
    cap: err ? 0 : 14, location:'Sahil Park', level:'Intermediate',
    notes:'Weekly 7-a-side on the turf. Astroturf boots only, bibs provided.',
  } : { sport:null, title:'', date:'', start:'', end:'', cap:10, location:'', level:null, notes:'' };
  return (
    <AppFrame>
      <Topbar title="Create game"/>
      {state==='failed' && <div className="v1-alert"><Banner icon="error" title="Something went wrong. Try again." msg="Your game was not saved. Nothing you entered is lost."/></div>}
      <div className={'v1-form'+(busy?' is-disabled':'')}>
        <Field label="Sport" req><SportGrid sel={v.sport}/></Field>
        <Field label="Title" req><Input value={v.title} ph="Name your game" focus={state==='empty'}/></Field>
        <Field label="Date" req><Input icon="event" value={v.date} ph="Pick a date" tail="expand_more"/></Field>
        <div className="v1-two">
          <Field label="Start time" req error={err ? 'Start time is in the past' : null}><Input icon="schedule" value={v.start} ph="Time" error={err}/></Field>
          <Field label="End time" opt error={err ? 'End time must be after the start' : null}><Input icon="schedule" value={v.end} ph="Time" error={err}/></Field>
        </div>
        <Field label="Capacity" req error={err ? 'At least 1 spot' : null}><Stepper value={v.cap} error={err}/></Field>
        <Field label="Location" opt><Input icon="location_on" value={v.location} ph="Where is it"/></Field>
        <Field label="Skill level" opt><Levels sel={v.level}/></Field>
        <Field label="Notes" opt><Input area value={v.notes} ph="Rules, what to bring, how to find the pitch"/></Field>
      </div>
      <div className="v1-formfoot">
        <Btn busy={busy} icon={busy?null:'add'}>{busy ? 'Creating' : 'Create game'}</Btn>
      </div>
    </AppFrame>
  );
}

Object.assign(window, { CreateGame });
})();
