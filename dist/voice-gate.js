'use strict';
// Traitement dans le circuit audio, indépendant du rafraîchissement de l'interface.
class KumoGate extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.threshold = options.processorOptions.threshold;
    this.port.onmessage = ({ data }) => {
      this.threshold = data;
    };
    this.hold = this.gain = 0;
  }
  process(inputs, outputs) {
    const mono = inputs[0][0];
    const out = outputs[0][0];
    if (!mono || !out) return true;
    let energy = 0;
    for (let i = 0; i < mono.length; i++) energy += mono[i] * mono[i];
    if (this.threshold === 0 || energy >= mono.length * Math.pow(10, this.threshold / 10))
      this.hold = sampleRate * 0.25;
    else this.hold -= mono.length;
    // Attaque de 3 ms et fermeture progressive sur 45 ms pour éviter les clics.
    const delta = this.hold > 0 ? 1 / (0.003 * sampleRate) : -1 / (0.045 * sampleRate);
    for (let i = 0; i < mono.length; i++) {
      this.gain = Math.min(1, Math.max(0, this.gain + delta));
      out[i] = mono[i] * this.gain;
    }
    return true;
  }
}
registerProcessor('kumo-gate', KumoGate);
