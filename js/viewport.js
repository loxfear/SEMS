// The size of the game view. Normally the window's, but an iPhone home-screen app can report a window
// one status bar too short when it opens (leaving a blank strip at the bottom), so we go by the #game
// element instead, which CSS stretches to the full screen there (see style.css, display-mode: standalone).
const el = () => document.getElementById('game');
export const vw = () => el()?.clientWidth || innerWidth;
export const vh = () => el()?.clientHeight || innerHeight;
