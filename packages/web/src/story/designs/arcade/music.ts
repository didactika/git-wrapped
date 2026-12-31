/** A game of blocks: the pulse waves of a sound chip, a triangle bass, noise drums, quick arpeggios and the sound of a coin. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'nkick', v: 0.85 }, snare: { voice: 'nsnare', v: 0.75 }, clap: { voice: 'nsnare', v: 0.55 }, hat: { voice: 'nhat', v: 0.55 }, ohat: { voice: 'nhat', v: 0.6 }, shaker: { voice: 'nhat', v: 0.45 }, perc: { voice: 'nhat', v: 0.65 }, bass: { voice: 'tri', v: 0.85 }, arp: { voice: 'pulse', oct: 1, v: 0.5 } },
  lead: 'pulse', pad: { voice: 'chip', v: 0.35 }, tempo: 1.14, modes: { dorian: 'mixolydian' }, chord: 'triad',
  space: { room: 0.12, hall: 0.04, delay: 0.18, beats: 0.75, fb: 0.25 }, tone: 1, impact: 'coin', tick: 'pulse',
  sub: { bell: 'pulse', glass: 'pulse', marimba: 'pulse', keys: 'pulse', pluck: 'pulse', blip: 'pulse', brass: 'pulse', choir: 'pulse', strings: 'chip', clap: 'nsnare', deep: 'nkick' },
  languages: ['pulse', 'beep', 'tri', 'blip'],
  screens: {
    open: { kick: 'X.......X.......', snare: '............xxxx', bass: '0.......4.......', arp: '0.2.4.7.0.2.4.7.', motif: [[0, 0, 7, 2], [0, 2, 9, 2], [0, 4, 11, 4], [1, 0, 14, 8], [2, 0, 11, 2], [2, 2, 14, 2], [2, 4, 16, 4], [3, 0, 14, 12]] },
    commits: { kick: 'X.....x.X.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.4.0.4.0.4.0.4.', arp: '0247024702470247' },
    lines: { kick: 'X..x....x.x.....', snare: '....x.......x..x', hat: '..x...x...x...x.', bass: '0..0.4..0..0.2..', arp: '4.2.0...5.4.2...' },
    calendar: { kick: 'X.....x.....', perc: '..x...x...x.', bass: '0...4...2...', arp: '0.2.4.7.4.2.' },
    streak: { kick: 'X...X...X...X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.4.0.4.0.4.0.4.', snare: '....X.......X...', arp: '0.2.4.7.0.2.4.7.', clap: '..............x.' },
    biggest: { kick: 'X.x.....X.......', snare: '........X.......', perc: 'x.x.x.x.x.x.x.x.', bass: '0.0.0...0.0.....', arp: '7.5.4.2.0.......' },
    clock: { perc: 'x...x...x...x...', kick: 'X...............', bass: '0...4...0...4...', arp: '7...........4...' },
    chrono: { kick: 'X...........', bass: '0.....4.....', arp: '0..2..4..7..' },
    words: { kick: 'X.......x.x.....', clap: '....x.......x...', hat: '..x...x...x...x.', bass: '0...4...2...4...', arp: ['0.0.4...2.2.....', '4.5.4...2.0.....'] },
    languages: { kick: 'X.......X.......', hat: 'x.x.x.x.x.x.x.x.', bass: '0...0...4...4...', arp: '01234567........' },
    repos: { kick: 'X...X...X...X...', snare: '....x.......x...', bass: '0.2.4.2.0.2.4.2.', arp: '0...4...7...4...' },
    pipes: { kick: 'X...X...X...X...', snare: '....x.......x...', perc: 'x..x..x.x..x..x.', hat: 'x.x.x.x.x.x.x.x.', bass: '0.00.0.00.00.0.0', after: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.4.0.4.2.4.2.4.', arp: '024702470247457.' } },
    net: { kick: 'X.......x...X.......', hat: '..x...x...x...x...x.', bass: '0...4...0...4...2...', arp: '0.4.....2.7.....5...' },
    reviews: { kick: 'X.......X.......', snare: '....x.......x...', hat: 'xxx.xxx.xxx.xxx.', bass: '0...4...0...4...', arp: '0.0.4.4.2.2.5.5.' },
    growth: { bass: '0.......4.......', arp: '0.2.4.7.0.2.4.7.', kick: 'X.......x.......', hat: 'x...x...x...x...', after: { kick: 'X...X...X...X...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.4.0.4.0.4.0.4.', arp: '0247024702470247' } },
    archetype: { kick: 'X.......X...x...', snare: '....x.......x...', perc: 'x.xxx.xxx.xxx.xx', bass: '0...0...4...4...', arp: '0.4.2.4.0.4.2.7.' },
    badges: { kick: 'X...X...X...X...', clap: '....x.......x...', hat: '..x...x...x...x.', ohat: '..............x.', bass: '0.4.0.4.2.4.2.4.', arp: ['0245675745420247', '7765420245675754'] },
    print: { perc: 'xxxxxxxxxxxx', kick: 'X...x...x...', snare: '........x...', bass: '0.4.0.4.0.4.', arp: '0.2.4.7.4.2.' },
    share: { kick: 'X...X...X...X...', snare: '....X.......X...', clap: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', ohat: '..x...x...x...x.', bass: '0.4.0.4.0.4.0.4.', arp: '0247245724570247', after: { kick: 'X...............', bass: '0...............', arp: '0...............' } },
  },
  other: { '4/4': { kick: 'X.......x.x.....', snare: '....x.......x...', bass: '0...4...0...4...', arp: '0.2.4.7.4.2.0.2.' }, '3/4': { kick: 'X.....x.....', bass: '0...4...4...', arp: '0.2.4.7.4.2.' }, '6/8': { kick: 'X...........', bass: '0.....4.....', arp: '0..4..7..4..' }, '5/4': { kick: 'X.......x...X.......', bass: '0...4...0...4...2...', arp: '0.4.2.7.....4.5.....' } },
  trim: { open: 7.5, commits: -3, lines: -1, calendar: 1, streak: 3, biggest: -1, clock: 1, chrono: 2.5, words: 1, languages: 0.5, repos: -2, pipes: -3.5, net: 0.5, reviews: 1, growth: 2.5, archetype: 1, badges: -4, print: -2, share: -2.5 },
} satisfies DesignScore;
