// The screen of the cold start (artboard 01, `B_Boot`): a centered stacked logo with the clay
// drop-shadow, an indeterminate `.boot-mat` shuttle, and the "Warming up the pitch" eyebrow.
export function BootSplash() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: "100dvh",
        alignItems: "center",
      }}
    >
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="boot-mark">
          <img className="boot-clay" src="/auth/logo_stacked.png" width={156} alt="SQUAD" />
        </div>
      </div>
      <div
        style={{
          paddingBottom: 92,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
        }}
      >
        <div className="boot-mat" />
        <div className="au-eyebrow" style={{ color: "var(--steel-400)" }}>
          Warming up the pitch
        </div>
      </div>
    </div>
  );
}
