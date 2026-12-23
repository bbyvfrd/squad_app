/* IIFE-WRAPPED */
;(function(){
/* screens-toasts.jsx — toast spec board: every v1 toast, one look in both themes. */
const { Toast } = window;
const PLAYER = ['sent','reqCancelled','left'];
const ORGANIZER = ['approved','declined','removed','gameCancelled','created'];
function ToastBoard(){
  return (
    <div className="v1-toastboard">
      <div className="v1-toastboard-h">Player</div>
      {PLAYER.map(k=> <Toast key={k} kind={k}/>)}
      <div className="v1-toastboard-h">Organizer</div>
      {ORGANIZER.map(k=> <Toast key={k} kind={k}/>)}
      <div className="v1-toastboard-h">Failure</div>
      <Toast kind="error"/>
    </div>
  );
}
Object.assign(window, { ToastBoard });
})();
