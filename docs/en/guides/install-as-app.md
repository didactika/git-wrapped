---
title: "Install as an app"
summary: "Open your Wrapped from the home screen, the Start menu or the Dock, in its own window, and what keeps working without a connection."
order: 25
---

git-wrapped can be installed from the browser as an app. It then opens in its own window, without the address bar and the tabs of the browser, from an icon on the home screen of a phone or tablet, in the Start menu of a computer or in the Dock. It is the same site: nothing is downloaded from an app store and there is nothing to update by hand.

## What you get

- **Its own window or full screen.** The story and the statistics use the whole window. On a computer the window uses its real width.
- **A quick start.** The files of the site that do not change (the page, the scripts, the styles, the fonts and the icons) are kept on the device, so the app opens at once, also on a slow connection.
- **Shortcuts.** On the icon of the app, where the system allows it (long press on Android, right-click on a computer), **Open my Wrapped** and **My journey** open those screens directly.
- **A notice when there is a new version.** See [New versions](#new-versions).

## Install it

The site offers to install in two places, and only while the browser can install it and the app is not installed yet.

<Screenshot src="asset:en/install-card.webp" alt="The cover with a card that says Install git-wrapped demo and open it like an app, with the buttons Install and Not now" caption="The invitation on your cover: Install, Not now and Don’t show this again." url="#/home" />

1. **The invitation.** After you sign in and touch the page, a card appears on your cover. Select **Install** and confirm in the window of the browser.
2. **The entry in the top bar.** **Install app** stays in the top bar while the app can be installed, also after you dismiss the invitation.

<Screenshot src="asset:en/install-entry.webp" alt="The top bar with the Install app button next to the language selector and the sign-out button" caption="The Install app entry in the top bar." url="#/home" />

The invitation never appears on the sign-in screen, inside the story or in the other screens: only on your cover. **Not now** hides it for seven days. **Don’t show this again** hides it for good; the entry in the top bar remains. Once the app is installed, neither is shown.

### Chrome, Edge, Brave and other browsers based on Chromium

On a computer and on Android, **Install** opens the confirmation of the browser. The app appears in the list of apps of the system and, on Android, on the home screen.

### Safari on iPhone and iPad

Safari does not show an installation window, so the site explains the steps. Select **Install app** in the top bar, or **How to install** in the invitation.

<Screenshot src="asset:en/install-ios.webp" alt="A sheet with three steps and a drawing for each: tap Share, choose Add to Home Screen, tap Add" caption="The steps for iPhone and iPad." url="#/home" />

1. Tap the **Share** button, the square with an arrow in the bar of the browser.
2. Choose **Add to Home Screen**. Scroll down the list if you do not see it.
3. Tap **Add**.

The same steps apply to the other browsers on iPhone and iPad. If the option does not appear, open the page in Safari.

### Safari on a Mac

Select **Install app** and follow the sheet: **Share**, **Add to Dock…**, **Add**.

### Firefox

Firefox on Android installs the site from its menu: open the menu (the three dots), choose **Install** and confirm. Firefox on a computer does not install web apps; the entry in the top bar says so.

<Screenshot src="asset:en/install-firefox.webp" alt="A message that says Firefox on a computer does not install web apps and suggests Chrome, Edge or Safari" caption="What the site says in Firefox on a computer." url="#/home" />

## Sign in and sessions

The app uses the same sign-in as the site, and the session is kept only while the window of the app is open. When you close the app and open it again, sign in again. Signing out removes the session from the device.

## Without a connection

| Without a connection | |
|---|---|
| The app opens | Yes. The page, the styles, the scripts, the fonts and the public configuration come from the device. |
| Your Wrapped, your journey and the administration | No. Personal data is never stored on the device by the app, so it needs a connection each time. |
| Sign in | No. It needs the sign-in service. The page says so. |

While there is no connection, a notice at the bottom of the screen says it. If the stored files are not available, the browser shows an offline page with the button **Try again**.

## New versions

When the site is published again, the app notices it while it is open and shows **There is a new version** with the button **Update**. Nothing reloads by itself: choose **Update** when you are ready, or **Later** to keep working. The notice does not appear while you watch a story. After updating, the files of the previous version are removed from the device.

## Remove the app

Remove it as you remove any other app of the system: from the list of apps or from the icon on the home screen. The files that the site kept on the device can also be removed from the site data of the address, in the settings of the browser.

## For administrators and people who deploy

The build writes the manifest of the app and the service worker by itself; nothing needs to be configured.

- The name of the app is the `title` of the configuration, and its language the first of `languages`.
- Every address is relative, so the same build works at the root of a domain or under a path, as the Team demo does under `/team/`. Two sites on the same origin keep separate stored files.
- The stored files are only the static ones of the site. See [Security](page:concepts/security) for what is never stored and for the policy that allows the worker, and [Published files](page:reference/published-files) for the files.
