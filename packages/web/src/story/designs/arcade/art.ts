/**
 * The drawings of the world, all on the same grid. Letters are colours: k ink, w cream, y gold, m mint, p coral, o orange,
 * b sea, v plum, and the shades g leaf, d earth, u light plum, e stone; t and l are the suit and legs of a character, which
 * each place may dress otherwise.
 */
import { cells } from './pixel';

/**
 * Everybody in the world is the same figure in a helmet with a visor: no face, hair or skin to tell people apart. The player
 * wears a gold crest; each of the others a plate on the chest where their initials go.
 */
export const HERO = [
  '....kyyk....', '..kkttttkk..', '.kttttttttk.', 'kttkkkkkkttk', 'ktkkwkkwkktk', 'ktkkwkkwkktk', '.kttkkkkttk.', '..kkttttkk..',
  '.kttkkkkttk.', 'kwkttttttkwk', 'kwkttyyttkwk', 'kwkttttttkwk', '.kkttttttkk.', '..kllkkllk..', '..kllk.kllk.', '..kkk..kkk..',
];
export const MATE = [
  '....kkkk....', '..kkttttkk..', '.kttttttttk.', 'kttkkkkkkttk', 'ktkkwkkwkktk', 'ktkkwkkwkktk', '.kttkkkkttk.', '..kkttttkk..',
  '.kkkkkkkkkk.', 'kwkwwwwwwkwk', 'kwkwwwwwwkwk', 'kwkwwwwwwkwk', '.kkwwwwwwkk.', '..kllkkllk..', '..kllk.kllk.', '..kkk..kkk..',
];
export const OWL = [
  '..kk........kk..', '..kuk......kuk..', '..kuukkkkkkuuk..', '.kuuuuuuuuuuuuk.', '.kuwwwuuuuwwwuk.', 'kuwwyywuuwyywwuk', 'kuwwykwuuwkywwuk', 'kuuwwwuoouwwwuuk',
  'kuuuuuuoouuuuuuk', 'kuvvuwuwwuwuvvuk', 'kuvvwuwuuwuwvvuk', '.kvvuwuwwuwuvvk.', '.kvvuuuuuuuuvvk.', '..kkuuuuuuuukk..', '....kookkook....', '...kkk....kkk...',
];
export const LARK = [
  '......kk........', '.....kddk.......', '....kkddkk......', '...koooooook....', '..koookwoooook..', '.kyookkooooook..', 'kyyyooooooooook.', '.kykwwwoodddddk.',
  '..kwwwwwodddddk.', '..kwwwwwwodddkkk', '...kwwwwwwookddk', '....kkwwwookk.kk', '......kkkkk.....', '.......k.k......', '......kk.kk.....',
];
export const GOLEM = [
  '.......kkkkkkkkkk.......', '......kuuuuuuuuuuk......', '.....kuvvvvvvvvvvvk.....', '.....kuyykvvvvkyyvk.....', '.....kuyykvvvvkyyvk.....', '.....kuvvvvvvvvvvvk.....',
  '.....kuvkwkwkwkwvvk.....', '..kkkkkvvvvvvvvvvkkkkk..', '.kuuukkkkkkkkkkkkkkuuuk.', 'kuvvvkuuuuumpuuuuukvvvvk', 'kuvvvkuvvvmmppvvvvkvvvvk', 'kuvvkkuvvvvmpvvvvvkkvvvk',
  'kuvvk.kuvvvvvvvvvk.kvvvk', 'kkkkk.kvvvvvvvvvvk.kkkkk', 'kuuuuk.kkkkkkkkkk.kuuuuk', 'kuvvvk.kuvk..kuvk.kvvvvk', '.kkkk..kuvk..kuvk..kkkk.', '......kuvvk..kuvvk......', '......kkkkk..kkkkk......',
];
export const CASTLE = [
  '.......kpppk....', '.......kppk.....', '.......k........', 'kkk.kk.kkk.kk.kkk', 'kwk.kk.kwk.kk.kwk', 'kwkkkkkkwkkkkkkwk', 'kwwwwwwwwwwwwwwwk',
  'kwwkwwwwwwwwwkwwk', 'kwwkwwwwwwwwwkwwk', 'kwwwwwwkkkwwwwwwk', 'kwwwwwkdddkwwwwwk', 'kwwwwwkdddkwwwwwk', 'kkkkkkkkkkkkkkkkk',
];
export const TOWER = [
  '.......k.......', '......kok......', '.....koook.....', '....kooooook...', '...koooooooook.', '...kkkkkkkkkkk.', '....kwwwwwwk...', '....kwwyywwk...', '....kwwyywwk...',
  '....kwwwwwwk...', '....kwwwwwwk...', '....kwkddkwk...', '....kwkddkwk...', '..kkkkkkkkkkkk.',
];
export const HOUSE = [
  '.......k.........', '.....kkokk.......', '...kkoooookk..kk.', '.kkoooooooookkkek', 'koooooooooooooook', 'kkkkkkkkkkkkkkkkk', '.kwwwwwwwwwwwwwk.',
  '.kwyykwwwwwkyywk.', '.kwyykwkkkwkyywk.', '.kwwwwwkddkwwwwk.', '.kwwwwwkddkwwwwk.', '.kkkkkkkkkkkkkkk.',
];
export const TENT = [
  '........ky.......', '........k........', '.......kpk.......', '......kpwpk......', '.....kppwppk.....', '....kpppwpppk....', '...kpppkkkpppk...',
  '..kpppkkkkkpppk..', '.kpppkkkkkkkpppk.', 'kppppkkkkkkkppppk', 'kkkkkkkkkkkkkkkkk',
];
export const MILL = [
  'kk...........kk..', 'kwk.........kwk..', '.kwk.......kwk...', '..kwk.....kwk....', '...kwk...kwk.....', '....kwkkkwk......', '.....kyyk........', '....kwkkkwk......',
  '...kwkeeekwk.....', '..kwkeeeeekwk....', '.kwkeeekeeekwk...', 'kwk.keeeeek.kwk..', '....keekeek......', '....keedeek......', '...kkkkkkkkk.....',
];
export const PLACES = [CASTLE, TOWER, HOUSE, TENT, MILL];

