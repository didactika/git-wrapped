import { LANDSCAPE_PHONE_H, LANDSCAPE_PHONE_TEXT, stageBox, stageRatio, type Mode } from '../layout/layout';
import { bubbleCovers, fitGrid, fitText, raiseText, resetFit } from '../layout/fit';
import { $ } from '../shared/util';

export interface SizingParts {
  root: HTMLElement;
  deck: HTMLElement;
  player: HTMLElement;
  stage: HTMLElement;
  hint: HTMLElement;
  slides: HTMLElement[];
  /** Whether the phone lies on its side. */
  land: MediaQueryList;
  mode: () => Mode;
  current: () => number;
}

/** The sizes of the player: the box of the stage, the texts that fit theirs and the hint that must not cover them. */
export function stageSizing({ root, deck, player, stage, hint, slides, land, mode, current }: SizingParts) {
  // The hint gives way to the screen: where it would cover a control or a text, it is not shown (the live region still says it).
  const fitHint = () => {
    hint.classList.toggle(
      'covering',
      !!hint.textContent && bubbleCovers(slides[current()] as HTMLElement, hint.getBoundingClientRect()),
    );
  };
  // Sizes: the stage takes the height left in the window, and large texts refit their box.
  const fit = () => {
    resetFit(stage);
    fitText(stage);
    // Text written larger asks for room: the badges are fitted again after it.
    if (land.matches) {
      raiseText(stage, stage.getBoundingClientRect().width / stage.offsetWidth, LANDSCAPE_PHONE_TEXT);
      fitGrid(stage);
    }
    fitHint();
  };
  const layoutStage = () => {
    const slot = root;
    if (land.matches) {
      // The stage is composed at a fixed height and scaled to the box left between the buttons at its sides.
      const box = stageBox(deck.clientWidth, deck.clientHeight, stageRatio(deck.clientWidth, deck.clientHeight));
      const k = box.h / LANDSCAPE_PHONE_H;
      for (const [name, value] of [
        ['--box-w', `${box.w}px`],
        ['--box-h', `${box.h}px`],
        ['--stage-k', `${k}`],
        ['--stage-w', `${box.w / k}px`],
        ['--stage-ph', `${LANDSCAPE_PHONE_H}px`],
      ] as const)
        slot.style.setProperty(name, value);
      return;
    }
    const top = deck.getBoundingClientRect().top + window.scrollY;
    const fullTop = document.fullscreenElement ? 0 : top;
    if (mode() === 'wide') {
      // The landscape stage is sized here, in pixels: with percentages the row height depended on itself and broke when the panel opened and closed.
      const rg = parseFloat(getComputedStyle(player).rowGap) || 8;
      const below = $('.sfoot', root).offsetHeight + rg + 12;
      const availH = Math.max(240, window.innerHeight - fullTop - below);
      const availW = $('.phone', root).clientWidth;
      const box = stageBox(availW, availH, stageRatio(availW, availH));
      slot.style.setProperty('--stage-h', `${availH}px`);
      slot.style.setProperty('--stage-w', `${box.w}px`);
      slot.style.setProperty('--stage-ph', `${box.h}px`);
      return;
    }
    slot.style.removeProperty('--stage-w');
    slot.style.removeProperty('--stage-ph');
    const below = ($('.ctrl', root).offsetHeight || 40) + ($('.cap', root).offsetHeight || 20) + 40;
    slot.style.setProperty('--stage-h', `${Math.max(320, window.innerHeight - fullTop - below)}px`);
  };
  return { fitHint, fit, layoutStage };
}
