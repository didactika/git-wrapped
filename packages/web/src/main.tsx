import './app.css';
import './story.css';
import './chrome.css';
import './login.css';
import './story-page.css';
import './story-wide.css';
import './features/badges/art.css';
import './share.css';
import './look/looks.css';
import { render } from 'preact';
import { App } from './app/App';
import { dicts } from './app/i18n';
import { addModuleTexts, registerModules } from './app/modules';
import { applyTheme, currentPref, watchSystem } from './app/theme';
import { startPwa } from './features/pwa/state';

// The script in <head> has already set the theme before the first paint; this makes sure it is set (and follows the system) even if that script did not run.
applyTheme(currentPref());
watchSystem();
// The browser's install prompt and the service worker are caught even if they arrive before the page is drawn.
startPwa();
// What the modules of the site add (modules.js runs before this script): screens, views, rules and texts.
registerModules();
addModuleTexts(dicts);
render(<App />, document.getElementById('app') as HTMLElement);
