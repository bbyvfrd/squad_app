// Port of Header (design/screens/core-loop/screens-home.jsx): the greeting and today in
// Baku. The board's Account button is the Profile tab now.
export function HomeHeader({ name, today }: { name: string; today: string }) {
  const firstName = name.trim().split(/\s+/)[0];
  return (
    <div className="v1-head">
      <div>
        <h1>{firstName ? `Hi, ${firstName}` : "Hi"}</h1>
        <p className="hm-sub">{today}</p>
      </div>
    </div>
  );
}
