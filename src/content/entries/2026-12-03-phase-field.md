---
title: "Phase Field — a K-Accumulator study"
date: 2026-12-03T22:30:00-05:00
previewImage:
  href: /phase-field/
  src: /moodboards/2026-12-03-phase-field/phase-field.png
  caption: "Phase Field in the light theme with the Centre patch selected, showing sine and cosine traces, synthesis controls, and the keyboard"
tags:
  - synthesis
  - eurorack
  - dsp
  - code
---

I built a browser instrument to explore how the Fancyyyyy K-Accumulator moves from a clean sine and cosine pair into feedback, folding, and pulses. Press **Start audio** in Centre and switch the scope to **XY**. You’ll see the two oscillator outputs draw a circle. [Play Phase Field](/phase-field/)

From Centre, bring up **Depth** in FBPM to hear feedback phase modulation pull the sound away from the sine. Try **2OP** next and move **Harmonic** to hear how the second oscillator changes the sidebands. **Shift** blends adjacent harmonics, while **Stretch** changes their spacing. The **Morph** slider interpolates between eight positions, so you can hear the routing change as you move through them.

**Pulsar Swarm** is a starting point for hearing the function generator shape the oscillator. Slow **Time** until the individual bursts come apart, then raise it back toward audio rate. In **Clockwork**, the function generator also clocks a delta-sigma pattern that modulates pitch. Turn **Chance** down to lock the loop, then raise **Smooth** to hear the steps glide.

I checked the two v1.0.2 Daisy Seed firmware images against the official catalog and used the quick-start guide to model the signal paths in an AudioWorklet. The browser’s waveshaping, feedback, and tuning approximate the hardware. [Firmware programmer](https://firmware.fancysynthesis.net/) · [K-Accumulator quick-start guide](https://www.fancysynthesis.net/_files/ugd/2321ab_d99d635510ef4795980437ffb4fad49a.pdf) · [Implementation notes](/phase-field/notes.html)
