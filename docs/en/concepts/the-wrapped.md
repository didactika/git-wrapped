---
title: "The Wrapped"
summary: "What the story contains, which screens a person gets, the details inside the story, the sound, archetypes and badges."
order: 20
---

The Wrapped is the year in review of one person for one period. It is an animated story that plays like the stories of a social network: it advances by itself up to the last screen, you can go forward or back, pause it and open details. It is upright on a phone and wide on a tablet or a computer.

## The screens

A Wrapped has up to 19 screens in five acts. A screen exists only when there is data for it: a person with no pipelines does not get the delivery screen, and a person with a short history does not get the fingerprint.

| Act | Screen | Appears when |
|---|---|---|
| Your work | Opening | Always |
| | Commits | There is at least one commit |
| | Lines | Lines were added or deleted |
| | Calendar | There is at least one active day |
| | Streak | The longest streak is two days or more |
| | Your biggest commit | A biggest commit is known |
| Your rhythm | 24-hour clock | At least five commits |
| | Chronotype | At least five commits |
| | Your word | At least three frequent words |
| Your code | Languages | At least two languages |
| | Repositories | At least one repository |
| | Delivery | The sources report pipelines |
| Your people | Collaboration network | At least two collaborators |
| | Reviews | There are reviews given or received |
| You and the team | Your growth | The period has two halves to compare. While the period is still running, the halves are those of the days elapsed, and the screen says so |
| | Your archetype | At least five commits |
| | Badges | At least five commits |
| | Your fingerprint | At least 20 commits |
| | Share | Always |

## A look for each year

Each year has its own look: its colours, the lettering of its number, the background, the change between screens, the motion of the texts and the order of the screens. The look comes from the year alone, so it is the same for everybody and on every device, needs no configuration and does not change over time. Two consecutive years differ in all of these traits. The story, the banner of the cover and every other place that announces a year use it.

## Moving through the story

| Action | Result |
|---|---|
| Press the arrow keys, use the arrows of the story or swipe; on a phone or a tablet, also tap the right or left edge | Next or previous screen |
| Space, or the pause button | Pause and resume |
| F, or the full screen button | Full screen. Escape leaves it. |
| Home and End | First and last screen |
| The year buttons above the story | The Wrapped of another year |
| The share button | Saves the current screen as a 1080 pixel wide image, or opens the sharing menu of your device when it has one |

A normal screen stays 10 seconds, and those with more to read somewhat longer; the administration of the site can change that time. The story also pauses while the pointer is over it and while a detail is open. If your system asks for reduced motion, the story does not move by itself.

## Details inside the story

Most screens can be explored. A day of the calendar, a month, an hour of the clock, a language, a repository, your biggest commit, a person of your network, a word, a trait of your archetype or a badge opens its details: how it compares with the rest of your year and what lies behind the figure. On a computer they appear in a panel inside the stage; on a phone or a tablet, in a sheet that rises from below. Rows and bars that can be selected open a further level, with a button to go back. While the details are open the story is paused. The hint under the story says what you can select on each screen.

## Sound

The story has a soundtrack made on the spot by the browser, with no audio files. It is always on and there is no switch for it: it starts with your first click, key press or touch, because browsers do not allow sound before one, and from then on it follows the screen you are on. Each screen has its own character, and the key and tempo follow your archetype. The music pauses while the tab is hidden and resumes when you come back. Taps and arrows add short sounds.

[Modules](page:guides/developers/modules) can add screens of their own, in an existing act or in a new one.

## Archetypes
Each person gets one archetype, the one whose traits fit the figures of their period best: consistency, collaboration, night rhythm and scale of changes. A modifier is added when its condition holds.

| Archetypes | Modifiers |
|---|---|
| Scalpel, Cartographer, Cathedral, Gardener, Lighthouse, Firefighter, Alchemist, Clockmaker, Storm, Bridge | by night, at dawn, steady, in bursts, lightning, polyglot |

You can add your own archetypes and change the score of the built-in ones (see [Rules](page:reference/rules)).

## Badges

A badge is earned by meeting a rule: 30 days in a row, a commit at 12:21, more than 10,000 lines deleted. Each has a rarity: common, rare, epic or legendary. The rarity can be fixed in the rule or computed from how many people in the instance earn it. A badge you have not earned shows how far you are from it when it can be measured. Some badges are secret until earned. The built-in badges are listed in [Rules](page:reference/rules#built-in-badges).

## Years

When more than one year has data you can choose the year on the cover and above the story. The cover shows the year in numbers and the timeline; the journey compares the years (see [Explore your journey](page:guides/explore-your-journey)).
