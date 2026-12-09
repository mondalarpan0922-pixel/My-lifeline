// ENMI — ASCII | Portrait Configuration
// Calibrated normalized coordinates [0..1] for assets/railway-portrait.jpg (1024x778).
// Press C in the app to recalibrate eyes & chin, or D to inspect overlays.
window.PORTRAIT_SETTINGS = {
  eyes: [
    { x: 0.486, y: 0.292, w: 0.044, h: 0.032 },
    { x: 0.548, y: 0.340, w: 0.044, h: 0.032 }
  ],
  face: { x: 0.506, y: 0.345, w: 0.095, h: 0.125 },
  wind: { x: -1, y: -0.15 },
  // Protects kurti/torso & right arm from blowing like hair while keeping breathing motion.
  body: [
    [
      [0.42, 0.52],
      [0.86, 0.48],
      [0.88, 1.0],
      [0.36, 1.0]
    ]
  ],
  hand: [],
  fingers: []
};

window.PORTRAIT_SRC = "";
