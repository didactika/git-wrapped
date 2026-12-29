import './app.css';
import './story.css';
import './chrome.css';
import './login.css';
import './story-page.css';
import './story-wide.css';
import './share.css';
import { render } from 'preact';
import { App } from './App';
import { applyTheme, currentPref, watchSystem } from './theme';
import { startPwa } from './pwa/state';

// The script in <head> has already set the theme before the first paint; this makes sure it is set (and follows the system) even if that script did not run.
applyTheme(currentPref());
watchSystem();
// The browser's install prompt and the service worker are caught even if they arrive before the page is drawn.
startPwa();
render(<App />, document.getElementById('app') as HTMLElement);
