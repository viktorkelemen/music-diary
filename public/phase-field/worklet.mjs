import { PhaseEngine } from './engine.mjs';

class PhaseFieldProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.engine = new PhaseEngine(sampleRate);
    this.samples = 0;
    this.port.onmessage = ({data}) => {
      switch (data.type) {
        case 'patch': this.engine.setPatch(data.patch); break;
        case 'note': this.engine.setNote(data.note, data.gate); break;
        case 'trigger': this.engine.trigger(data.held); break;
        case 'pattern': this.engine.editPattern(data.action); break;
      }
    };
  }

  process(inputs, outputs) {
    const [left, right] = outputs[0];
    this.engine.render(left, right);
    this.samples += left.length;
    if (this.samples >= sampleRate / 32) {
      this.samples = 0;
      const {step, anchor, pattern, peak, ufg, deltaSmooth, pitch} = this.engine;
      this.port.postMessage({step, anchor, pattern, peak, ufg, delta: deltaSmooth, pitch});
    }
    return true;
  }
}

registerProcessor('phase-field', PhaseFieldProcessor);