export const PARCEL = ['kkkkkkkk', 'koooyook', 'koooyook', 'kyyyyyyk', 'koooyook', 'koooyook', 'kkkkkkkk'];
export const HEART = ['.kk.kk.', 'kppkppk', 'kwppppk', 'kpppppk', '.kpppk.', '..kpk..', '...k...'];
export const HALF = ['.kk.kk.', 'kppkeek', 'kwppeek', 'kpppeek', '.kppek.', '..kpk..', '...k...'];
export const EMPTY = ['.kk.kk.', 'keekeek', 'keeeeek', 'keeeeek', '.keeek.', '..kek..', '...k...'];
export const COIN = ['..kkkk..', '.kyyyyk.', 'kywyydyk', 'kywyydyk', 'kyyyydyk', 'kyyyydyk', '.kyyyyk.', '..kkkk..'];
export const FLAG = ['kk......', 'kkpp....', 'kkpppp..', 'kkpppppp', 'kkpppp..', 'kkpp....', 'kk......', 'kk......', 'kk......', 'kkk.....'];
export const STAR = ['...k...', '..kyk..', 'kkkyykk', 'kyyyyyk', '.kyyyk.', '.kykyk.', '.kk.kk.'];
export const CROWN = ['k...k...k', 'kk.kyk.kk', 'kykyyykyk', 'kyyyyyyyk', 'kyypypyyk', 'kkkkkkkkk'];
export const LOCK = ['..kkkk..', '.kk..kk.', '.kk..kk.', 'kkkkkkkk', 'keeeeeek', 'keekkeek', 'keeekeek', 'kkkkkkkk'];
export const BOMB = ['......y..', '.....k.o.', '....k....', '..kkkk...', '.kvvvvk..', 'kvwvvvvk.', 'kvvvvvvk.', '.kvvvvk..', '..kkkk...'];
export const SUN = ['....y....', '.y.....y.', '...yyy...', '..yyyyy..', 'y.yyyyy.y', '..yyyyy..', '...yyy...', '.y.....y.', '....y....'];
export const MOON = ['...www...', '.wwww....', '.www.....', 'wwww.....', 'wwww.....', 'wwwww....', '.wwwww.ww', '.wwwwwww.', '...wwww..'];
export const CLOUD = ['.......wwww.......', '.....wwwwwwww.....', '..wwwwwwwwwwww....', '.wwwwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwwwww', '.eeeeeeeeeeeeeeee.'];
export const TREE = ['....kkk....', '..kkmmmkk..', '.kmmmmmmmk.', 'kmmwmmmmmgk', 'kmmmmmmmggk', 'kgmmmmmgggk', '.kggggggk..', '..kkkdkkk..', '....kdk....', '....kdk....', '...kkkkk...'];
export const BUSH = ['...kkk.....', '.kkmmmkkk..', 'kmmmmmmmmk.', 'kmgmmmggmmk', 'kggggggggggk'];
export const FIRE = ['.....y.....', '....yy..o..', '...oyy.....', '..ooyyoo...', '..ooywyoo..', '.ooyywwyoo.', '.oyywwwyyo.', '..oyywwyo..', 'kdkkooookkd', '.kdddkddddk', 'kddkkkkkddk'];
export const TROPHY = ['.kkkkkkkkkk.', 'kkyyyyyyyykk', 'k.kywyyyyk.k', 'k.kywyyydk.k', '.kkywyyydkk.', '...kyyyyk...', '....kyyk....', '.....kk.....', '....kyyk....', '..kkyyyykk..', '..kddddddk..', '..kkkkkkkk..'];
/** What each archetype carries, by the emblem of its figure. */
export const ITEMS: Record<string, string[]> = {
  fire: ['.....k......', '....kyk.....', '...kyyok....', '..koywyok...', '..koywwok...', '...koyok....', '....kkk.....', '...kdddk....', '....kdk.....', '....kdk.....', '....kdk.....', '....kkk.....'],
  compass: ['...kkkkkk...', '..kwwwwwwk..', '.kwwwkpwwwk.', 'kwwwwppwwwwk', 'kwwwkppkwwwk', 'kwwwwkkwwwwk', 'kwwwkbbkwwwk', 'kwwwwbbwwwwk', '.kwwwbkwwwk.', '..kwwwwwwk..', '...kkkkkk...'],
  scalpel: ['..........kk', '.........kwk', '........kwwk', '.......kwwk.', '......kwwk..', '.....kwek...', '....kkkk....', '...kyyk.....', '..kddk......', '.kddk.......', 'kddk........', 'kkk.........'],
  cathedral: ['.....kk.....', '.....kk.....', '....kook....', '...koooook..', '..kkkkkkkk..', '..kwwkkwwk..', 'k.kwkyykwk.k', 'kokwwkkwwkok', 'kwkwwwwwwkwk', 'kwkwkddkwkwk', 'kwkwkddkwkwk', 'kkkkkkkkkkkk'],
  garden: ['....kk......', '...kppk.....', '..kpyypk....', '...kppk.kk..', '....kk.kmmk.', '.kk..k.kmk..', 'kmmk.k.kk...', '.kmmkkk.....', 'kkkkkkkkkk..', 'koooooooook.', '.koooooook..', '..kkkkkkk...'],
  lighthouse: ['....kkk.....', '...k...k....', '..kkkkkkk...', 'y.kyywyyk.y.', '..kyywyyk...', 'y.kyyyyyk.y.', '..kkkkkkk...', '...kwwwk....', '...kpppk....', '...kwwwk....', '..kkkkkkk...'],
  rosetta: ['..kkkkkkk...', '.keeeeeeek..', 'keekkkekeek.', 'keeeeeeeeek.', 'keekekkkeek.', 'keeeeeeeeek.', 'keekkekekek.', 'keeeeeeeeek.', 'keekkkkeeek.', 'keeeeeeeeek.', 'kkkkkkkkkkk.'],
  flask: ['...kkkkk....', '....kwk.....', '....kwk..m..', '....kwk.....', '...kw.wk..m.', '..kw...wk...', '..kmmmmmk...', '.kmmwmmmmk..', 'kmmwmmmmmmk.', 'kmmmmmmmgmk.', '.kkkkkkkkk..'],
  clock: ['kkkkkkkkkk..', 'kddddddddk..', '.kwwwwwwk...', '.kwyyyywk...', '..kwyywk....', '...kwyk.....', '...kwyk.....', '..kwwywk....', '.kwwyywwk...', '.kyyyyyyk...', 'kddddddddk..', 'kkkkkkkkkk..'],
  storm: ['.....kkkkk..', '....kyyyyk..', '...kyywyk...', '..kyywyk....', '.kyyyykkkk..', 'kyyyyyyyk...', 'kkkkyyyk....', '...kyyk.....', '..kyyk......', '..kyk.......', '.kk.........'],
  bridge: ['............', '.k........k.', '.kkkkkkkkkk.', 'kdddddddddk.', 'kkkkkkkkkkk.', 'kek.kkk.kek.', 'keek...keek.', 'keek...keek.', 'keek...keek.', 'bbbbbbbbbbb.', '.bbb..bbb...'],
  strata: ['.....kk.....', '...kkyykk...', '.kkyyyyyykk.', '..kkyyyykk..', '.kk.kkkk.kk.', '.kmkk..kkmk.', '..kkmkkmkk..', '.kk.kkkk.kk.', '.kpkk..kkpk.', '..kkpkkpkk..', '....kkkk....'],
  telescope: ['.........kk.', '.......kkbk.', '.....kkbbk..', '...kkbbkk...', '.kkbbkk.....', 'kybkk.......', 'kkk.k.......', '....kk......', '...k.kk.....', '..k..k.k....', '.k...k..k...', '.....k......'],
  anchor: ['....kkk.....', '....k.k.....', '....kkk.....', '..kkkekkk...', '....kek.....', 'k...kek...k.', 'kk..kek..kk.', 'kek.kek.kek.', '.kekkekkek..', '..keeeeek...', '...kkekk....', '.....k......'],
  rocket: ['.....kk.....', '....kwwk....', '...kwwwwk...', '...kwbbwk...', '...kwbbwk...', '...kwwwwk...', '..kpwwwwpk..', '.kppkkkkppk.', '.kk.kyyk.kk.', '....kyok....', '.....ko.....', '............'],
  mountain: ['....kpp.....', '....kppp....', '....kk......', '....kk......', '...kwwk.....', '..kwwwek....', '..keweeek...', '.keeeeeeek..', '.keeeeeeeek.', 'keeeeeeeeeek', 'keeeeeeeeeek', 'kkkkkkkkkkkk'],
  tree: ['...kkkk.....', '..kmmmmkk...', '.kmmpmmmmk..', 'kmmmmmmpmk..', 'kmpmmmmmmk..', 'kgmmmpmmgk..', '.kggmmmggk..', '..kkggkkk...', '....kdk.....', '....kdk.....', '...kdddk....', '...kkkkk....'],
  bee: ['..kk...kk...', '.kwwk.kwwk..', '.kwwwkwwwk..', '..kwwkwwk...', '...kkkkk....', '..kyykyykk..', '.kyyykyykyk.', 'kyyyykyykyk.', '.kyyykyykk..', '..kkkkkkk...', '............', '............'],
  owl: ['k.........k.', 'kk.......kk.', 'kukkkkkkkuk.', 'kuwwuuuwwuk.', 'kuwkuuukwuk.', 'kuwwuouwwuk.', 'kuuuuouuuuk.', 'kuvuwuwuvuk.', '.kuvuuuvuk..', '..kkuuukk...', '...ko.ok....', '............'],
  hourglass: ['kkkkkkkkk...', 'kdddddddk...', '.kwwwwwk....', '.kyyyyyk....', '..kyyyk.....', '...kyk......', '...kyk......', '..kwywk.....', '.kwwywwk....', '.kyyyyyk....', 'kdddddddk...', 'kkkkkkkkk...'],
  key: ['..kkkk......', '.kyyyyk.....', 'kyyk.yyk....', 'kyk..kyk....', 'kyyk.yyk....', '.kyyyyk.....', '..kyyk......', '..kyyk......', '..kyyyk.....', '..kyyk......', '..kyyyk.....', '..kkkkk.....'],
  shield: ['kkkkkkkkkkk.', 'kbbbbbbbbbk.', 'kbbbbbbbbbk.', 'kbbbbbbbwbk.', 'kbbbbbbwwbk.', 'kbwbbbwwbbk.', 'kbwwbwwbbbk.', '.kbwwwbbbk..', '.kbbwbbbbk..', '..kbbbbbk...', '...kbbbk....', '....kkk.....'],
  puzzle: ['.....kk.....', '....kmmk....', '.kkkkmmkkkk.', '.kmmmmmmmmk.', '.kmmmmmmmkkk', 'kkmmmmmmmmmk', 'kmmmmmmmmmmk', 'kkmmmmmmmkkk', '.kmmmmmmmmk.', '.kmmmmmmmmk.', '.kkkkkkkkkk.', '............'],
  lantern: ['....kkk.....', '...k...k....', '..kkkkkkk...', '..kdddddk...', '...kwywk....', '..kwyoywk...', '..kwyooywk..', '..kwyyyywk..', '...kwwwk....', '..kdddddk...', '..kkkkkkk...', '............'],
  quill: ['.........kk.', '.......kkwk.', '.....kkwwwk.', '....kwwwewk.', '...kwwwewk..', '..kwwwewwk..', '..kwwewwk...', '...kwewk....', '...kekk.....', '..kk........', '.kk.........', 'kk..........'],
  wave: ['............', '....kkk.....', '..kkwwbk....', '.kwwkkbbk...', 'kwk..kbbk...', 'k...kbbbk...', '...kbbbbbk..', '..kbbbbbbbkk', '.kbbwbbbbbbk', 'kbbbbbbwbbbk', 'kkkkkkkkkkkk', '............'],
  sunrise: ['.....y......', '.y...y...y..', '..y.....y...', '...kkkkk....', '..kyyyyyk...', '.kyywyyyyk..', '.kywyyyyyk..', 'kkkkkkkkkkk.', 'bbbbbbbbbbb.', '.bwbbbbbwb..', 'bbbbbbbbbbb.', '............'],
  moon: ['....kkkk....', '..kkyyyk....', '.kyyyk......', '.kyyk.......', 'kyyk....y...', 'kyyk...yyy..', 'kyyk....y...', 'kyyyk.......', '.kyyykkkkk..', '.kyyyyyyyk..', '..kkyyykk...', '....kkk.....'],
  gear: ['....kkk.....', '.kk.kek.kk..', '.kekkekkek..', '..keeeeek...', 'kkeekkkeekk.', 'keeek.keeek.', 'kkeekkkeekk.', '..keeeeek...', '.kekkekkek..', '.kk.kek.kk..', '....kkk.....', '............'],
  kite: ['......k.....', '.....kpk....', '....kppyk...', '...kpppyyk..', '..kkkkkkkkk.', '...kyyyppk..', '....kyypk...', '.....kypk...', '......kk....', '.....k......', '....pk......', '...k.p......'],
};

