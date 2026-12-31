/** An atlas of the sky: long pads, glass far apart, a deep sine and a wide hall, slow. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'heart', v: 0.6 }, snare: { voice: 'brush', v: 0.45 }, clap: { voice: 'brush', v: 0.4 }, hat: { voice: 'seed', v: 0.3 }, ohat: { voice: 'seed', v: 0.35 }, shaker: { voice: 'seed', v: 0.35 }, perc: { voice: 'tick', v: 0.3 }, bass: { voice: 'sub', v: 0.7 }, arp: { voice: 'glass', oct: 1, v: 0.65 } },
  lead: 'glass', pad: { voice: 'space', v: 0.8 }, tex: { kind: 'wind', v: 0.25 }, tempo: 0.66, modes: { major: 'lydian', mixolydian: 'lydian', phrygian: 'minor' }, chord: 'sus',
  space: { room: 0.05, hall: 0.9, delay: 0.42, beats: 1.5, fb: 0.52 }, tone: 0.75, entry: 'swell', impact: 'gong', tick: 'glass',
  sub: { bell: 'glass', marimba: 'glass', keys: 'glass', pluck: 'glass', blip: 'glass', brass: 'choir', strings: 'space', clap: 'brush', deep: 'heart' },
  languages: ['glass', 'bell', 'choir', 'vibes'],
  screens: {
    open: { kick: 'X...............', bass: '0...............', arp: ['0...............', '0.......4.......', '0.....4.....7...', '0...2...4...7...'], motif: [[0, 0, 4, 16], [1, 0, 8, 16], [2, 0, 11, 16], [3, 0, 14, 16]] },
    commits: { kick: 'X.......x.......', bass: '0.......0.......', arp: '0.....4.....2...', perc: '....x.......x...' },
    lines: { kick: 'X.........x.....', snare: '........o.......', bass: '0.......4.......', arp: '....4.......1...' },
    calendar: { bass: '0...........', arp: '0.....4.....', perc: '......x.....' },
    streak: { kick: 'X...x...X...x...', hat: '..x...x...x...x.', bass: '0...0...0...0...', snare: '........x.......', arp: '0..4..7..4..2...', clap: '............x...' },
    biggest: { kick: 'X...............', snare: '........x.......', bass: '0...............', arp: '..........0.....' },
    clock: { perc: 'x...x...x...x...', bass: '0...............', arp: '4...............' },
    chrono: { kick: 'X...........', bass: '0...........', arp: '......4.....' },
    words: { shaker: '....x.......x...', bass: '0.......2.......', arp: ['0.....2.........', '........4.....1.'] },
    languages: { kick: 'X...............', bass: '0.......2.......', arp: '0...2...4...7...' },
    repos: { kick: 'X.......X.......', shaker: '..x...x...x...x.', bass: '0.......2.......', arp: '....0.......4...' },
    pipes: { kick: 'X...x...X...x...', perc: 'x.....x.....x...', bass: '0.....0.....0...', after: { kick: 'X.......X.......', snare: '........x.......', hat: '..x...x...x...x.', bass: '0...............', arp: '0...2...4...7...' } },
    net: { perc: 'x.........x.........', bass: '0...................', arp: '0.....4.......7.....' },
    reviews: { kick: 'X...............', bass: '0.......4.......', arp: ['0.......2.......', '....4.......7...'] },
    growth: { bass: '0...............', arp: '0.......2.......', after: { kick: 'X.......x.......', snare: '........x.......', hat: '..x...x...x...x.', bass: '0.......2.......', arp: '0..2..4..7..4...' } },
    archetype: { kick: 'X.......x.......', perc: '....x.......x...', bass: '0...............', arp: '0.....4.....2...' },
    badges: { kick: 'X.......X.......', shaker: 'x...x...x...x...', bass: '0.......0.......', arp: '0.2.4.7.........' },
    print: { perc: 'x...x...x...', bass: '0...........', arp: '4...2...5...' },
    share: { kick: 'X...x...X...x...', clap: '........X.......', hat: '..x...x...x...x.', bass: '0.......2.......', arp: '0..2..4..5..7...', after: { kick: 'X...............', bass: '0...............', arp: '0...............' } },
  },
  other: { '4/4': { bass: '0...............', arp: '0.....4.....2...', perc: '........x.......' }, '3/4': { bass: '0...........', arp: '0.....4.....' }, '6/8': { bass: '0...........', arp: '......4.....' }, '5/4': { bass: '0...................', arp: '0.....4.......7.....' } },
  trim: { open: 1.5, commits: -3.5, lines: 4.5, calendar: -5.5, streak: -0.5, biggest: -6, clock: -5, chrono: -5, words: -6, languages: 4.5, repos: -6.5, pipes: -2, net: -5, reviews: 6, growth: -0.5, archetype: -2.5, badges: -6, print: 5.5, share: -6 },
} satisfies DesignScore;
