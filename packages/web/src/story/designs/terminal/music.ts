/** A console at night: keys being typed, square blips, a sine under them and the hum of the machines. Dry and sparse. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'soft', v: 0.7 }, snare: { voice: 'key2', v: 0.8 }, clap: { voice: 'key2', v: 0.6 }, hat: { voice: 'key', v: 0.5 }, ohat: { voice: 'click', v: 0.5 }, shaker: { voice: 'key', v: 0.45 }, perc: { voice: 'key', v: 0.85 }, bass: { voice: 'sub', v: 0.8 }, arp: { voice: 'beep', oct: 1, v: 0.6 } },
  lead: 'beep', pad: { voice: 'hum', v: 0.55 }, tex: { kind: 'hum', v: 0.6 }, tempo: 0.9, modes: { major: 'mixolydian', lydian: 'mixolydian' }, chord: 'sus',
  space: { room: 0.14, hall: 0.06, delay: 0.14, beats: 0.75, fb: 0.28 }, tone: 0.75, entry: 'riser', impact: 'beep', tick: 'key',
  sub: { bell: 'beep', glass: 'beep', marimba: 'beep', keys: 'beep', pluck: 'beep', blip: 'beep', brass: 'pulse', choir: 'pulse', strings: 'hum', clap: 'key2', deep: 'soft' },
  languages: ['beep', 'pulse', 'blip', 'tri'],
  screens: {
    open: { perc: ['x.x..xx.........', 'xx.x.x..x.......', 'x..xx.x.xx......'], kick: 'X...............', bass: '0.......0.......', arp: '..........0...4.', motif: [[1, 8, 4, 2], [1, 10, 7, 2], [2, 8, 9, 2], [3, 0, 7, 2], [3, 2, 11, 2], [3, 4, 14, 8]] },
    commits: { kick: 'X.......X.......', perc: 'x.xx.x.xx.x.x.xx', bass: '0...0...0...0...', arp: '0..0..4.0..2....' },
    lines: { kick: 'X.........x.....', snare: '....X.......X...', perc: 'xx.x..x.xx.x..x.', bass: '0.....0...4.....', arp: '....2.......0.0.' },
    calendar: { perc: 'x..x..x..x.x', kick: 'X...........', bass: '0...........', arp: '0.2.4.......' },
    streak: { kick: 'X...X...X...X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0..0..0.0..0..0.', snare: '....X.......X...', arp: '0.4.0.4.2.4.0.7.', clap: '..............xx' },
    biggest: { kick: 'X.........X.....', snare: '........X.......', perc: 'x.......x...xx..', bass: '0.........0.....', arp: '............0...' },
    clock: { perc: 'x...x...x...x...', bass: '0.......0.......', arp: '4...............' },
    chrono: { perc: 'x.....x.....', bass: '0...........', arp: '......4.....' },
    words: { clap: '............x...', perc: ['xxx.x.xx........', 'x.xxxx..x.x.....'], kick: 'X.......x.......', bass: '0.......2.......', arp: '.......0..4..2..' },
    languages: { kick: 'X.......X.......', shaker: '..x...x...x...x.', bass: '0.......2.......', arp: '0..1..2..3..4...' },
    repos: { kick: 'X.......X.......', snare: '............x...', perc: 'x...x...x.x.x...', bass: '0...2...1...2...', arp: '0.......4..2....' },
    pipes: { kick: 'X...X...X...X...', perc: 'x.xx..xx.xx..x.x', hat: '..x...x...x...x.', bass: '0..0..0..0..0.0.', after: { kick: 'X.......X.......', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.......2.......', arp: '0.2.4.7.0.2.4.7.' } },
    net: { kick: 'X.........x.........', perc: '..x.....x.....x.....', bass: '0.........2.........', arp: '0....4......2..7....' },
    reviews: { kick: 'X.......X.......', perc: ['xx.xxx.x.xx.x.X.', 'x.xx.xxxx.x.xxX.'], bass: '0.......0.......', arp: '0.......2.......' },
    growth: { bass: '0.......2.......', arp: '0...1...2...3...', kick: 'X...............', perc: '........x.x.x.x.', after: { kick: 'X.......X.......', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0...0...2...2...', arp: '0.1.2.3.4.5.6.7.' } },
    archetype: { kick: 'X.......X.......', snare: '............x...', perc: 'x.x.....x.x.x...', bass: '0.......0.......', arp: '0...2...4...2...' },
    badges: { kick: 'X...X...X...X...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0..0....0..0....', arp: '0247............' },
    print: { perc: 'xxxxxxxxxxxx', kick: 'X...x...x...', bass: '0.....4.....', arp: '....2.....0.' },
    share: { kick: 'X...X...X...X...', clap: '....X.......X...', perc: 'x.xxx.x.x.xxx.x.', bass: '0..0..0.2..2..4.', arp: '0.2.4.7.4.2.0.2.', after: { kick: 'X...............', bass: '0...............', arp: '0...............' } },
  },
  other: { '4/4': { kick: 'X.......x.......', perc: 'x.xx..x.x.xx..x.', bass: '0.......2.......', arp: '....0.......4...' }, '3/4': { perc: 'x..x.x......', bass: '0...........', arp: '....4...2...' }, '6/8': { perc: 'x.....x..x..', bass: '0...........', arp: '......2.....' }, '5/4': { kick: 'X.........x.........', perc: 'x.x.......x.x.......', bass: '0.........2.........', arp: '....4.........2.....' } },
  trim: { open: 5.5, commits: -1, lines: 2, calendar: 0, streak: 1.5, biggest: -2, clock: -0.5, chrono: 2.5, words: 0, languages: 0, repos: -2, pipes: -4.5, net: -0.5, reviews: 4, growth: 2.5, archetype: 1.5, badges: -3, print: 2, share: -4 },
} satisfies DesignScore;