/** A repeatable sequence in 0..1. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const rect = (c: string, x: number, y: number, w: number, h: number) => `<path class="c-${c}" d="M${x} ${y}h${w}v${h}h${-w}z"/>`;
/** A sprite placed in a scene, its feet or top left corner at (x, y). */
export const at = (rows: readonly string[], x: number, y: number, cls = ''): string => `<g transform="translate(${x} ${y})"><g${cls ? ` class="${cls}"` : ''}>${cells(rows)}</g></g>`;

/** Hills as stepped silhouettes: `top` rows high at most, standing on the line `base`. */
function hills(c: string, cols: number, base: number, top: number, seed: number, step: number): string {
  const r = seeded(seed); let h = Math.round(top * 0.5); let d = '';
  for (let x = 0; x < cols; x += step) {
    h = Math.max(2, Math.min(top, h + Math.round((r() - 0.5) * top * 0.55)));
    d += `M${x} ${base - h}h${step}v${h}h${-step}z`;
  }
  return `<path class="c-${c}" d="${d}"/>`;
}

/** A row of ground: grass on earth with its joints. */
export function ground(cols: number, y: number, rows: number): string {
  let out = rect('d', 0, y, cols, rows) + rect('m', 0, y, cols, 2) + rect('g', 0, y + 2, cols, 1);
  for (let x = 0; x < cols; x += 4) out += rect('g', x, y + 2, 2, 1);
  let j = '';
  for (let row = 0; y + 4 + row * 4 < y + rows; row++) {
    j += `M0 ${y + 6 + row * 4}h${cols}v1h${-cols}z`;
    for (let x = row % 2 ? 4 : 0; x < cols; x += 8) j += `M${x} ${y + 3 + row * 4}h1v3h-1z`;
  }
  return `${out}<path class="c-k faint" d="${j}"/>`;
}

