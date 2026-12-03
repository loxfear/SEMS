// The size of the game view. Normally the window's, but an iPhone home-screen app can report a window
// one status bar too short (leaving a blank strip at the bottom). There, with no browser toolbars, the
// screen's own size is the real one: the game, HUD and build HUD are stretched to it (html.app in
// style.css) and everything else measures the #game element.
const el = () => document.getElementById('game');
export const vw = () => el()?.clientWidth || innerWidth;
export const vh = () => el()?.clientHeight || innerHeight;

const isApp = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
function fitApp() {
  const land = matchMedia('(orientation: landscape)').matches;
  const s = land ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
  document.documentElement.style.setProperty('--app-h', Math.max(innerHeight, s) + 'px');
}
if (isApp) {
  document.documentElement.classList.add('app');
  fitApp();
  addEventListener('resize', fitApp);
  addEventListener('orientationchange', () => setTimeout(fitApp, 300));
}
