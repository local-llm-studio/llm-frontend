// Voice Studio recorder: passes the raw microphone samples (channel 0, float32) to the page,
// which writes them as an uncompressed WAV. Served from the app's own origin (CSP script-src 'self').
class AudioTap extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) this.port.postMessage(channel.slice(0));
    return true;
  }
}
registerProcessor("audio-tap", AudioTap);
