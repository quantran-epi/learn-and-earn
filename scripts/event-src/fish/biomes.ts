export type BiomeId = 'lagoon' | 'bay' | 'strait' | 'trench';

export interface BiomeTheme {
  id: BiomeId;
  zone: number;
  name: string;
  subtitle: string;
  // Water gradient stops
  waterTop: string;
  waterMid: string;
  waterDeep: string;
  waterFloor: string;
  surfaceGlow: string;
  // Sun rays / shafts
  rayColor: string;
  rayOpacity: number;
  rayTilt: number;
  // Seabed hills (far -> mid -> near)
  farHill: string;
  midHill: string;
  nearSandTop: string;
  nearSandBot: string;
  causticColor: string;
  causticOpacity: number;
  // Flora palettes
  kelpColors: [string, string];
  coralColors: string[];
  // Ambient particles & current
  particleColor: string;
  bubbleTint: string;
  currentStrength: number; // horizontal flow visual
  glowFlora: boolean;
  // Accent hue for UI framing
  accent: string;
  accentSoft: string;
  surfacePanel: string;
  surfaceBorder: string;
}

export const BIOMES: Record<BiomeId, BiomeTheme> = {
  lagoon: {
    id: 'lagoon',
    zone: 1,
    name: 'Đầm Nông',
    subtitle: 'Rạn san hô ngập nắng · Không cá mập',
    waterTop: '#24b7c9',
    waterMid: '#0e7fa2',
    waterDeep: '#095273',
    waterFloor: '#06334d',
    surfaceGlow: 'rgba(182, 252, 255, 0.38)',
    rayColor: 'rgba(255, 249, 209, 1)',
    rayOpacity: 0.22,
    rayTilt: 0.22,
    farHill: '#0b5c7d',
    midHill: '#094a66',
    nearSandTop: '#2d7682',
    nearSandBot: '#123e4d',
    causticColor: 'rgba(170, 250, 248, 0.26)',
    causticOpacity: 0.32,
    kelpColors: ['#159b84', '#2dd4b2'],
    coralColors: ['#ff8a6b', '#ffbe6b', '#f26e91', '#4ad8c7'],
    particleColor: 'rgba(220, 255, 250, 0.52)',
    bubbleTint: 'rgba(224, 251, 255, 0.65)',
    currentStrength: 0.2,
    glowFlora: false,
    accent: '#ffd166',
    accentSoft: 'rgba(255, 209, 102, 0.2)',
    surfacePanel: 'rgba(5, 36, 56, 0.86)',
    surfaceBorder: 'rgba(116, 232, 244, 0.34)',
  },
  bay: {
    id: 'bay',
    zone: 2,
    name: 'Vịnh Cạn',
    subtitle: 'Rừng tảo ngọc bích · 1 cá mập tuần tra',
    waterTop: '#1ea399',
    waterMid: '#0c686e',
    waterDeep: '#07404c',
    waterFloor: '#042530',
    surfaceGlow: 'rgba(148, 247, 215, 0.32)',
    rayColor: 'rgba(228, 255, 204, 1)',
    rayOpacity: 0.17,
    rayTilt: 0.3,
    farHill: '#084c52',
    midHill: '#063a42',
    nearSandTop: '#1e625e',
    nearSandBot: '#0b3233',
    causticColor: 'rgba(128, 245, 210, 0.2)',
    causticOpacity: 0.24,
    kelpColors: ['#0f8065', '#42c496'],
    coralColors: ['#e89c54', '#5fd4a7', '#d8718e', '#76d9e0'],
    particleColor: 'rgba(195, 255, 224, 0.45)',
    bubbleTint: 'rgba(196, 250, 236, 0.6)',
    currentStrength: 0.45,
    glowFlora: false,
    accent: '#6ee7b7',
    accentSoft: 'rgba(110, 231, 183, 0.18)',
    surfacePanel: 'rgba(5, 38, 42, 0.88)',
    surfaceBorder: 'rgba(110, 231, 183, 0.32)',
  },
  strait: {
    id: 'strait',
    zone: 3,
    name: 'Eo Xoáy',
    subtitle: 'Hải lưu chạng vạng · 2 cá mập săn mồi',
    waterTop: '#245aa3',
    waterMid: '#13326b',
    waterDeep: '#0a1c42',
    waterFloor: '#050e26',
    surfaceGlow: 'rgba(140, 198, 255, 0.24)',
    rayColor: 'rgba(155, 205, 255, 1)',
    rayOpacity: 0.13,
    rayTilt: 0.44,
    farHill: '#0e2859',
    midHill: '#0a1d42',
    nearSandTop: '#1b3560',
    nearSandBot: '#0b1830',
    causticColor: 'rgba(120, 190, 255, 0.15)',
    causticOpacity: 0.16,
    kelpColors: ['#1b577d', '#3e8fc2'],
    coralColors: ['#5aa7ff', '#9c85ff', '#ff8aa8', '#48d3d9'],
    particleColor: 'rgba(180, 220, 255, 0.46)',
    bubbleTint: 'rgba(186, 222, 255, 0.54)',
    currentStrength: 1.0,
    glowFlora: true,
    accent: '#7cc4ff',
    accentSoft: 'rgba(124, 196, 255, 0.18)',
    surfacePanel: 'rgba(9, 24, 54, 0.88)',
    surfaceBorder: 'rgba(124, 196, 255, 0.32)',
  },
  trench: {
    id: 'trench',
    zone: 4,
    name: 'Đáy Vực',
    subtitle: 'Vực sâu phát quang · 3 cá mập săn mồi',
    waterTop: '#122952',
    waterMid: '#091533',
    waterDeep: '#050b1f',
    waterFloor: '#02050f',
    surfaceGlow: 'rgba(92, 205, 255, 0.16)',
    rayColor: 'rgba(110, 220, 255, 1)',
    rayOpacity: 0.09,
    rayTilt: 0.16,
    farHill: '#08132e',
    midHill: '#060e24',
    nearSandTop: '#121f3d',
    nearSandBot: '#060b1c',
    causticColor: 'rgba(72, 224, 255, 0.12)',
    causticOpacity: 0.14,
    kelpColors: ['#154d73', '#27b8d9'],
    coralColors: ['#3be3f5', '#a97bff', '#ff6ea8', '#52f2b4'],
    particleColor: 'rgba(125, 240, 255, 0.58)',
    bubbleTint: 'rgba(162, 240, 255, 0.5)',
    currentStrength: 0.35,
    glowFlora: true,
    accent: '#c09bff',
    accentSoft: 'rgba(192, 155, 255, 0.2)',
    surfacePanel: 'rgba(7, 13, 34, 0.9)',
    surfaceBorder: 'rgba(169, 123, 255, 0.36)',
  },
};

