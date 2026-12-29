const LATE_MS = 1000;

let going: Promise<void> | null = null;

// One step back in the browser's history, and when it is done. The browser answers a moment
// later, so a second tap meanwhile must not go back once more.
export function goBack(): Promise<void> {
  going ??= new Promise((done) => {
    const arrived = () => {
      clearTimeout(late);
      window.removeEventListener("popstate", arrived);
      going = null;
      done();
    };
    // with nothing to go back to there is no answer, and Back must not stay dead
    const late = setTimeout(arrived, LATE_MS);
    window.addEventListener("popstate", arrived);
    window.history.back();
  });
  return going;
}
