import { newPage } from "./use-leave";

const SIGN_UP = /^\/(welcome|signup|signin|forgot|intent|venue\/setup)$/;
const LATE_MS = 1000;

// The part of the Navigation API used here. TypeScript doesn't know it yet, and neither does
// every browser.
type Entry = { index: number; url: string | null; sameDocument: boolean };
type Navigation = { currentEntry: Entry | null; entries(): Entry[] };

// How many places right before this one in the history are sign-up screens. 0 where the
// browser can't tell.
function screensBehind(): number {
  const { navigation } = window as { navigation?: Navigation };
  const here = navigation?.currentEntry;
  if (!navigation || !here) return 0;
  // going to another document would end this script before it is done
  const isSignUp = ({ url, sameDocument }: Entry) =>
    sameDocument && url !== null && SIGN_UP.test(new URL(url).pathname);
  const before = navigation.entries().slice(0, here.index).reverse();
  const other = before.findIndex((entry) => !isSignUp(entry));
  return other < 0 ? before.length : other;
}

// Opens a page instead of the whole sign-up, not only instead of the screen that shows: it goes
// back to where sign-up began first. Otherwise each Back would lead to one more of its screens.
export async function openInsteadOfSignUp(href: string): Promise<void> {
  const steps = screensBehind();
  if (steps > 0) {
    await new Promise<void>((arrived) => {
      window.addEventListener("popstate", () => arrived(), { once: true });
      setTimeout(arrived, LATE_MS); // never stay here because the browser didn't answer
      window.history.go(-steps);
    });
  }
  newPage.openInstead(href);
}
