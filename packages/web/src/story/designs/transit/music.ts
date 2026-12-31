/** A journey by train: the clatter of the wheels over the joints, a steady motorik pulse, vibraphone and the chime of a station. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'tight', v: 0.75 }, snare: { voice: 'brush', v: 0.85 }, clap: { voice: 'rim', v: 0.6 }, hat: { voice: 'hat', v: 0.45 }, ohat: { voice: 'ohat', v: 0.4 }, shaker: { voice: 'shaker', v: 0.5 }, perc: { voice: 'rail', v: 0.75 }, bass: { voice: 'saw', v: 0.6 }, arp: { voice: 'vibes', oct: 1, v: 0.6 } },
  lead: 'vibes', pad: { voice: 'warm', v: 0.4 }, tex: { kind: 'rumble', v: 0.5 }, tempo: 1, modes: { major: 'mixolydian', minor: 'dorian', lydian: 'major' }, chord: 'open',
  space: { room: 0.28, hall: 0.3, delay: 0.22, beats: 0.75, fb: 0.32 }, tone: 0.9, impact: 'chime', tick: 'wood',
  sub: { bell: 'vibes', glass: 'vibes', marimba: 'vibes', keys: 'vibes', blip: 'vibes', brass: 'vibes', choir: 'vibes', clap: 'rim', deep: 'tight' },
  languages: ['vibes', 'marimba', 'pluck', 'keys'],
  screens: {
    open: { kick: 'X...x...X...x...', perc: 'X..x....X..x....', bass: '0.0.0.0.0.0.0.0.', arp: '0.......4...7...', motif: [[0, 0, 11, 4], [0, 4, 9, 12], [2, 0, 11, 4], [2, 4, 9, 4], [2, 8, 7, 8], [3, 0, 14, 16]] },
    commits: { kick: 'X...X...X...X...', perc: 'X.x.....X.x.....', hat: '..x...x...x...x.', bass: '0.0.0.0.0.0.0.0.', arp: '0...2...4...2...' },
    lines: { kick: 'X...X...X...X...', snare: '....x.......x...', perc: 'X..x..x.X..x..x.', bass: '0.0.0.0.3.3.3.3.', arp: '..4...2...4...1.' },
    calendar: { meter: '4/4', kick: 'X...x...X...x...', perc: 'X.x.........X.x.', bass: '0...0...0...0...', arp: '0.2.4.2.........', prog: [0, 3, 4, 3, 0, 3, 1, 4] },
    streak: { kick: 'X...X...X...X...', hat: '..x...x...x...x.', bass: '0.0.0.0.0.0.0.0.', snare: '....X.......X...', arp: '0.2.4.2.0.2.4.7.', clap: '.......x.......x' },
    biggest: { kick: 'X.......X.......', perc: 'X...x...X...x...', snare: '........X.......', bass: '0...0...0...0...', arp: '0.......4.......' },
    clock: { kick: 'X...x...x...x...', perc: 'X..x............', bass: '0.......0.......', arp: '....4.......2...' },
    chrono: { kick: 'X.....x.....', perc: 'X.x.........', bass: '0.....0.....', arp: '4........2..' },
    words: { kick: 'X...X...X...X...', clap: '....x.......x...', perc: 'X.x.....X.x.....', bass: '0.0.0.0.2.2.2.2.', arp: ['4.2.0...........', '........2.4.7...'] },
    languages: { kick: 'X...X...X...X...', perc: 'X..x....X..x....', bass: '0.0.0.0.0.0.0.0.', arp: '0.1.2.4.0.1.2.4.' },
    repos: { kick: 'X...X...X...X...', perc: 'X.x.X.x.X.x.X.x.', shaker: 'x.x.x.x.x.x.x.x.', bass: '0.0.0.0.0.0.0.0.', arp: '0.....2.....4...' },
    pipes: { kick: 'X...X...X...X...', perc: 'XxxxX...XxxxX...', snare: '....x.......x...', bass: '00.000.000.000.0', after: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: '..x...x...x...x.', bass: '0.0.0.0.2.2.2.2.', arp: '0.2.4.7.4.2.4.7.' } },
    net: { kick: 'X...x...x...x...x...', perc: 'X.x.......X.x.......', bass: '0.0.0.0.0.0.0.0.0.0.', arp: '0...4...2...7...4...' },
    reviews: { kick: 'X...X...X...X...', perc: 'X..x....X..x....', clap: '....x.......x...', bass: '0.0.0.0.0.0.0.0.', arp: '0.4.....2.7.....' },
    growth: { kick: 'X.......X.......', perc: 'X.x.............', bass: '0...0...0...0...', arp: '0...2...4...7...', after: { kick: 'X...X...X...X...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '0.0.0.0.0.0.0.0.', arp: '0.2.4.7.0.2.4.7.' } },
    archetype: { kick: 'X...x...X...x...', perc: 'X..x....X..x....', snare: '............x...', bass: '0.0.0.0.0.0.0.0.', arp: '0...4...2...4...' },
    badges: { kick: 'X...X...X...X...', perc: 'X.x.....X.x.....', clap: '....x.......x...', hat: '..x...x...x...x.', bass: '0.0.0.0.0.0.0.0.', arp: '0.4.7.4.2.5.7.5.' },
    print: { meter: '4/4', kick: 'X...X...X...X...', perc: 'XxXxXxXxXxXxXxXx', bass: '0.0.0.0.0.0.0.0.', arp: '0.....4.....2...' },
    share: { kick: 'X...X...X...X...', perc: 'X..x....X..x..x.', snare: '....X.......X...', clap: '....x.......x...', hat: '..x...x...x...x.', bass: '0.0.0.0.2.2.4.4.', arp: '0.4.2.4.0.4.7.4.', after: { kick: 'X...............', bass: '0...............', arp: '0...............' } },
  },
  other: { '4/4': { kick: 'X...X...X...X...', perc: 'X..x....X..x....', bass: '0.0.0.0.0.0.0.0.', arp: '0...4...2...4...' }, '3/4': { kick: 'X...x...x...', perc: 'X.x.........', bass: '0.0.0.0.0.0.', arp: '4.....2.....' }, '6/8': { kick: 'X.....x.....', perc: 'X.x.........', bass: '0.....0.....', arp: '4.....2.....' }, '5/4': { kick: 'X...x...x...x...x...', perc: 'X.x.......X.x.......', bass: '0.0.0.0.0.0.0.0.0.0.', arp: '0...4...2...4...7...' } },
  trim: { open: 9, commits: 3.5, lines: 3.5, calendar: 6.5, streak: 8.5, biggest: 6, clock: 8, chrono: 8.5, words: 5, languages: 5, repos: 4.5, pipes: 1.5, net: 3.5, reviews: 3.5, growth: 7, archetype: 3.5, badges: 2.5, print: 2, share: 0.5 },
} satisfies DesignScore;
