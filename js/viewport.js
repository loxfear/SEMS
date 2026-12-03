// The size of the game view: the #game element's (CSS keeps it filling the window), so everything measures
// the same box the canvas is drawn in.
const el = () => document.getElementById('game');
export const vw = () => el()?.clientWidth || innerWidth;
export const vh = () => el()?.clientHeight || innerHeight;

// iPhone home-screen app: after the phone is turned, iOS can leave the app's view a status bar short, with
// an undrawn strip below it (painted in the page's background colour). html.app gives that strip a dark
// colour so it reads as a bezel rather than a light blue bar, and after each turn we scroll the page back
// to the top, which is what usually lets iOS re-fit the view.
const isApp = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
if (isApp) {
  document.documentElement.classList.add('app');
  const refit = () => setTimeout(() => { scrollTo(0, 0); document.scrollingElement && (document.scrollingElement.scrollTop = 0); }, 400);
  addEventListener('orientationchange', refit);
  addEventListener('resize', refit);
}
