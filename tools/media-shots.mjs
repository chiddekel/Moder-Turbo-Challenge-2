// The takes behind the Steam store media, shared by tools/capture-media.mjs
// (frame-stepped capture) and tools/record-obs.mjs (real-time OBS capture).
// stage: index into stages; warm: seconds driven before recording;
// seconds: recording length; shots: store screenshots (s into the take).
export const SHOTS = {
  title: { title: true, shots: [0] },
  forest: { stage: 0, players: 1, warm: 0, seconds: 32, shots: [9, 20, 28] },
  night: { stage: 1, players: 1, warm: 4, seconds: 20, shots: [8, 16] },
  fog: { stage: 2, players: 1, warm: 4, seconds: 12, shots: [6, 10] },
  snow: { stage: 3, players: 1, warm: 4, seconds: 14, shots: [7, 12] },
  desert: { stage: 4, players: 1, warm: 4, seconds: 14, shots: [7, 12] },
  motorway: { stage: 5, players: 1, warm: 4, seconds: 12, shots: [6, 10] },
  marsh: { stage: 6, players: 1, warm: 4, seconds: 16, shots: [6, 12] },
  storm: { stage: 7, players: 1, warm: 4, seconds: 20, shots: [7, 15] },
  split: { stage: 6, players: 2, warm: 4, seconds: 24, shots: [8, 18] },
  // Key art for the store capsules: stills only, no HUD.
  keyart: { stage: 0, players: 1, art: [14, 16, 21] },
  keyart_night: { stage: 1, players: 1, art: [10] },
  // A 20 s check of the driving and camera (not part of the store media).
  test: { stage: 0, players: 1, warm: 4, seconds: 20, shots: [], extra: true },
  // Real-time pass for sound only.
  audio: { stage: 0, players: 1, audio: true, seconds: 60 },
}
