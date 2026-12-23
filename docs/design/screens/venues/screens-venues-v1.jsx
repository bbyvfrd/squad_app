/* IIFE-WRAPPED */
;(function(){
/* screens-venues-v1.jsx: the v1 venues screens, player side and owner side.
   Built from v1-shared.jsx parts. Static and prop-driven, like the core loop screens. */
const { MIcon:I, SPORTS, SPORT_ORDER, LEVELS, game, tint, avTint, SectionHead, Badge, SkillTag, SpotsBar, SportChip,
  Btn, Banner, EmptyBlock, Toast, TOASTS, GameCard, PhoneFrame,
  IconCellular, IconWifi, IconBattery } = window;
const { useId } = React;

/* ---------- sample data: every venue, address and number is made up ---------- */
const CITIES = ['Baku','Ganja','Sumqayit','Mingachevir','Lankaran','Shaki','Yevlakh','Nakhchivan','Shirvan','Khirdalan'];
const VENUES = [
  { id:'breeze',  name:'Breeze Padel Club',   sports:['padel','tennis'],                city:'Baku',     address:'4 Seaview Lane, Sabail',      price:[60,'hour'] },
  { id:'caspian', name:'Caspian Sports Hall', sports:['basketball','volleyball','gym'], city:'Baku',     address:'21 Harbour Street, Nizami',   price:[55,'hour'] },
  { id:'genclik', name:'Gənclik Court',       sports:['basketball'],                    city:'Baku',     address:'8 Garden Road, Nərimanov',    price:[40,'hour'] },
  { id:'harbour', name:'Harbour Pool',        sports:['swimming'],                      city:'Sumqayit', address:'2 Pier Street',               price:[12,'visit'] },
  { id:'hill',    name:'Hilltop Tennis',      sports:['tennis'],                        city:'Ganja',    address:'15 Orchard Street',           price:[30,'hour'] },
  { id:'north',   name:'Northside Gym',       sports:['gym'],                           city:'Baku',     address:'33 Station Road, Binəqədi',   price:[10,'visit'] },
  { id:'river',   name:'Riverside Track',     sports:['running'],                       city:'Ganja',    address:'1 River Walk',                price:null },
  { id:'sahil',   name:'Sahil Park',          sports:['football','volleyball','running'], city:'Baku',   address:'12 Shore Street, Sabail',     price:[80,'hour'] },
  { id:'stone',   name:'Stonebridge Pitch',   sports:['football'],                      city:'Khirdalan',address:'7 Bridge Street',             price:[50,'hour'] },
  { id:'union',   name:'Union Sports Centre', sports:['football','basketball','volleyball','tennis'], city:'Baku', address:'90 Union Avenue, Xətai', price:[70,'hour'] },
];
const venue = id => VENUES.find(v=>v.id===id);
const SAHIL = { ...venue('sahil'), phone:'+994 00 555 01 01', updated:'28 May 2026',
  about:'Two outdoor turf pitches with lights, changing rooms and free parking. Bring your own ball. The gate is on the park side.' };
const sportNames = (v, max=3) => { const n = v.sports.slice(0,max).map(k=>SPORTS[k].name).join(', '); const more = v.sports.length-max; return more>0 ? `${n} +${more}` : n; };
const place = v => `${v.address}, ${v.city}`;

Object.assign(TOASTS, {
  venuePublished:['success','check','Venue published'], venueSaved:['success','check','Changes saved'], venueRemoved:['warning','delete','Venue removed'],
});

/* ---------- frame: the core loop frame with a third tab ---------- */
const TABS = [['home','Home'],['sports_soccer','Games'],['stadium','Venues']];
function Frame({ tab=null, flush=false, overlay=null, fixedH=null, toast=null, children }){
  return (
    <div className="hm-frame vv">
      <div className={'hm-screen'+(fixedH?' is-clip':'')} style={fixedH?{height:fixedH}:undefined}>
        <div className="hm-island"></div>
        <div className="hm-status"><div className="hm-time">9:41</div><div className="hm-stat-ic"><IconCellular/><IconWifi/><IconBattery/></div></div>
        <div className="hm-body"><div className={'v1-scroll'+(flush?' is-flush':'')}>{children}</div></div>
        {tab && (
          <nav className="hm-tabs" aria-label="Main">
            {TABS.map(([ic,name])=>{ const on = name===tab; return (
              <button key={name} className={'hm-tab'+(on?' is-active':'')} aria-current={on?'page':undefined}>
                <I name={ic} size={24} fill={on?1:0} wght={on?600:500}/><span className="hm-tab-name">{name}</span>
              </button> ); })}
          </nav>
        )}
        <div className="hm-home-ind"></div>
        {toast && <div className="v1-toastwrap is-low"><Toast kind={toast}/></div>}
        {overlay}
      </div>
    </div>
  );
}

/* top bar and sheet: the v1-shared look, with names on the icon buttons */
function Topbar({ title }){
  return <div className="v1-topbar"><button className="sq-iconbtn" style={{width:44,height:44}} aria-label="Back"><I name="arrow_back" size={22} wght={600}/></button><h1 className="v1-topbar-title">{title}</h1></div>;
}
function Sheet({ title, sub, children, foot }){
  return (
    <div className="sq-scrim"><div className="sq-sheet" role="dialog" aria-label={title}>
      <div className="sq-sheet-grip"></div>
      <div className="sq-sheet-head">
        <div style={{flex:1,minWidth:0,display:'grid',gap:6}}><h2 className="sq-sheet-title">{title}</h2>{sub && <p className="sq-sheet-sub">{sub}</p>}</div>
        <button className="sq-sheet-close" aria-label="Close"><I name="close" size={20} wght={600}/></button>
      </div>
      {children && <div className="sq-sheet-body">{children}</div>}
      {foot && <div className="v1-sheet-foot">{foot}</div>}
    </div></div>
  );
}

/* ---------- form parts ---------- */
function Field({ label, req, opt, hint, error, count, group, children }){
  const id = useId();
  const L = group ? 'span' : 'label';
  return (
    <div className="v1-field" role={group?'group':undefined} aria-labelledby={group?id+'l':undefined}>
      <div className="vv-labelrow">
        <L id={id+'l'} htmlFor={group?undefined:id} className="v1-label">{label}{req && <span className="req">*</span>}{opt && <span className="opt">· Optional</span>}</L>
        {count && <span className="v1-hint">{count}</span>}
      </div>
      {children(id)}
      {error ? <div className="v1-hint is-error"><I name="error" size={15} wght={600}/>{error}</div> : hint && <div className="v1-hint">{hint}</div>}
    </div>
  );
}
function TextBox({ id, icon, value='', ph, error, type='text', unit, clear, label }){
  return (
    <div className={'v1-input'+(error?' is-error':'')}>
      {icon && <I name={icon} size={20}/>}
      <input id={id} type={type} defaultValue={value} placeholder={ph} aria-label={label} aria-invalid={error?true:undefined} autoComplete="off"/>
      {unit && <span className="vv-unit">{unit}</span>}
      {clear && <button className="vv-clear" aria-label="Clear"><I name="close" size={20} wght={600}/></button>}
    </div>
  );
}
function SportGrid({ sel=[], multi }){
  return (
    <div className="v1-sportgrid">
      {SPORT_ORDER.map(k=>{ const S = SPORTS[k], on = sel.includes(k); return (
        <button key={k} className={'v1-sporttile'+(on?' is-sel':'')} aria-pressed={on}>
          {multi && on && <span className="vv-tick"><I name="check" size={13} wght={800}/></span>}
          <span className="v1-sporttile-ic" style={tint(S.hue)}><I name={S.icon} size={20}/></span>
          <span className="v1-sporttile-nm">{S.name}</span>
        </button> ); })}
    </div>
  );
}

/* ---------- venue pieces ---------- */
function Price({ price }){ return price ? <span className="vv-price">From <b>{price[0]} ₼</b> / {price[1]}</span> : null; }
function Cover({ v }){ const S = SPORTS[v.sports[0]]; return <span className="vv-cover" style={tint(S.hue)}><I name={S.icon} size={34} wght={500}/></span>; }
function CardInner({ v }){
  return (
    <React.Fragment>
      <Cover v={v}/>
      <span className="vv-body">
        <span className="vv-name">{v.name}</span>
        <span className="vv-addr">{place(v)}</span>
        <span className="vv-sports">{sportNames(v, 3)}</span>
        <Price price={v.price}/>
      </span>
    </React.Fragment>
  );
}
function NoBooking({ page, own }){
  return <p className={'vv-note'+(page?' is-page':'')}><I name="info" size={18} wght={500}/><span>SQUAD doesn't book venues. {own ? 'Arrange it with the venue directly.' : 'The organizer arranges it with the venue directly.'}</span></p>;
}

/* ════════ PLAYER · Venues tab ════════ */
function Chips({ sport=null }){
  return (
    <div className="v1-chips">
      <button className={'sq-chip'+(sport?'':' is-active')} aria-pressed={!sport}>All</button>
      {SPORT_ORDER.map(k=><button key={k} className={'sq-chip'+(sport===k?' is-active':'')} aria-pressed={sport===k}><I name={SPORTS[k].icon} size={18} wght={500}/>{SPORTS[k].name}</button>)}
    </div>
  );
}
function CitySheet({ sel }){
  const opt = (c, wide) => <button key={c} className={'vv-cityopt'+(wide?' is-wide':'')+(sel===c?' is-sel':'')} aria-pressed={sel===c}>{c}{sel===c && <I name="check" size={20} wght={700}/>}</button>;
  return <Sheet title="City"><div className="vv-cities">{opt('All cities', true)}{CITIES.map(c=>opt(c))}</div></Sheet>;
}
function VenueSkeleton(){
  return (
    <div className="vv-card" style={{cursor:'default'}}>
      <span className="sq-skeleton" style={{width:76,height:76,borderRadius:12,flex:'0 0 auto'}}></span>
      <span className="vv-body" style={{gap:10,justifyContent:'center'}}>
        <span className="sq-skeleton sq-skeleton-line" style={{width:'58%',height:15}}></span>
        <span className="sq-skeleton sq-skeleton-line" style={{width:'82%'}}></span>
        <span className="sq-skeleton sq-skeleton-line" style={{width:'40%'}}></span>
      </span>
    </div>
  );
}
function VenuesTab({ state='list', sport=null, city='All cities', q='', sheet=false }){
  let list = VENUES;
  if (sport) list = list.filter(v=>v.sports.includes(sport));
  if (city!=='All cities') list = list.filter(v=>v.city===city);
  if (q) list = list.filter(v=>(v.name+v.address).toLowerCase().replace(/ə/g,'e').includes(q));
  return (
    <Frame tab="Venues" fixedH={sheet?900:null} overlay={sheet ? <CitySheet sel={city}/> : null}>
      <div className="v1-head">
        <h1>Venues</h1>
        <button className="vv-city" aria-label={'City: '+city}><I name="location_on" size={18} wght={500}/>{city}<I name="expand_more" size={18} wght={600}/></button>
      </div>
      <div className="vv-search"><TextBox icon="search" value={q} ph="Search by name or address" label="Search venues" clear={!!q}/></div>
      <Chips sport={sport}/>
      {state==='list' && <React.Fragment>
        <div className="v1-listhead"><span className="v1-listhead-title">{list.length} {list.length===1?'venue':'venues'}</span><span className="v1-listhead-count">A to Z</span></div>
        <div className="v1-list">{list.map(v=><button key={v.id} className="vv-card"><CardInner v={v}/></button>)}</div>
      </React.Fragment>}
      {state==='loading' && <React.Fragment>
        <div className="v1-listhead"><span className="sq-skeleton sq-skeleton-line" style={{width:90,height:16}}></span></div>
        <div className="v1-list">{[1,2,3,4].map(i=><VenueSkeleton key={i}/>)}</div>
      </React.Fragment>}
      {state==='nomatch' && <EmptyBlock icon="search_off" title="No venues match" sub="Try another sport or city, or a shorter search."><Btn variant="outline">Clear filters</Btn></EmptyBlock>}
      {state==='error' && <EmptyBlock icon="cloud_off" title="Venues didn't load" sub="Check your connection, then try again."><Btn variant="outline" icon="refresh">Try again</Btn></EmptyBlock>}
    </Frame>
  );
}

/* ════════ PLAYER · venue page (also the owner's preview) ════════ */
function VenueHero({ v }){
  const [first, ...rest] = v.sports;
  return (
    <div className="vv-hero" style={{background:tint(SPORTS[first].hue).background}}>
      <div><button className="sq-iconbtn" aria-label="Back"><I name="arrow_back" size={22} wght={600}/></button></div>
      <div className="vv-hero-glyphs">
        <span className="vv-glyph" style={avTint(SPORTS[first].hue)}><I name={SPORTS[first].icon} size={44} wght={500}/></span>
        {rest.slice(0,3).map(k=><span key={k} className="vv-glyph is-sm" style={avTint(SPORTS[k].hue)}><I name={SPORTS[k].icon} size={26} wght={500}/></span>)}
      </div>
    </div>
  );
}
function InfoRow({ icon, title, sub, href, go }){
  const C = href ? 'a' : go ? 'button' : 'div';
  return (
    <C className="v1-infocard" href={href}>
      <span className="v1-info-ic"><I name={icon} size={22} wght={500}/></span>
      <span className="v1-info-body" style={{display:'block'}}><span className="v1-info-title" style={{display:'block'}}>{title}</span>{sub && <span className="v1-info-sub" style={{display:'block'}}>{sub}</span>}</span>
      {(href||go) && <span className="v1-row-go"><I name={href?'call':'chevron_right'} size={href?22:24} wght={500}/></span>}
    </C>
  );
}
function VenuePage({ bare=false, preview=false }){
  const v = bare ? { ...venue('river'), phone:'+994 00 555 01 07', updated:'2 Mar 2026' } : SAHIL;
  return (
    <Frame flush>
      {preview && <div className="vv-previewbar"><I name="visibility" size={20} wght={500}/><span><b>Preview.</b> This is what players see.</span></div>}
      <VenueHero v={v}/>
      <div className="v1-titleblock">
        <h1 className="v1-title">{v.name}</h1>
        <div className="vv-tags">{v.sports.map(k=><span key={k} className="vv-tag" style={{background:tint(SPORTS[k].hue).background}}><I name={SPORTS[k].icon} size={16} wght={500} style={{color:tint(SPORTS[k].hue).color}}/>{SPORTS[k].name}</span>)}</div>
      </div>
      <div className="v1-info">
        <InfoRow icon="location_on" title={v.address} sub={v.city}/>
        <InfoRow icon="smartphone" title={v.phone} sub="Call the venue" href="tel:+994005550101"/>
        {v.price && <InfoRow icon="payments" title={`From ${v.price[0]} ₼ / ${v.price[1]}`} sub="Check the price with the venue"/>}
      </div>
      <NoBooking page/>
      {v.about && <React.Fragment><SectionHead title="About this venue"/><div className="gd-about" style={{marginTop:0}}><p>{v.about}</p></div></React.Fragment>}
      <SectionHead title="Open games here"/>
      {preview ? <p className="vv-quiet">Open games at your venue appear here.</p>
        : bare ? <p className="vv-quiet">No open games here yet. Be the first to get one going.</p>
        : <div className="vv-games"><GameCard g={game('pickup')}/><GameCard g={game('fives')}/></div>}
      <p className="vv-updated">Updated {preview ? 'today' : v.updated}</p>
      <div className="v1-action">
        {preview
          ? <div className="vv-two"><Btn variant="outline">Edit</Btn><Btn>Publish venue</Btn></div>
          : <Btn icon="add">Create game here</Btn>}
      </div>
    </Frame>
  );
}
function VenueGone(){
  return <Frame flush><Topbar title="Venue"/><div style={{padding:'10px 22px 0'}}><EmptyBlock icon="stadium" title="This venue is not available" sub="Its owner may have removed it."><Btn variant="outline">Browse venues</Btn></EmptyBlock></div></Frame>;
}

/* ════════ PLAYER · location in Create game ════════ */
function LocationField({ state }){
  return (
    <Field label="Location" opt group error={state==='gone' && 'That venue was removed. Pick another or type a place.'}>{()=>
      state==='unset' || state==='gone' ? (
        <button className="vv-pick"><span className="vv-plainic"><I name="location_on" size={22} wght={500}/></span><span className="vv-body"><span className="vv-name">Add a location</span><span className="vv-addr">Pick a venue or type any place</span></span><I name="chevron_right" size={24} wght={500}/></button>
      ) : (
        <React.Fragment>
          <div className="vv-pick" style={{cursor:'default'}}>
            {state==='venue' ? <SportChip sport="football"/> : <span className="vv-plainic"><I name="location_on" size={22} wght={500}/></span>}
            <span className="vv-body"><span className="vv-name">{state==='venue'?'Sahil Park':'School yard on Garden Road'}</span><span className="vv-addr">{state==='venue'?place(SAHIL):'Typed by you'}</span></span>
            <button className="vv-clear" style={{margin:0,width:44,height:44}} aria-label="Remove location"><I name="close" size={20} wght={600}/></button>
          </div>
          {state==='venue' && <NoBooking own/>}
        </React.Fragment>
      )}
    </Field>
  );
}
function CreateGame({ loc='unset', sheet=null }){
  return (
    <Frame flush fixedH={sheet?900:null} overlay={sheet ? <PickerSheet state={sheet}/> : null}>
      <Topbar title="Create game"/>
      <div className="v1-form">
        <Field label="Sport" req group>{()=><SportGrid sel={['football']}/>}</Field>
        <Field label="Title" req>{id=><TextBox id={id} value="Tuesday Pickup"/>}</Field>
        <Field label="Date" req>{id=><TextBox id={id} icon="event" value="Tue, 2 Jun 2026"/>}</Field>
        <div className="v1-two">
          <Field label="Start time" req>{id=><TextBox id={id} icon="schedule" value="19:30"/>}</Field>
          <Field label="End time" opt>{id=><TextBox id={id} icon="schedule" value="21:00"/>}</Field>
        </div>
        <Field label="Capacity" req group>{()=><div className="v1-stepper"><div className="sq-stepper"><button aria-label="Fewer players"><I name="remove" size={20} wght={600}/></button><span className="val">14</span><button aria-label="More players"><I name="add" size={20} wght={600}/></button></div><span className="v1-stepper-cap">players, including you</span></div>}</Field>
        <LocationField state={loc}/>
        <Field label="Skill level" opt group>{()=><div className="v1-levels"><button className="sq-chip is-active" aria-pressed="true">All levels</button>{LEVELS.map(n=><button key={n} className="sq-chip" aria-pressed="false">{n}</button>)}</div>}</Field>
        <Field label="Notes" opt>{id=><div className="v1-input is-area"><textarea id={id} rows="3" placeholder="Rules, what to bring, how to find the pitch"></textarea></div>}</Field>
      </div>
      <div className="v1-formfoot"><Btn icon="add">Create game</Btn></div>
    </Frame>
  );
}
function PickRow({ v }){
  return <button className="vv-pick"><SportChip sport={v.sports[0]}/><span className="vv-body"><span className="vv-name">{v.name}</span><span className="vv-addr">{place(v)}</span><Price price={v.price}/></span></button>;
}
function UseTyped({ text }){
  return <button className="vv-pick"><span className="vv-plainic"><I name="edit" size={22} wght={500}/></span><span className="vv-body"><span className="vv-name">Use "{text}"</span><span className="vv-addr">As typed, not a listed venue</span></span></button>;
}
function PickerSheet({ state }){
  const q = state==='search' ? 'sah' : state==='nomatch' ? 'School yard on Garden Road' : '';
  return (
    <Sheet title="Location" sub="SQUAD doesn't book venues. Arrange it with the venue directly.">
      <TextBox icon="search" value={q} ph="Search venues or type a place" label="Search venues or type a place" clear={!!q}/>
      <div className="vv-sheetlist">
        {state==='browse' && <React.Fragment>
          <div className="vv-group">Football venues</div>
          {['sahil','stone','union'].map(id=><PickRow key={id} v={venue(id)}/>)}
          <div className="vv-group">Other venues</div>
          {['breeze','caspian'].map(id=><PickRow key={id} v={venue(id)}/>)}
        </React.Fragment>}
        {state==='search' && <React.Fragment><PickRow v={venue('sahil')}/><UseTyped text="sah"/></React.Fragment>}
        {state==='nomatch' && <React.Fragment><UseTyped text={q}/><p className="vv-note">No listed venue matches.</p></React.Fragment>}
      </div>
    </Sheet>
  );
}

/* ════════ PLAYER · the venue on a game ════════ */
function GameWithVenue({ removed }){
  const g = game('pickup'), S = SPORTS.football;
  return (
    <Frame flush>
      <div className="v1-hero" style={{background:tint(S.hue).background}}>
        <div className="v1-hero-top"><button className="sq-iconbtn" aria-label="Back"><I name="arrow_back" size={22} wght={600}/></button><Badge kind="open" lg/></div>
        <div className="v1-hero-bottom"><span className="v1-hero-glyph" style={avTint(S.hue)}><I name={S.icon} size={44} wght={500}/></span><span className="v1-hero-kicker">{S.name}</span></div>
      </div>
      <div className="v1-titleblock"><h1 className="v1-title">{g.title}</h1><SkillTag level={g.skill}/></div>
      <div className="v1-info">
        <InfoRow icon="event" title={g.dayLong} sub="19:30 to 21:00"/>
        <InfoRow icon={removed?'location_on':'stadium'} title="Sahil Park" sub={place(SAHIL)} go={!removed}/>
      </div>
      <SectionHead title="Who's going"/>
      <div className="v1-roster"><SpotsBar g={g}/></div>
      <div className="v1-action"><Btn>Request spot</Btn></div>
    </Frame>
  );
}

/* ════════ OWNER · the button on "How will you use SQUAD?" ════════
   The screen as built. Only the venue row changes: its second line and its arrow. */
function Intent(){
  const group = (label, items, on) => (
    <div className="chip-group"><div className="chip-grouplabel">{label}</div><div className="chip-wrap">{items.map((t,i)=><button key={t} className={'chip'+(i<on?' is-on':'')} aria-pressed={i<on}>{i<on && <I name="check" size={15} wght={700}/>}{t}</button>)}</div></div>
  );
  return (
    <div className="vv"><PhoneFrame tint="dark"><div className="vv-setup" style={{padding:'62px 24px 28px'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:18}}>
        <button className="au-icon-btn au-icon-btn-light" aria-label="Back"><I name="arrow_back" size={22} wght={500}/></button><button className="chip-skip">Skip</button>
      </div>
      <h1 style={{fontSize:29,marginBottom:5}}>How will you use <span style={{color:'var(--accent-text)'}}>SQUAD?</span></h1>
      <p className="vv-setup-sub" style={{fontSize:14,marginBottom:20}}>Pick anything that fits to tailor your home, or skip for now.</p>
      {group("What you're here for",['Organize games','Join pickup games','Find players for my games','Find a regular squad','Meet new people'],2)}
      {group('Your pace',['Play weekly','Casual kickabouts','Competitive matches'],1)}
      {group('Sports',['Soccer','Futsal','Basketball','Tennis','Padel'],1)}
      <div style={{flex:1,minHeight:10}}></div>
      <button className="role-vendor" style={{marginBottom:14}}>
        <span className="rv-ic"><I name="stadium" size={24} wght={500}/></span>
        <span className="rv-txt"><span className="rv-name" style={{display:'block'}}>Own or run a venue?</span><span className="rv-sub" style={{display:'block'}}>Set up a venue account and list it</span></span>
        <span className="rv-go"><I name="chevron_right" size={24} wght={500}/></span>
      </button>
      <button className="au-btn au-btn-primary is-clay">Continue <I name="arrow_forward" size={20} wght={600}/></button>
    </div></PhoneFrame></div>
  );
}

/* ════════ OWNER · setup ════════ */
function Setup({ errors }){
  return (
    <div className="vv">
      <PhoneFrame tint="dark">
        <div className="vv-setup">
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:26}}>
            <button className="au-icon-btn au-icon-btn-light" aria-label="Back"><I name="arrow_back" size={22} wght={500}/></button>
            <div className="au-pager au-pager-light" aria-hidden="true"><i className="on"></i><i></i></div>
          </div>
          <h1>Set up your venue account</h1>
          <p className="vv-setup-sub">Two details, then you add your first venue.</p>
          <div className="v1-form">
            <Field label="Business name" req error={errors && 'Enter your business name'}>{id=><TextBox id={id} icon="storefront" value={errors?'':'Sahil Sports'} ph="Your business" error={errors}/>}</Field>
            <Field label="Phone" req error={errors && 'Enter a phone number'} hint="We fill it in on your listings. You can change it on each one.">{id=><TextBox id={id} icon="call" type="tel" value={errors?'abc':'+994 00 555 01 01'} ph="+994" error={errors}/>}</Field>
          </div>
          <div style={{flex:1,minHeight:16}}></div>
          <p className="vv-note" style={{marginBottom:18}}><I name="info" size={18} wght={500}/><span>This account manages venues only. To play or organize games, sign up with another email.</span></p>
          <button className="au-btn au-btn-primary is-clay">Continue <I name="arrow_forward" size={20} wght={600}/></button>
        </div>
      </PhoneFrame>
    </div>
  );
}

