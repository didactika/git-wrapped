import './app.css';
import './story.css';
import './chrome.css';
import './login.css';
import { render } from 'preact';
import { App } from './App';
import { applyTheme, currentPref, watchSystem } from './theme';

// The script in <head> has already set the theme before the first paint; this makes sure it is set (and follows the system) even if that script did not run.
applyTheme(currentPref());
watchSystem();
render(<App />, document.getElementById('app') as HTMLElement);
