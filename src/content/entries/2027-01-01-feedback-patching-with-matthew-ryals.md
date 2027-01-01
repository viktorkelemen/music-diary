---
title: "Feedback Patching with Matthew Ryals"
date: 2027-01-01T19:51:00Z
tags:
  - eurorack
  - feedback
  - patching
  - joranalogue
  - matthew-ryals
videoUrl: "https://www.youtube.com/watch?v=nRqemavo_4Q"
---

At [14:53](https://youtu.be/nRqemavo_4Q?t=893) the filter starts to ping. The PING jack is empty. There’s a rhythm already, and it’ll be another ten minutes before Matthew Ryals patches in a sequencer.

These are listening and patch notes for his video [*5 Levels of Feedback Patching Using Joranalogue Modules*](https://www.youtube.com/watch?v=nRqemavo_4Q). The part worth following is often the move of a single cable. In the minute and a half starting at [19:41](https://youtu.be/nRqemavo_4Q?t=1181), Matthew plugs one end of the same cable into three different inputs.

The timestamps jump to the video. A † marks a connection identified from the panel view. A few of the quick changes are partly hidden by a hand or another cable.

## 1. Generate 3 feeds itself

At [00:48](https://youtu.be/nRqemavo_4Q?t=48) the listening cable goes from **FULL** to the mixer. It stays there while the other outputs come back into the oscillator.

- [01:00](https://youtu.be/nRqemavo_4Q?t=60) **EVEN → ØFM**. Bring up the even harmonics and a little through-zero FM, then turn PHASE. At [01:38](https://youtu.be/nRqemavo_4Q?t=98) switch on AC coupling.
- [02:28](https://youtu.be/nRqemavo_4Q?t=148) Swap **EVEN** for **ODD** at ØFM. Listen to how the gaps between pulses change.
- [03:42](https://youtu.be/nRqemavo_4Q?t=222) Keep **ODD → ØFM** and add **EVEN → EFM**, the exponential FM input.
- [04:04](https://youtu.be/nRqemavo_4Q?t=244) Move the EVEN cable to try sync. Matthew mentions RESET and FLIP. The cable is visible in FLIP at [04:17](https://youtu.be/nRqemavo_4Q?t=257)†.
- [04:33](https://youtu.be/nRqemavo_4Q?t=273) Add **CORE → EFM**†. Around [04:47](https://youtu.be/nRqemavo_4Q?t=287) a short lead appears to connect **FUND → FUND level CV**†.
- [05:11](https://youtu.be/nRqemavo_4Q?t=311) Strip the patch down to **EVEN → PHASE**. With this input patched, the PHASE knob controls modulation depth. At [06:16](https://youtu.be/nRqemavo_4Q?t=376) there’s still a distinct shape to the noise.

## 2. Two ways out of Filter 8

At [06:42](https://youtu.be/nRqemavo_4Q?t=402) keep **EVEN → PHASE** and send **Generate 3 FULL → Filter 8 IN**. Listen to one filter output and send a second one back to the oscillator. At [07:26](https://youtu.be/nRqemavo_4Q?t=446) Matthew credits Ian Fritz’s work on travelling-wave chaos.

| Time | To the mixer | To Generate 3 ØFM |
| --- | --- | --- |
| [07:10](https://youtu.be/nRqemavo_4Q?t=430) | LP4† | LP2† |
| [08:43](https://youtu.be/nRqemavo_4Q?t=523) | BP4 | LP4† |
| [09:08](https://youtu.be/nRqemavo_4Q?t=548) | BP4 | HP1 |
| [10:05](https://youtu.be/nRqemavo_4Q?t=605) | Low-pass, briefly | HP1 |
| [10:11](https://youtu.be/nRqemavo_4Q?t=611) | BB+N | HP1 |
| [11:04](https://youtu.be/nRqemavo_4Q?t=664) | BB+N | PS |
| [11:43](https://youtu.be/nRqemavo_4Q?t=703) | BB+N | HP1† |

The change at [10:11](https://youtu.be/nRqemavo_4Q?t=611) is easy to miss. BP4 is the band-pass output. BB+N combines a boost and a notch, letting both ends of the spectrum through. The high-pass signal is still driving the oscillator.

### A loop inside the loop

At [11:58](https://youtu.be/nRqemavo_4Q?t=718) **Filter 8 PS → its own EFM**† puts the phase-shifted signal in control of cutoff. At [12:30](https://youtu.be/nRqemavo_4Q?t=750) **LP4 → the spare audio input**† adds a second path through the filter. By [12:58](https://youtu.be/nRqemavo_4Q?t=778) the sound has settled into a drone.

At [13:36](https://youtu.be/nRqemavo_4Q?t=816) Matthew changes what drives the filter’s EFM input. It appears to be **Generate 3 ODD**† now. This is the passage where the pings start. At [15:49](https://youtu.be/nRqemavo_4Q?t=949) he sends **Filter 8 PS → Generate 3 EFM**. The rhythm holds for a while, then slips away at [17:30](https://youtu.be/nRqemavo_4Q?t=1050).

### Five cables to pick up from here

At [18:01](https://youtu.be/nRqemavo_4Q?t=1081) Matthew pares the patch back and names every connection. This is the starting point for the rest of the video.

| From | To |
| --- | --- |
| Generate 3 FULL | Filter 8 IN |
| Filter 8 BP4 | Mixer |
| Generate 3 EVEN | Generate 3 PHASE |
| Filter 8 HP1 | Generate 3 ØFM |
| Filter 8 PS | Generate 3 EFM |

## 3. One cable, three destinations

At [18:47](https://youtu.be/nRqemavo_4Q?t=1127) insert Fold 6 between the filter and the mixer. **Filter 8 BP4 → Fold 6 IN**, then **Fold 6 MAIN → mixer**. Listen first with ALT empty.

Keep one end of a cable in **Fold 6 ALT**. Move the other end each time.

1. [19:41](https://youtu.be/nRqemavo_4Q?t=1181) **Fold 6 second IN**. The wavefolder feeds itself.
2. [20:04](https://youtu.be/nRqemavo_4Q?t=1204) **Filter 8 second IN**. The folded signal goes back through the filter. Around [20:38](https://youtu.be/nRqemavo_4Q?t=1238) the earlier sound comes through again.
3. [21:06](https://youtu.be/nRqemavo_4Q?t=1266) **Filter 8 EFM**. The folded signal now moves the cutoff. Leave the cable here.

At [21:48](https://youtu.be/nRqemavo_4Q?t=1308) add **Generate 3 FUND → Fold 6 FOLD CV**. The fundamental changes the amount of folding, which in turn changes the signal controlling the filter.

There’s a useful footnote at [23:16](https://youtu.be/nRqemavo_4Q?t=1396). Matthew recorded the video over several days. When he switched the synth back on the next morning, the patch sounded different. He adjusted the controls and carried on.

## 4. The sound clocks Step 8

At [23:44](https://youtu.be/nRqemavo_4Q?t=1424) Compare 2 and Step 8 enter the patch. The first problem is getting a clock at all.

- [24:35](https://youtu.be/nRqemavo_4Q?t=1475) **Generate 3 CORE → Compare 2 left input**.
- [24:48](https://youtu.be/nRqemavo_4Q?t=1488) **Compare 2 left gate → Step 8 STEP**.

At [25:53](https://youtu.be/nRqemavo_4Q?t=1553) CORE is stuck near a negative voltage. The comparator can stay high or low indefinitely. Matthew changes the sound until the voltage moves again, then adjusts the comparator until the gate opens and closes. At [26:59](https://youtu.be/nRqemavo_4Q?t=1619) Step 8 advances unevenly, sometimes several steps in a burst.

Set Step 8 to **CYCLE / SOLO / SMP.** Each time the oscillator advances the sequence, Step 8 takes a sample of the filter.

- [27:39](https://youtu.be/nRqemavo_4Q?t=1659) **Filter 8 BB+N → Step 8 IN** replaces the internal +5 V source.
- [28:20](https://youtu.be/nRqemavo_4Q?t=1700) **Step 8 SCAN → Filter 8 V/OCT**. Raise one middle slider a little, then a second one.
- [29:23](https://youtu.be/nRqemavo_4Q?t=1763) **Step 8 analogue output 5† → Filter 8 RES**. Adjust RES MOD to change the resonance on that step.
- [30:09](https://youtu.be/nRqemavo_4Q?t=1809) **Step 8 gate 3 → Filter 8 HOLD**. The filter freezes for as long as the third gate stays high.

The length of that freeze depends on when the oscillator produces another gate. Two outputs of the frozen filter are still controlling the oscillator’s frequency.

## 5. A delayed return

At [31:33](https://youtu.be/nRqemavo_4Q?t=1893) put Delay 1 after Fold 6. Send **Fold 6 MAIN → Delay 1 IN** and listen to **Delay 1 OUT+**† through the mixer.

- [31:57](https://youtu.be/nRqemavo_4Q?t=1917) **Filter 8 LP2† → Delay 1 TIME**. The filter changes the length of the delay.
- [32:26](https://youtu.be/nRqemavo_4Q?t=1946) **Delay 1 DELAY → Filter 8 LFM**. Only the wet signal returns to the filter’s linear FM input. Matthew barely moves the attenuverter.

At [33:32](https://youtu.be/nRqemavo_4Q?t=2012) he stops adding cables. His suggestion is to record a long take, change a parameter and record again. The pauses, bursts and shifts in dynamics are already there. Choosing where to cut becomes part of the composition.
