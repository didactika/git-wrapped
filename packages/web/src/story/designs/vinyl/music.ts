/** A record that has been played a lot: swung drums with a dull snare, an electric piano that wavers, a round bass and crackle. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'deep', v: 0.7 }, snare: { voice: 'lofi', v: 0.85 }, clap: { voice: 'lofi', v: 0.55 }, hat: { voice: 'dust', v: 0.65 }, ohat: { voice: 'dust', v: 0.8 }, shaker: { voice: 'dust', v: 0.55 }, perc: { voice: 'rim', v: 0.45 }, bass: { voice: 'sub', v: 0.85 }, arp: { voice: 'rhodes', oct: 1, v: 0.65 } },
  lead: 'rhodes', pad: { voice: 'ep', v: 0.6 }, tex: { kind: 'crackle', v: 0.6 }, tempo: 0.8, swing: 0.24, modes: { minor: 'dorian', mixolydian: 'major', harmonicMinor: 'dorian', phrygian: 'minor' }, chord: 'seventh',
  space: { room: 0.3, hall: 0.2, delay: 0.16, beats: 0.75, fb: 0.3 }, tone: 0.55, drive: 0.12, impact: 'boom', tick: 'rim',
  sub: { bell: 'rhodes', glass: 'rhodes', marimba: 'rhodes', keys: 'rhodes', pluck: 'rhodes', blip: 'rhodes', brass: 'rhodes', choir: 'choir', strings: 'ep', clap: 'lofi' },
  languages: ['rhodes', 'keys', 'upright', 'vibes'],
  screens: {
    open: { kick: 'X.........x.....', snare: '............X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.........0.....', arp: ['0...............', '0.........2.....', '0.....2...4.....', '0..2..4...5..4..'], motif: [[0, 0, 9, 10], [1, 0, 8, 4], [1, 4, 7, 12], [2, 0, 11, 10], [3, 0, 9, 16]] },
    commits: { kick: 'X......x..x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0......0..2.....', arp: '2......4..1.....' },
    lines: { kick: 'X.x.......x..x..', snare: '....X.......X..o', hat: 'x.x.x.xxx.x.x.x.', bass: '0.0.......4..2..', arp: '...2...3......1.' },
    calendar: { kick: 'X.......x...', snare: '......X.....', hat: 'x.x.x.x.x.x.', bass: '0.......2...', arp: '2.....4.....' },
    streak: { kick: 'X.....x.X.x.....', hat: 'x.x.x.x.x.x.x.x.', bass: '0.....0.0.4...2.', snare: '....X.......X...', arp: '0..2..4...2..1..', clap: '............x..x' },
    biggest: { kick: 'X.........X...x.', snare: '........X.......', hat: 'x...x...x...x...', bass: '0.........0...4.', arp: '......1.........' },
    clock: { kick: 'X.......x.......', perc: '....x.......x...', hat: 'x...x...x...x...', bass: '0.......4.......', arp: '4.........2.....' },
    chrono: { kick: 'X.....x.....', bass: '0...........', arp: '..4.....1...' },
    words: { kick: 'X.....x...x.....', clap: '....X.......X...', shaker: 'x.x.x.x.x.x.x.x.', bass: '0.....2...0...4.', arp: ['0..1.....2......', '.....3..2...1...'] },
    languages: { kick: 'X.......x.x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.......2.0.....', arp: '0.1.2.3.4.5.....' },
    repos: { kick: 'X..x......x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0..2......1...2.', arp: '....0.....2..1..' },
    pipes: { kick: 'X..x..x.X..x..x.', snare: '....X.......X...', perc: '..x.....x...x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0..0..0.0..0..0.', after: { kick: 'X.....x...x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.xx', bass: '0.....4...2...4.', arp: '0..2..4.....7...' } },
    net: { kick: 'X.........x...x.....', snare: '....X.........X.....', hat: 'x.x.x.x.x.x.x.x.x.x.', bass: '0.........2...4.....', arp: '..0.....3.......1...' },
    reviews: { kick: 'X.........x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.......4.......', arp: ['0..2............', '.........4..2...'] },
    growth: { bass: '0.......2.......', arp: '0.........3.....', hat: 'x...x...x...x...', after: { kick: 'X.....x...x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.....0...4...2.', arp: '0..2..4..5..4...' } },
    archetype: { kick: 'X.....x.X.......', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.....0.0.....4.', arp: '0.....2...4.....' },
    badges: { kick: 'X...x...X...x...', clap: '....X.......X...', hat: '..x...x...x...x.', ohat: '..............x.', bass: '0..0....4..2....', arp: '0..2..4..5..7...' },
    print: { kick: 'X.....x.....', snare: '......X.....', hat: 'xxxxxxxxxxxx', bass: '0.....2.....', arp: '4..2..5.....' },
    share: { kick: 'X.....x.X.x.....', snare: '....X.......X...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', ohat: '..............x.', bass: '0.....0.0.4...2.', arp: '0..2..4..7..4...', after: { kick: 'X...............', bass: '0...............', arp: '0...............' } },
  },
  other: { '4/4': { kick: 'X.......x.x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.......2.0.....', arp: '0.....2...4.....' }, '3/4': { kick: 'X.......x...', snare: '......X.....', bass: '0.......2...', arp: '2.....4.....' }, '6/8': { kick: 'X.....x.....', bass: '0...........', arp: '..4.....1...' }, '5/4': { kick: 'X.........x...x.....', snare: '....X.........X.....', bass: '0.........2...4.....', arp: '..0.....3.......1...' } },
  trim: { open: 6.5, commits: -3.5, lines: -5, calendar: -1.5, streak: 3.5, biggest: -2.5, clock: -0.5, chrono: 4, words: -4, languages: -1.5, repos: -4.5, pipes: -6, net: -2.5, reviews: 0.5, growth: 3, archetype: -1, badges: -5.5, print: -2.5, share: -7 },
} satisfies DesignScore;