export interface Scene { cls: string; cols: number; rows: number; body: string; align?: 'bottom' | 'middle' }
/** A drawn scene that fills its box, cropping at the sides so the cell stays square. */
export const scene = (s: Scene): string => `<svg class="ar-scene ${s.cls}" viewBox="0 0 ${s.cols} ${s.rows}" preserveAspectRatio="xMidY${s.align === 'middle' ? 'Mid' : 'Max'} slice" shape-rendering="crispEdges" aria-hidden="true">${s.body}</svg>`;

/** The landscape of the title: sky, two ranges of hills, ground, the way ahead and the hero on it. */
export function landscape(cls: string, cols: number, rows: number): string {
  const gy = rows - 12;
  const r = seeded(7 + cols);
  let stars = '';
  for (let i = 0; i < cols * 0.6; i++) stars += rect(r() < 0.2 ? 'y' : 'w', Math.floor(r() * cols), Math.floor(r() * (rows * 0.42)), 1, 1);
  const mid = Math.floor(cols / 2);
  // Ledges of turf in the air, each a little higher than the last, on the way to the mill.
  const ledge = (x: number, y: number) => rect('k', x, y, 12, 5) + rect('m', x + 1, y + 1, 10, 1) + rect('g', x + 1, y + 2, 10, 1) + rect('d', x + 1, y + 3, 10, 1);
  const ledges = ledge(mid + 6, gy - 24) + ledge(mid + 20, gy - 34);
  return scene({
    cls, cols, rows,
    body: `<g class="tw">${stars}</g>${at(MOON, cols - 24, 6)}${at(CLOUD, 6, 16, 'float')}${at(CLOUD, cols - 44, 27, 'float late')}`
      + hills('v', cols, gy, 26, 11, 4) + hills('b', cols, gy, 14, 5, 3)
      + at(MILL, cols - 25, gy - 15) + at(TREE, 4, gy - 11) + at(BUSH, 18, gy - 5) + at(TREE, cols - 40, gy - 11)
      + ledges + at(COIN, mid + 22, gy - 43, 'bob') + at(HERO, mid - 16, gy - 16, 'hero bob') + at(COIN, mid + 2, gy - 12, 'bob late')
      + ground(cols, gy, 12),
  });
}

/** The background of every screen: a few lit cells that blink. */
export function sky(): string {
  const r = seeded(31); let a = ''; let b = '';
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(r() * 100); const y = Math.floor(r() * 100);
    const d = `M${x} ${y}h.5v.5h-.5z`;
    if (i % 2) a += d; else b += d;
  }
  return `<svg class="ar-sky" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges"><path d="${a}"/><path class="late" d="${b}"/></svg>`;
}
