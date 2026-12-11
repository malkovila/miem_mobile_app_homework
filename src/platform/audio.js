/** The Web Audio implementation is replaceable; no audio resources live in the UI. */
export function createStationAudio() {
  let context,
    gain,
    source,
    key = '';
  return {
    sync(state, active) {
      const playing = !!(active && state.session && !state.session.paused && state.sound);
      if (String(playing) === key) return;
      key = String(playing);
      if (playing && !context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
        const samples = buffer.getChannelData(0);
        let previous = 0;
        for (let i = 0; i < samples.length; i++) {
          previous = (previous + (Math.random() * 2 - 1) * 0.02) / 1.02;
          samples[i] = previous * 3.5;
        }
        source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 220;
        gain = context.createGain();
        gain.gain.value = 0;
        source.connect(filter).connect(gain).connect(context.destination);
        source.start();
      }
      if (context && gain) {
        if (playing) context.resume().catch(() => {});
        gain.gain.setTargetAtTime(playing ? 0.16 : 0, context.currentTime, 0.2);
      }
    },
    dispose() {
      source?.stop();
      context?.close().catch(() => {});
    },
  };
}