export interface FishSpeciesPalette {
  name: string;
  bodyTop: string;
  bodyMid: string;
  bodyBot: string;
  fin: string;
  finEdge: string;
  stripe: string;
  badgeBg: string;
  badgeBorder: string;
  textColor: string;
  shape: 'angel' | 'tang' | 'snapper' | 'butterfly';
}

export const OPTION_SPECIES: FishSpeciesPalette[] = [
  {
    name: 'Coral Snapper',
    bodyTop: '#ff9768',
    bodyMid: '#ff6f5e',
    bodyBot: '#ffd6b5',
    fin: '#ffa675',
    finEdge: '#fff1d6',
    stripe: 'rgba(186, 56, 48, 0.24)',
    badgeBg: 'rgba(255, 247, 238, 0.92)',
    badgeBorder: '#d9534f',
    textColor: '#3a1410',
    shape: 'snapper',
  },
  {
    name: 'Lagoon Tang',
    bodyTop: '#5ee7e0',
    bodyMid: '#1ca3c4',
    bodyBot: '#c7f9ff',
    fin: '#3fd3d8',
    finEdge: '#e6fdff',
    stripe: 'rgba(12, 74, 110, 0.24)',
    badgeBg: 'rgba(239, 252, 255, 0.92)',
    badgeBorder: '#0e7490',
    textColor: '#072a3a',
    shape: 'tang',
  },
  {
    name: 'Reef Butterfly',
    bodyTop: '#8cf09a',
    bodyMid: '#2cb37d',
    bodyBot: '#dffce2',
    fin: '#5cd994',
    finEdge: '#ecfff0',
    stripe: 'rgba(16, 84, 56, 0.22)',
    badgeBg: 'rgba(241, 255, 244, 0.92)',
    badgeBorder: '#0f766e',
    textColor: '#082f22',
    shape: 'butterfly',
  },
  {
    name: 'Pearl Angelfish',
    bodyTop: '#9fbaff',
    bodyMid: '#5173e6',
    bodyBot: '#e3eaff',
    fin: '#7e99ff',
    finEdge: '#f2f5ff',
    stripe: 'rgba(34, 48, 122, 0.24)',
    badgeBg: 'rgba(244, 247, 255, 0.92)',
    badgeBorder: '#3b5bdb',
    textColor: '#131d47',
    shape: 'angel',
  },
];