/* ════════ OWNER · dashboard ════════ */
function OwnerCard({ v }){
  return (
    <div className="vv-own">
      <div className="vv-card"><CardInner v={v}/></div>
      <div className="vv-own-actions"><Btn variant="outline" sm icon="visibility">Preview</Btn><Btn variant="outline" sm icon="edit">Edit</Btn></div>
    </div>
  );
}
function OwnerAccount({ theme }){
  return (
    <Sheet title="Account" sub="Sahil Sports · sahil@example.com">
      <div className="v1-opt">
        <span className="v1-opt-ic"><I name={theme==='dark'?'dark_mode':'light_mode'} size={20}/></span><span className="v1-opt-title">Theme</span>
        <div className="sq-segment"><button className={theme==='dark'?'':'is-active'}>Light</button><button className={theme==='dark'?'is-active':''}>Dark</button></div>
      </div>
      <button className="v1-opt is-danger" style={{border:'none',cursor:'pointer',textAlign:'left'}}><span className="v1-opt-ic"><I name="logout" size={20}/></span><span className="v1-opt-title">Sign out</span></button>
    </Sheet>
  );
}
function Dashboard({ state='list', theme='light', toast=null }){
  const list = state==='limit' ? VENUES : [venue('sahil'), venue('stone')];
  const sheet = state==='account';
  return (
    <Frame fixedH={sheet?900:null} overlay={sheet ? <OwnerAccount theme={theme}/> : null} toast={toast}>
      <div className="v1-head">
        <div><h1>Your venues</h1><p className="hm-sub">Sahil Sports</p></div>
        <button className="sq-iconbtn" style={{width:44,height:44,borderRadius:'50%'}} aria-label="Account"><I name="person" size={22} wght={500}/></button>
      </div>
      {state==='empty' ? (
        <EmptyBlock icon="stadium" title="No venues yet" sub="Add one so players can find it."><Btn icon="add">Add venue</Btn></EmptyBlock>
      ) : (
        <React.Fragment>
          {state==='limit'
            ? <div style={{marginBottom:18}}><Banner kind="neutral" icon="info" title="You have 10 venues, the most you can list" msg="Remove one to add another."/></div>
            : <div style={{marginBottom:18}}><Btn icon="add">Add venue</Btn></div>}
          <div className="v1-listhead"><span className="v1-listhead-title">{list.length} of 10 venues</span></div>
          <div className="v1-list">{list.map(v=><OwnerCard key={v.id} v={v}/>)}</div>
        </React.Fragment>
      )}
    </Frame>
  );
}

