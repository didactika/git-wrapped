/** A drawing table: marimba and pizzicato that shift against each other in exact patterns, and the ticks of a ruler and a pencil. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'soft', v: 0.55 }, snare: { voice: 'pencil', v: 0.9 }, clap: { voice: 'wood', v: 0.5 }, hat: { voice: 'ruler', v: 0.5 }, ohat: { voice: 'ruler', v: 0.55 }, shaker: { voice: 'pencil', v: 0.5 }, perc: { voice: 'ruler', v: 0.75 }, bass: { voice: 'pizz', v: 0.8 }, arp: { voice: 'marimba', oct: 1, v: 0.65 } },
  lead: 'marimba', pad: { voice: 'glass', v: 0.3 }, tempo: 1.02, modes: { major: 'lydian', minor: 'dorian', mixolydian: 'lydian', harmonicMinor: 'dorian' }, chord: 'open',
  space: { room: 0.3, hall: 0.12, delay: 0.2, beats: 0.75, fb: 0.3 }, tone: 1, impact: 'wood', tick: 'ruler',
  sub: { bell: 'marimba', glass: 'marimba', keys: 'marimba', pluck: 'pizz', blip: 'pizz', brass: 'pizz', choir: 'marimba', strings: 'glass', clap: 'wood', deep: 'soft' },
  languages: ['marimba', 'pizz', 'kalimba', 'vibes'],
  screens: {
    open: { perc: 'x.......x.......', bass: '0.....0.....0...', arp: ['0...........4...', '0.....2.....4...', '0..2..4..5..4...', '0..2..4..5..6..4'], motif: [[1, 0, 7, 3], [1, 3, 9, 3], [1, 6, 11, 6], [3, 0, 11, 3], [3, 3, 13, 3], [3, 6, 14, 10]] },
    commits: { kick: 'X.......X.......', perc: 'x...x...x...x...', bass: '0.....0.....0...', arp: '0.2.4.0.2.4.0.2.' },
    lines: { perc: 'x..x..x..x..x..x', snare: '......x.......x.', bass: '0...0..4....2...', arp: '4..2..0..5..2..1' },
    calendar: { perc: 'x.....x.....', bass: '0.......4...', arp: '0.2.4.5.4.2.' },
    streak: { kick: 'X.......X.......', hat: 'x.x.x.x.x.x.x.x.', bass: '0.....0.....0.4.', snare: '....x.......x...', arp: '0.4.2.0.4.2.0.4.', clap: '...x......x.....' },
    biggest: { kick: 'X.........X.....', clap: '........X.......', perc: 'x.....x.....x...', bass: '0.........0..0..', arp: '0.....2.....4...' },
    clock: { perc: 'X...x...x...x...', bass: '0.......4.......', arp: '4.....2.....0...' },
    chrono: { perc: 'x.....x.....', bass: '0...........', arp: '4....2....0.' },
    words: { clap: '....x.......x...', perc: 'x.....x.x.....x.', bass: '0..2..4.0..2..4.', arp: ['0..4..2..5......', '......2..4..1..3'] },
    languages: { perc: 'x...x...x...x...', bass: '0.....2.....4...', arp: '0.1.2.3.4.5.6.7.' },
    repos: { kick: 'X.......x.......', perc: '..x...x...x...x.', bass: '0...4...2...4...', arp: '0..2..4..2..0...' },
    pipes: { kick: 'X...X...X...X...', perc: 'x.xx.xx.x.xx.xx.', snare: '....x.......x...', bass: '0..0..0..0..0..0', after: { kick: 'X.......X.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.....4.....2...', arp: '0.2.4.7.4.2.0.4.' } },
    net: { perc: 'x...x...x...x...x...', bass: '0.....0.....0.....0.', arp: '0..4..2..5..1..6..3.' },
    reviews: { kick: 'X.......X.......', perc: ['x.x.....x.x.....', '....x.x.....x.x.'], bass: '0.......4.......', arp: '0.0.....4.4.....' },
    growth: { bass: '0.......4.......', arp: '0..2..4.........', perc: 'x.......x.......', after: { kick: 'X.......X.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0..0..4.0..0..4.', arp: '0.2.4.5.7.5.4.2.' } },
    archetype: { kick: 'X.......X.......', perc: 'x.x.x.x.x.x.x.x.', bass: '0.....0.....4...', arp: '0..2..4..2..4..7' },
    badges: { kick: 'X...X...X...X...', clap: '....x.......x...', hat: '..x...x...x...x.', bass: '0..0..4..0..0...', arp: ['0.2.4.5.7.......', '7.5.4.2.0.......'] },
    print: { perc: 'x.x.x.x.x.x.', kick: 'X...........', bass: '0...4...2...', arp: '0.4.2.5.4.6.' },
    share: { kick: 'X...X...X...X...', clap: '....X.......X...', perc: 'x..x..x..x..x.x.', hat: 'x.x.x.x.x.x.x.x.', bass: '0..0..4.2..2..4.', arp: '0.2.4.7.2.4.7.4.', after: { kick: 'X...............', bass: '0...............', arp: '0...............' } },
  },
  other: { '4/4': { perc: 'x..x..x..x..x...', bass: '0.....0.....4...', arp: '0.2.4.0.2.4.0.2.' }, '3/4': { perc: 'x.....x.....', bass: '0.......4...', arp: '0.2.4.2.0.2.' }, '6/8': { perc: 'x.....x.....', bass: '0...........', arp: '4....2....0.' }, '5/4': { perc: 'x...x...x...x...x...', bass: '0.....0.....0.....0.', arp: '0..4..2..5..1..6..3.' } },
  trim: { open: -1, commits: -5.5, lines: 14, calendar: -6.5, streak: -3.5, biggest: -7, clock: -6.5, chrono: -6.5, words: -6.5, languages: 7.5, repos: -7, pipes: -15, net: -6, reviews: 15, growth: -3, archetype: -4.5, badges: -6.5, print: 9, share: -7 },
} satisfies DesignScore;
