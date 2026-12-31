/** Screen-printed posters: big drums, claps, stabs of brass on the grid and a heavy bass, bold and spare. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'deep', v: 0.9 }, snare: { voice: 'snare', v: 0.75 }, clap: { voice: 'clap', v: 0.75 }, hat: { voice: 'hat', v: 0.35 }, ohat: { voice: 'ohat', v: 0.45 }, shaker: { voice: 'shaker', v: 0.4 }, perc: { voice: 'tom', v: 0.5 }, bass: { voice: 'saw', v: 0.7 }, arp: { voice: 'stab', oct: 1, v: 0.6 } },
  lead: 'stab', pad: null, tempo: 1.03, modes: { major: 'mixolydian', lydian: 'major', harmonicMinor: 'minor' }, chord: 'triad',
  space: { room: 0.4, hall: 0.08, delay: 0.08, beats: 0.75, fb: 0.2 }, tone: 0.9, drive: 0.22, impact: 'stab', tick: 'wood',
  sub: { bell: 'stab', glass: 'marimba', keys: 'stab', pluck: 'stab', blip: 'marimba', brass: 'stab', choir: 'stab', strings: 'warm' },
  languages: ['stab', 'marimba', 'saw', 'brass'],
  screens: {
    open: { kick: 'X.......X.......', clap: '............X...', bass: '0...............', arp: ['0...............', '0.......0.......', '0.....0.....0...', '0..0..0...4.....'], motif: [[0, 0, 7, 3], [0, 6, 7, 3], [1, 0, 11, 6], [2, 0, 9, 3], [2, 6, 9, 3], [3, 0, 14, 8]] },
    commits: { kick: 'X...X...X...X...', clap: '....X.......X...', bass: '0..0..0.0..0..0.', arp: '0.........0.....' },
    lines: { kick: 'X.....X...X.....', snare: '....X.......X...', perc: '..............xx', bass: '0.0...0..4....2.', arp: '..2.....4.......' },
    calendar: { kick: 'X.....X.....', clap: '....x.......', bass: '0.....4.....', arp: '2.....0.....' },
    streak: { kick: 'X...X...X...X...', hat: '..x...x...x...x.', bass: '0.0.0.0.0.0.0.0.', snare: '....X.......X...', arp: '0.....0.....2...', clap: '....x.......x.x.' },
    biggest: { kick: 'X.....x.........', snare: '........X.......', perc: '............x.xx', bass: '0.....0.........', arp: '0.........4.....' },
    clock: { kick: 'X.......x.......', perc: '....x.......x...', bass: '0.......4.......', arp: '4...............' },
    chrono: { kick: 'X...........', perc: '......o.....', bass: '0...........', arp: '........4...' },
    words: { kick: 'X.......X.x.....', clap: '....X.......X...', bass: '0.....2.0.....4.', arp: ['0..0............', '........2..4....'] },
    languages: { kick: 'X...X...X...X...', clap: '....X.......X...', bass: '0.......0.0.....', arp: '0.1.2.3.........' },
    repos: { kick: 'X.......X.......', snare: '....X.......X...', perc: '......x.......x.', bass: '0...0...2...2...', arp: '0.......4...2...' },
    pipes: { kick: 'X.X...X.X.X...X.', snare: '....X.......X...', perc: '..x...x...x..xxx', bass: '0.0...0.0.0...0.', after: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: '..x...x...x...x.', bass: '0...0...2...2...', arp: '0..2..4...7.....' } },
    net: { kick: 'X.......x...X.......', clap: '....x.........x.....', bass: '0.....0...2.....4...', arp: '0.....4.......2.....' },
    reviews: { kick: 'X.......X.......', clap: '....X.......X...', bass: '0.......4.......', arp: ['0.....0.........', '........4.....4.'] },
    growth: { kick: 'X.......x.......', bass: '0.......0.......', arp: '0...............', after: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: '..x...x...x...x.', bass: '0.0.0.0.2.2.4.4.', arp: '0..0..2...4..4..' } },
    archetype: { kick: 'X.......X...x...', snare: '........X.......', perc: 'x.x.x.x.x.x.xxxx', bass: '0.......0.......', arp: '0.....2.....4...' },
    badges: { kick: 'X...X...X...X...', clap: '....X.......X...', ohat: '..x...x...x...x.', bass: '.0..0..0.0..0...', arp: '0..2..4..7......' },
    print: { kick: 'X...X...X...', snare: '....X...x.x.', bass: '0.....4.....', arp: '0.....2.....' },
    share: { kick: 'X...X...X...X...', snare: '....X.......X...', clap: '....x.......x..x', ohat: '..x...x...x...x.', bass: '0.0.0.0.2.2.4.0.', arp: '0..0..2...4..2..', after: { kick: 'X...............', bass: '0...............', arp: '0...............' } },
  },
  other: { '4/4': { kick: 'X.......X.......', clap: '....X.......X...', bass: '0.....0...2.....', arp: '0.........4.....' }, '3/4': { kick: 'X.....X.....', clap: '....x.......', bass: '0.....4.....', arp: '2.....0.....' }, '6/8': { kick: 'X...........', perc: '......o.....', bass: '0...........', arp: '........4...' }, '5/4': { kick: 'X.......x...X.......', clap: '....x.........x.....', bass: '0.....0...2.....4...', arp: '0.....4.......2.....' } },
  trim: { open: 14, commits: -3, lines: -1.5, calendar: 2, streak: 0.5, biggest: 3.5, clock: 4, chrono: 11, words: 0.5, languages: -1.5, repos: -0.5, pipes: -6, net: 1, reviews: 3, growth: 2.5, archetype: 3, badges: -4, print: -2, share: -5.5 },
} satisfies DesignScore;
