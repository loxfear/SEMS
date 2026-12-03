// The size of the 3D view: the #game element's, so everything that draws into or picks from the canvas
// measures the same box the canvas is drawn in.
const el = () => document.getElementById('game');
export const vw = () => el()?.clientWidth || innerWidth;
export const vh = () => el()?.clientHeight || innerHeight;

// iPhone home-screen app (iOS 26): in portrait, iOS keeps the page out of the strip at the bottom of the
// screen (behind the home bar), though the app's window does reach it. So only the 3D view is stretched to
// the screen's full height (html.app #game in style.css); the buttons stay in the page area iOS hands us,
// taps on the 3D view are measured from where the canvas really is (main.js castFrom), and if iOS scrolls
// the page to show the stretched part, it's put straight back. If iOS clips it, the strip just stays dark.
const isApp = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
function fitApp() {
  const land = matchMedia('(orientation: landscape)').matches;
  const s = land ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
  document.documentElement.style.setProperty('--app-h', Math.max(innerHeight, s) + 'px');
}
if (isApp) {
  const html = document.documentElement;
  html.classList.add('app');
  fitApp();
  const unscroll = () => { if (scrollY || document.scrollingElement?.scrollTop) scrollTo(0, 0); };
  addEventListener('scroll', unscroll, { passive: true });
  visualViewport?.addEventListener('scroll', unscroll);
  addEventListener('resize', () => { fitApp(); setTimeout(unscroll, 300); });
  addEventListener('orientationchange', () => setTimeout(() => { fitApp(); unscroll(); }, 400));
}
