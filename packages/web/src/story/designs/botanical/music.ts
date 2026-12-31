/** A herbarium: thumb piano and plucked strings, seeds shaken softly, warm chords and a breeze, unhurried and in threes. */
import type { DesignScore } from '../../../audio/design';

export default {
  kit: { kick: { voice: 'heart', v: 0.55 }, snare: { voice: 'brush', v: 0.7 }, clap: { voice: 'wood', v: 0.4 }, hat: { voice: 'seed', v: 0.55 }, ohat: { voice: 'seed', v: 0.6 }, shaker: { voice: 'seed', v: 0.65 }, perc: { voice: 'wood', v: 0.45 }, bass: { voice: 'pluck', v: 0.75 }, arp: { voice: 'kalimba', oct: 1, v: 0.7 } },
  lead: 'kalimba', pad: { voice: 'warm', v: 0.55 }, tex: { kind: 'breeze', v: 0.5 }, tempo: 0.82, modes: { minor: 'dorian', harmonicMinor: 'dorian', mixolydian: 'major' }, chord: 'seventh',
  space: { room: 0.3, hall: 0.4, delay: 0.14, beats: 1.5, fb: 0.28 }, tone: 0.85, entry: 'swell', impact: 'wood', tick: 'kalimba',
  sub: { bell: 'kalimba', glass: 'kalimba', marimba: 'kalimba', keys: 'kalimba', blip: 'pluck', brass: 'pluck', choir: 'choir', clap: 'wood', deep: 'heart' },
  languages: ['kalimba', 'pluck', 'marimba', 'pizz'],
  screens: {
    open: { meter: '6/8', shaker: '......o.....', bass: '0.....2.....', arp: ['0..2..4.....', '2..4..5.....', '0..2..4..5..', '4..5..6..7..'], motif: [[0, 0, 7, 6], [0, 6, 9, 6], [1, 0, 11, 12], [2, 0, 9, 6], [2, 6, 11, 6], [3, 0, 14, 12]] },
    commits: { meter: '6/8', kick: 'X.....x.....', shaker: 'x.ox.ox.ox.o', bass: '0.....4.....', arp: '0.2.4.0.2.4.' },
    lines: { meter: '6/8', perc: '......x.....', shaker: 'x..x..x..x..', bass: '0....4...2..', arp: '4.2.0.5.4.2.' },
    calendar: { shaker: '....x.....x.', bass: '0...........', arp: '0...2...4...' },
    streak: { meter: '6/8', kick: 'X.....X.....', hat: 'x.x.x.x.x.x.', bass: '0..4..0..4..', snare: '......x.....', arp: '024024024245', clap: '.........x.x' },
    biggest: { kick: 'X.......x.......', snare: '........o.......', perc: 'x.......x.......', bass: '0.......0...4...', arp: '0...........2...' },
    clock: { meter: '6/8', perc: 'x..x..x..x..', bass: '0...........', arp: '4.....2.....' },
    chrono: { kick: 'X...........', bass: '0...........', arp: '....4.....1.' },
    words: { meter: '6/8', clap: '......x.....', shaker: 'x.xx.xx.xx.x', bass: '0.....2..4..', arp: ['0.1.....2.3.', '....4.3...2.'] },
    languages: { meter: '6/8', kick: 'X.....x.....', shaker: '...x.....x..', bass: '0.....2.....', arp: '0.1.2.3.4.5.' },
    repos: { meter: '6/8', kick: 'X.....x.....', shaker: 'x.x.x.x.x.x.', bass: '0..2..1..2..', arp: '..0...1...2.' },
    pipes: { meter: '6/8', kick: 'X..x..X..x..', perc: 'x.x..x.x.x.x', bass: '0.0..0.0.0..', after: { kick: 'X.....X.....', hat: 'x.x.x.x.x.x.', snare: '......x.....', bass: '0.....4.....', arp: '024.245.457.' } },
    net: { shaker: '..x...x...x...x...x.', bass: '0.........4.........', arp: '0...4...2...5...1...' },
    reviews: { meter: '6/8', perc: 'x.....x.x...', shaker: '...x.....x..', bass: '0.....4.....', arp: ['0.2.........', '......4.2...'] },
    growth: { meter: '6/8', bass: '0.....2.....', arp: '0..2..4..5..', shaker: '......x.....', after: { kick: 'X.....X.....', snare: '......x.....', hat: 'x.ox.ox.ox.o', bass: '0..0..4..4..', arp: '024.245.457.' } },
    archetype: { meter: '6/8', kick: 'X.....X.....', snare: '......o.....', shaker: 'x..x..x..x..', bass: '0.....0.....', arp: '0.2.4.2.4.7.' },
    badges: { meter: '6/8', kick: 'X.....X.....', clap: '......x.....', shaker: 'xxxxxxxxxxxx', bass: '0..4..2..4..', arp: ['0.2.4.5.6.7.', '7.6.5.4.2.0.'] },
    print: { perc: 'x..x..x..x..', shaker: 'x.x.x.x.x.x.', bass: '0.....4.....', arp: '4.2.0.5.2.3.' },
    share: { meter: '6/8', kick: 'X.....X.....', clap: '......X.....', shaker: 'x.ox.ox.ox.o', hat: '...x.....x..', bass: '0..0..4..2..', arp: '024.457.245.', after: { kick: 'X...........', bass: '0...........', arp: '0...........' } },
  },
  other: { '4/4': { shaker: '..x...x...x...x.', bass: '0.......4.......', arp: '0..2..4.....2...' }, '3/4': { shaker: '....x.....x.', bass: '0...........', arp: '0...2...4...' }, '6/8': { shaker: '...x.....x..', bass: '0.....4.....', arp: '0..2..4..2..' }, '5/4': { shaker: '..x...x...x...x...x.', bass: '0.........4.........', arp: '0...4...2...5...1...' } },
  trim: { open: 14.5, commits: 6.5, lines: 7.5, calendar: 9.5, streak: 7.5, biggest: 10, clock: 10.5, chrono: 11, words: 8, languages: 12.5, repos: 7, pipes: 3, net: 8, reviews: 11.5, growth: 8, archetype: 8, badges: 4.5, print: 6, share: 2.5 },
} satisfies DesignScore;