/* ════════ OWNER · listing form ════════ */
function ListingForm({ state='empty', edit=false }){
  const e = state==='errors', full = state==='filled' || state==='failed' || edit;
  const confirm = state==='remove';
  return (
    <Frame flush fixedH={confirm?900:null} overlay={confirm ? (
      <Sheet title="Remove Sahil Park?" sub="Players can't find it any more. Games already planned here keep its name and address. This cannot be undone."
        foot={<React.Fragment><Btn variant="outline">Keep venue</Btn><Btn variant="danger">Remove venue</Btn></React.Fragment>}/>
    ) : null}>
      <Topbar title={edit?'Edit venue':'Add venue'}/>
      {state==='failed' && <div className="v1-alert"><Banner icon="error" title="Something went wrong. Try again." msg="Your venue was not saved. Nothing you entered is lost."/></div>}
      <div className="v1-form">
        <Field label="Name" req error={e && 'Name your venue'}>{id=><TextBox id={id} value={full?'Sahil Park':''} ph="As players know it" error={e}/>}</Field>
        <Field label="Sports" req group error={e && 'Choose at least one sport'} hint="Choose every sport people can play here.">{()=><SportGrid multi sel={full?SAHIL.sports:[]}/>}</Field>
        <Field label="City" req error={e && 'Choose a city'}>{id=>(
          <div className={'v1-input'+(e?' is-error':'')}><I name="location_city" size={20}/>
            <select id={id} defaultValue={full?'Baku':''} className={full?'':'is-unset'}><option value="" disabled>Choose a city</option>{CITIES.map(c=><option key={c}>{c}</option>)}</select>
            <I name="expand_more" size={20}/></div>)}</Field>
        <Field label="Address" req error={e && 'Enter the address'} hint="Street, number and area.">{id=><TextBox id={id} icon="location_on" value={full?SAHIL.address:''} ph="Where is it" error={e}/>}</Field>
        <Field label="Phone" req hint="Players see this number and call it.">{id=><TextBox id={id} icon="call" type="tel" value={SAHIL.phone}/>}</Field>
        <Field label="Price from" opt group error={e && 'Enter a whole number, or leave it empty'} hint="Your lowest price. Players check the exact price with you.">{()=>(
          <div className="vv-price-row"><TextBox label="Price in manat" value={full?'80':e?'12.5':''} ph="0" unit="₼" error={e}/>
            <div className="v1-seg"><button className="is-active" aria-pressed="true">Per hour</button><button aria-pressed="false">Per visit</button></div></div>)}</Field>
        <Field label="Description" opt count={(full?SAHIL.about.length:0)+' / 1000'}>{id=><div className="v1-input is-area"><textarea id={id} rows={full?5:3} defaultValue={full?SAHIL.about:''} placeholder="Surface, changing rooms, parking, how to get in"></textarea></div>}</Field>
      </div>
      <div className="vv-formfoot">
        <Btn>{edit?'Save changes':'Publish venue'}</Btn>
        <Btn variant="outline" icon="visibility">Preview</Btn>
        {edit && <Btn variant="danger-text" icon="delete">Remove venue</Btn>}
      </div>
    </Frame>
  );
}
function VenueToasts(){ return <div className="v1-toastboard vv">{['venuePublished','venueSaved','venueRemoved'].map(k=><Toast key={k} kind={k}/>)}</div>; }

