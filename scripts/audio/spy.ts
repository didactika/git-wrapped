/**
 * Runs in the page before anything else: counts the audio contexts and taps the sound that reaches the speakers, so that
 * "it plays" is measured, not assumed.
 */
export function spyOnAudio(): void {
  const Original = window.AudioContext;
  const spy: Window['__ac'] = { created: 0, closed: 0, states: [], peak: 0, window: [] };
  window.__ac = spy;
  window.AudioContext = class extends Original {
    constructor(options?: AudioContextOptions) {
      super(options);
      spy.created++;
      spy.ctx = this;
    }
    close(): Promise<void> {
      spy.closed++;
      return super.close();
    }
  };
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => AudioNode;
  const tapped = new WeakSet<AudioNode>();
  AudioNode.prototype.connect = function (this: AudioNode, destination: unknown, ...rest: unknown[]): AudioNode {
    const result = connect.call(this, destination, ...rest);
    if (destination instanceof AudioDestinationNode && !tapped.has(this)) {
      tapped.add(this);
      const analyser = this.context.createAnalyser();
      analyser.fftSize = 2048;
      connect.call(this, analyser);
      const buffer = new Float32Array(2048);
      spy.an = analyser;
      spy.buf = buffer;
      setInterval(() => {
        try {
          analyser.getFloatTimeDomainData(buffer);
          let peak = 0;
          let squares = 0;
          for (const value of buffer) {
            peak = Math.max(peak, Math.abs(value));
            squares += value * value;
          }
          spy.peak = Math.max(spy.peak, peak);
          spy.window.push(Math.sqrt(squares / buffer.length));
          if (spy.window.length > 400) spy.window.shift();
        } catch {
          /* a closed context has nothing to read */
        }
      }, 25);
    }
    return result;
  } as typeof AudioNode.prototype.connect;
}
