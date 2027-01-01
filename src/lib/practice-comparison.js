// The original takes are 48 kHz, stereo PCM24 with a 44-byte WAV header.
// Offsets below are seconds in the original files, including the longer January cut.
export const sessions = [
  { day: "2026-12-30", date: "30 Dec", label: "30 December 2026" },
  { day: "2026-12-31", date: "31 Dec", label: "31 December 2026" },
  { day: "2027-01-01", date: "1 Jan", label: "1 January 2027" },
];

export const groups = [
  {
    question: "What keeps time?",
    clips: [
      {
        id: "five-pulses", file: "07-Track-4-08m05s.wav", take: 4, start: 485, cue: "7", title: "Five-pulse rhythm",
        musician: "One crunchy accent marks out a group of five. The lighter ticks shift around it, so the same pattern keeps changing its weight.",
        listener: "I can move to it, but there’s a hitch in the rhythm. Each time that rough accent lands, I find my footing again.",
      },
      {
        id: "snaps", file: "03-Track-3-12m26s.wav", take: 3, start: 746, cue: "3", title: "Bright snaps and two notes",
        musician: "The bright snaps divide the beat and make the two pitched notes easy to follow. The hi-hats keep filling gaps where the notes could answer each other.",
        listener: "This is the tune I remember. I can tap along straight away. After a few repeats the sharp top end starts to wear on me.",
      },
      {
        id: "clicks", file: "Eurorack-2027-01-01-original.wav", take: 1, start: 528, cue: "x6", title: "Kick, clicks and two chirps",
        musician: "Short groups of clicks answer the kick. Leaving the hi-hats out gives the two chirps around 8:58 a whole gap to themselves.",
        listener: "I’m already counting the empty beats when those chirps jump out. They make me smile. Once the clicks settle back in, I start waiting for another surprise.",
      },
    ],
  },
  {
    question: "What comes back?",
    clips: [
      {
        id: "melody", file: "05-Track-3-16m05s.wav", take: 3, start: 965, cue: "5", title: "Melody under percussion",
        musician: "The soft pitched figure keeps going as the bass and percussion speed up. Letting the bass drop away reveals how much work that little melody has been doing.",
        listener: "I’m afraid the rush of percussion will swallow the melody. Hearing it alone again feels unexpectedly tender. It’s the sound I miss most in the later sessions.",
      },
      {
        id: "phrase", file: "05-Track-6-02m57s.wav", take: 6, start: 177, cue: "5", title: "A phrase breaks and returns",
        musician: "A buzz and a round note form a short phrase. At 3:03 the ticks blur and the pitch bends. Around 3:10 the phrase returns with its timing intact.",
        listener: "I keep time through the detour. There’s something funny about the little round note landing exactly where I hoped it would.",
      },
      {
        id: "noise", file: "Eurorack-2027-01-01-original.wav", take: 1, start: 420, cue: "5", title: "Noise and a low pulse",
        musician: "A wash of noise almost covers the low hits. Cutting it at 7:09 brings the pulse into focus and leaves space for a single rising note.",
        listener: "I briefly lose the beat. When it comes through again, my hand is still in time. The tiny ticks suddenly seem loud.",
      },
    ],
  },
];

export const clock = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
export const guide = (i, cue) => "/listening/" + sessions[i].day + "-eurorack-improvisation/?clip=" + cue + "#listen";
