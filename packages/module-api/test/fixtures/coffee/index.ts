/** A fictional module used by the tests: cups of coffee per person, read from a file of the repository. */
import {
  dd,
  defineModule,
  esc,
  keyOf,
  list,
  metrics,
  more,
  odo,
  paneA,
  paneB,
  paneV,
  rv,
  type ModuleCtx,
  type ProvideInput,
} from '@git-wrapped/module-api';

interface Coffee {
  cups: number;
  favourite: string;
  shops: string[];
}
const of = (x: ModuleCtx): Coffee | undefined => x.data as Coffee | undefined;

export default defineModule({
  id: 'coffee',
  name: { en: 'Coffee', es: 'Café' },
  version: '1.0.0',
  data: {
    inputs: { cups: { path: 'data/coffee.json', option: 'file', optional: true } },
    provide: ({ inputs }: ProvideInput) => ({
      data: inputs.cups ? (JSON.parse(inputs.cups) as Record<string, unknown>) : {},
    }),
    demo: () => ({ cups: 640, favourite: 'Flat white', shops: ['Corner', 'Station'] }),
  },
  slides: [
    {
      id: 'coffee',
      act: 3,
      after: 'pipes',
      colors: ['ink', 'white', 'lemon', 'mint'],
      interactive: true,
      when: [{ path: 'cups', gt: 0 }],
      stagger: { sel: '.shops li', start: 0.5, step: 0.2, hit: 'chime' },
      hits: [{ name: 'reveal', after: 0.7 }],
      cue: {
        id: 'coffee',
        bpm: 92,
        meter: '4/4',
        root: 52,
        mode: 'major',
        prog: [0, 3, 4, 3],
        chord: 'triad',
        bass: { p: '0.......0.......', voice: 'pluck', v: 0.7 },
        pad: { voice: 'warm', v: 0.5 },
        space: { room: 0.2, hall: 0.4, delay: 0.2, beats: 0.75, fb: 0.3 },
        tone: 8000,
        trim: 0,
        energy: 0.5,
        kit: { impact: 'pop', tick: 'blip' },
        entry: 'swell',
        energyBy: { path: 'cups', over: 4, weight: 0.2 },
      },
      html: (x) => {
        const c = of(x) as Coffee;
        return (
          paneA(
            `<p class="k fi">${esc(x.t('s.coffee.k'))}</p><div class="huge" data-replay style="font-size:24cqw">${odo(c.cups, x.n)}</div><p class="say">${rv(esc(x.t('s.coffee.say', { name: x.name })), 0)}</p>`,
          ) +
          paneV(
            `<ul class="shops">${c.shops.map((s) => `<li${dd(x, keyOf('cup', s))}>${esc(s)}</li>`).join('')}</ul><p class="fav">${esc(c.favourite)}</p>`,
          ) +
          paneB(more(x, 'cups', 5))
        );
      },
    },
    {
      id: 'mugs',
      act: 3,
      after: 'coffee',
      colors: ['blue', 'white', 'lemon', 'pink'],
      when: ['shops.0'],
      fx: ({ el }) => {
        el.classList.add('brewing');
        return () => el.classList.remove('brewing');
      },
      html: (x) =>
        paneA(`<p class="k fi">${esc(x.t('s.mugs.k'))}</p><p class="say">${rv(esc(of(x)!.favourite), 0)}</p>`),
    },
  ],
  details: {
    cups: (x) => {
      const c = of(x);
      return c
        ? {
            key: 'cups',
            title: x.t('d.cups.title'),
            icon: 'star',
            blocks: [
              metrics({ label: x.t('d.cups.cups'), value: c.cups }),
              list(c.shops.map((s) => ({ label: s, to: keyOf('cup', s) }))),
            ],
          }
        : null;
    },
    cup: (x, shop) =>
      of(x)?.shops.includes(shop)
        ? { key: keyOf('cup', shop), title: shop, kicker: x.t('s.coffee.k'), blocks: [] }
        : null,
  },
  texts: {
    en: {
      'act.3': 'Your coffee',
      'slide.coffee': 'Coffee',
      'slide.mugs': 'Mugs',
      's.coffee.k': 'Coffee',
      's.coffee.say': 'cups for {name}',
      's.coffee.hint': 'Tap a place.',
      's.mugs.k': 'Favourite',
      'd.cups.title': 'Your cups',
      'd.cups.cups': 'Cups',
      'badge.barista': 'Barista',
      'badge.barista.rule': '500 cups of coffee.',
      'd.metric.cups': 'Cups of coffee',
    },
    es: {
      'act.3': 'Su café',
      'slide.coffee': 'Café',
      'slide.mugs': 'Tazas',
      's.coffee.k': 'Café',
      's.coffee.say': 'tazas de {name}',
      's.coffee.hint': 'Pulse un sitio.',
      's.mugs.k': 'Favorito',
      'd.cups.title': 'Sus tazas',
      'd.cups.cups': 'Tazas',
      'badge.barista': 'Barista',
      'badge.barista.rule': '500 tazas de café.',
      'd.metric.cups': 'Tazas de café',
    },
  },
  rules: {
    metrics: { cups: { label: 'Cups of coffee', min: 0, max: 1000, path: 'cups' } },
    badges: [{ id: 'barista', icon: 'star', rarity: 2, when: { metric: 'cups', gte: 500 } }],
  },
  styles: '.shops{list-style:none}\n.fav{color:var(--hi)}\n',
});
