export const proofCameraPresets = {
  home: { pitch: 50, bearing: 0, pixelsPerMetre: 3 },
  routePreview: { pitch: 47, bearing: 0, pixelsPerMetre: 3.5 },
  navigation: { pitch: 55, bearing: 0, pixelsPerMetre: 6 },
} as const;

export type ProofCameraPreset = keyof typeof proofCameraPresets;
