/** A lounge: electric piano, double bass that walks, brushes and a swing. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'soft', v: 0.45 }, snare: { voice: 'brush', v: 0.9 }, clap: { voice: 'rim', v: 0.55 }, hat: { voice: 'brush', v: 0.55 }, ohat: { voice: 'ohat', v: 0.35 }, shaker: { voice: 'brush', v: 0.45 }, perc: { voice: 'rim', v: 0.5 }, bass: { voice: 'upright', v: 0.85 }, arp: { voice: 'keys', oct: 1, v: 0.65 } },
  lead: 'vibes', pad: { voice: 'ep', v: 0.6 }, tempo: 0.96, swing: 0.3, modes: { minor: 'dorian', harmonicMinor: 'dorian', phrygian: 'dorian' }, chord: 'seventh',
  space: { room: 0.42, hall: 0.18, delay: 0.1, beats: 0.75, fb: 0.22 }, tone: 0.8, impact: 'pop', tick: 'rim',
  sub: { bell: 'vibes', glass: 'vibes', marimba: 'keys', pluck: 'keys', blip: 'keys', brass: 'vibes', choir: 'vibes', strings: 'ep', clap: 'rim', deep: 'soft' },
  languages: ['keys', 'vibes', 'upright', 'rhodes'],
  screens: {
    open: { kick: 'X...............', hat: 'x...x.x.x...x.x.', bass: '0...1...2...1...', arp: '......2.....4...', motif: [[0, 0, 9, 6], [0, 6, 11, 2], [0, 8, 13, 8], [1, 0, 11, 12], [2, 0, 9, 6], [2, 6, 7, 2], [2, 8, 9, 8], [3, 0, 14, 16]] },
    commits: { kick: 'X...x...X...x...', hat: 'x...x.x.x...x.x.', snare: '....o.......o...', bass: '0...1...2...4...', arp: '..2...........31' },
    lines: { kick: 'X.........x.....', snare: '....x.......x..o', hat: 'x.x.x.x.x.x.x.x.', bass: '0...2...1...2...', arp: '...3......2..1..' },
    calendar: { kick: 'X...........', hat: 'x...x.x.x.x.', bass: '0...1...2...', arp: '....2...3...' },
    streak: { kick: 'X...x...X...x...', hat: 'x...x.x.x...x.x.', bass: '0...1...2...4...', snare: '....x.......x...', arp: '..1...2...3...21', clap: '..........x.....' },
    biggest: { kick: 'X.........x.....', clap: '........x.......', hat: 'x.......x.......', bass: '0.....0...2.....', arp: '..........1.....' },
    clock: { perc: '....x.......x...', hat: 'x...x.x.x...x.x.', bass: '0.......2.......', arp: '..............2.' },
    chrono: { snare: '......o.....', bass: '0.....2.....', arp: '...4.....1..' },
    words: { clap: '....x.......x...', shaker: 'x.x.x.x.x.x.x.x.', bass: '0..0..2...4...1.', arp: ['..1.3.....2.....', '..........3.1.2.'] },
    languages: { hat: 'x...x.x.x...x.x.', bass: '0...1...2...1...', arp: '0.1.2.3.4.3.2.1.' },
    repos: { kick: 'X...x...X...x...', snare: '....o.......o..x', hat: 'x...x.x.x...x.x.', bass: '0...2...4...2...', arp: '..0...1.....2...' },
    pipes: { kick: 'X...x...X...x...', perc: '...x..x....x..x.', hat: 'x.x.x.x.x.x.x.x.', bass: '0.0...0.0.0...0.', after: { kick: 'X...x...X...x...', snare: '....x.......x...', hat: 'x...x.x.x...x.x.', bass: '0...1...2...4...', arp: '..2.4...1.3...42' } },
    net: { kick: 'X.........x.........', hat: 'x...x.x.x...x...x.x.', clap: '....x.........x.....', bass: '0...2...4...2...1...', arp: '..3.....1.....2..4..' },
    reviews: { kick: 'X.......X.......', perc: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0...2...1...2...', arp: ['0.2.............', '........3.1.....'] },
    growth: { bass: '0.......2.......', arp: '..2.......3.....', hat: 'x...x...x...x...', after: { kick: 'X...x...X...x...', snare: '....x.......x...', hat: 'x...x.x.x...x.x.', bass: '0...1...2...4...', arp: '..1.2...3.4...21' } },
    archetype: { kick: 'X.......x.......', snare: '....o.......o...', hat: 'x...x.x.x...x.x.', bass: '0...1...2...4...', arp: '..2...4...1...3.' },
    badges: { kick: 'X...x...X...x...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', ohat: '..............x.', bass: '0...4...2...4...', arp: '..0.2.4...4.5.7.' },
    print: { hat: 'x...x.x.x.x.', snare: '........x...', bass: '0...2...4...', arp: '..3.....1...' },
    share: { kick: 'X...x...X...x...', snare: '....x.......x..x', clap: '....x.......x...', hat: 'x...x.x.x...x.x.', bass: '0...1...2...4...', arp: '..0...2...4..5.7', after: { kick: 'X...............', bass: '0...............', arp: '0...............' } },
  },
  other: { '4/4': { hat: 'x...x.x.x...x.x.', bass: '0...1...2...1...', arp: '..2.......3...1.' }, '3/4': { hat: 'x...x.x.x.x.', bass: '0...1...2...', arp: '....2...3...' }, '6/8': { snare: '......o.....', bass: '0.....2.....', arp: '...4.....1..' }, '5/4': { hat: 'x...x.x.x...x...x.x.', bass: '0...2...4...2...1...', arp: '..3.....1.....2..4..' } },
  trim: { open: 15, commits: 9, lines: 11, calendar: 12, streak: 15, biggest: 13.5, clock: 15, chrono: 15, words: 10, languages: 7, repos: 10.5, pipes: 7, net: 8, reviews: 11, growth: 14, archetype: 11.5, badges: 6, print: 11, share: 5.5 },
} satisfies DesignScore;
