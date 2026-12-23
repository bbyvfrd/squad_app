/* IIFE-WRAPPED */
;(function(){
/* screens-onboarding.jsx — First-run intro. Three edge-to-edge 3D stages
   (onboarding-3d.js) over the signage headline block. Defines B_Onb1..3. */
const { PhoneFrame:PFo, IconArrowRight:ArrowO, MIcon:MIconO } = window;

/* tags: one chip per scene phase; the chip resizes to the label on show */
function Stage({ scene, tags }){
  const host = React.useRef(null), row = React.useRef(null);
  const [n, setN] = React.useState(0), [w, setW] = React.useState(null);
  React.useEffect(()=> window.SquadStage ? window.SquadStage.mount(host.current, scene, setN) : undefined, [scene]);
  const now = tags[n] ? n : 0;
  React.useLayoutEffect(()=>{
    const fit = ()=>{ const el = row.current && row.current.children[now]; if(el) setW(el.offsetWidth); };
    fit(); if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }, [now]);
  return (
    <div className={'ob-stage ob-'+scene} ref={host}>
      <div className="ob-tag" ref={row} style={w ? { width:w } : undefined}>
        {tags.map(([icon, text], i)=>(
          <span key={i} className={'ob-tag-item'+(i===now?' is-on':'')} aria-hidden={i!==now}><MIconO name={icon} size={15} wght={600}/>{text}</span>
        ))}
      </div>
    </div>
  );
}

function Pager({ active }){
  return <div className="au-pager au-pager-light">{[0,1,2].map(i=> <i key={i} className={i===active?'on':''}></i>)}</div>;
}

function Slide({ step, scene, tags, eyebrow, title, sub, last=false }){
  return (
    <div className={'ob ob-is-'+scene}>
      <PFo tint="dark">
        <div className="ob-screen">
          <Stage scene={scene} tags={tags}/>
          <div className="ob-head">
            <span className="ob-mark"><img className="ob-mark-jet" src="assets/mark_jet.png" width="30" alt="SQUAD"/><img className="ob-mark-linen" src="assets/mark_linen.png" width="30" alt="SQUAD"/></span>
            {!last && <button className="ob-skip">Skip</button>}
          </div>
          <div className="wl-copy">
            <div className="wl-eyebrow">{eyebrow}</div>
            <h1 className="wl-title">{title}</h1>
            <p className="wl-sub">{sub}</p>
          </div>
          <div className="wl-spacer"></div>
          {last ? (
            <div className="wl-end">
              <Pager active={2}/>
              <button className="au-btn au-btn-primary is-clay">Get started <ArrowO/></button>
              <div className="au-foot au-foot-light">Already have an account? <a className="au-link">Log in</a></div>
            </div>
          ) : (
            <div className="wl-nav">
              <Pager active={step-1}/>
              <button className="au-next is-clay" aria-label="Next"><ArrowO/></button>
            </div>
          )}
        </div>
      </PFo>
    </div>
  );
}

const SOCCER='sports_soccer', HOOPS='sports_basketball', TENNIS='sports_tennis', VOLLEY='sports_volleyball';
const FIND=[[SOCCER,'Football · 0.8 km'],[HOOPS,'Basketball · 1.2 km'],[TENNIS,'Tennis · 1.5 km'],[VOLLEY,'Volleyball · 2.1 km']];
const JOIN=[['group','9 / 10 spots filled'],['group','10 / 10 spots filled']];
const RUN=[['lock_open','Filling · Tue 20:00'],['lock','Locked · Tue 20:00']];

function Onb1(){
  return <Slide step={1} scene="planet" tags={FIND}
    eyebrow="01 · Discover" title={<span>Find games <em>near you</em></span>}
    sub="Open pickup games across Baku, with time, format and skill level up front."/>;
}
function Onb2(){
  return <Slide step={2} scene="locker" tags={JOIN}
    eyebrow="02 · Join" title={<span>Claim your spot in <em>one tap</em></span>}
    sub="Reserve a place, see who else is playing, and get a reminder before kickoff."/>;
}
function Onb3(){
  return <Slide step={3} last={true} scene="weekly" tags={RUN}
    eyebrow="03 · Organize" title={<span>Run a squad that <em>shows up</em></span>}
    sub="Create games, lock your roster, and keep your regulars coming back every week."/>;
}
Object.assign(window, { B_Onb1:Onb1, B_Onb2:Onb2, B_Onb3:Onb3 });
})();