/* ---------- boards: [id, label, light, dark?] ---------- */
const SECTIONS = [
  { id:'vv-tab', title:'Venues tab', sub:'Third tab. One list, A to Z, with a sport filter, a city filter and search. No ratings, distance or photos.', boards:[
    ['tab-list','50 · Venues',<VenuesTab/>], ['tab-sport','50 · Venues · Football in Baku',<VenuesTab sport="football" city="Baku"/>],
    ['tab-search','50 · Venues · Search',<VenuesTab q="genclik"/>], ['tab-loading','50 · Venues · Loading',<VenuesTab state="loading"/>],
    ['tab-none','50 · Venues · No match',<VenuesTab state="nomatch" sport="padel" city="Ganja"/>], ['tab-error','50 · Venues · Error',<VenuesTab state="error"/>],
    ['tab-city','51 · City filter',<VenuesTab sheet/>] ]},
  { id:'vv-page', title:'Venue page', sub:'Read only. Tap the phone number to call. Create game here fills in the venue.', boards:[
    ['page-full','52 · Venue page',<VenuePage/>], ['page-bare','52 · Venue page · No price, no games',<VenuePage bare/>], ['page-gone','52 · Venue page · Not available',<VenueGone/>] ]},
  { id:'vv-create', title:'Venue in Create game', sub:'Location stays optional. One sheet both searches venues and accepts any typed place.', boards:[
    ['loc-unset','53 · Create game · No location',<CreateGame/>], ['loc-venue','53 · Create game · Venue picked',<CreateGame loc="venue"/>], ['loc-typed','53 · Create game · Typed place',<CreateGame loc="typed"/>], ['loc-gone','53 · Create game · Venue removed meanwhile',<CreateGame loc="gone"/>],
    ['pick-browse','54 · Location sheet',<CreateGame sheet="browse"/>], ['pick-search','54 · Location sheet · Search',<CreateGame sheet="search"/>], ['pick-none','54 · Location sheet · No match',<CreateGame sheet="nomatch"/>] ]},
  { id:'vv-game', title:'Venue on a game', sub:'A listed venue opens its page. After it is removed, the saved name and address stay as plain text.', boards:[
    ['game-live','55 · Game · Listed venue',<GameWithVenue/>], ['game-removed','55 · Game · Venue removed',<GameWithVenue removed/>] ]},
  { id:'vv-setup', title:'Becoming a venue owner', sub:'The "Own or run a venue?" button stays where it is and opens setup. Its second line no longer mentions a separate app.', boards:[
    ['own-intent','60 · How will you use SQUAD?',<Intent/>], ['own-setup','61 · Venue setup',<Setup/>], ['own-setup-err','61 · Venue setup · Errors',<Setup errors/>] ]},
  { id:'vv-dash', title:'Owner dashboard', sub:'Home for venue accounts. Up to 10 listings.', boards:[
    ['dash-list','62 · Your venues',<Dashboard/>], ['dash-empty','62 · Your venues · First visit',<Dashboard state="empty"/>], ['dash-limit','62 · Your venues · Limit reached',<Dashboard state="limit"/>],
    ['dash-account','62 · Your venues · Account sheet',<Dashboard state="account"/>,<Dashboard state="account" theme="dark"/>] ]},
  { id:'vv-form', title:'Add, preview and edit a venue', sub:'Goes live on Publish. Preview is optional.', boards:[
    ['form-empty','63 · Add venue · Empty',<ListingForm/>], ['form-filled','63 · Add venue · Filled',<ListingForm state="filled"/>], ['form-errors','63 · Add venue · Errors',<ListingForm state="errors"/>],
    ['form-failed','63 · Add venue · Save failed',<ListingForm state="failed"/>], ['form-preview','64 · Preview',<VenuePage preview/>],
    ['form-edit','65 · Edit venue',<ListingForm edit/>], ['form-remove','65 · Edit venue · Remove',<ListingForm edit state="remove"/>],
    ['form-toast','66 · Venue published',<Dashboard toast="venuePublished"/>], ['form-toasts','66 · Toasts',<VenueToasts/>] ]},
];
Object.assign(window, { VENUE_SECTIONS:SECTIONS });
})();
