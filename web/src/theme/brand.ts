import { createDarkTheme, createLightTheme, type BrandVariants, type Theme } from '@fluentui/react-components';

export const BRAND_PRIMARY = '#640f75';
export const BRAND_ACCENT = '#2ad71d';
export const FONT_FAMILY =
  '"IBM Plex Sans", "Segoe UI Variable", system-ui, -apple-system, "Segoe UI", sans-serif';

function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const light = l / 100;
  const a = sat * Math.min(light, 1 - light);
  const channel = (n: number): string => {
    const k = (n + h / 30) % 12;
    const value = light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

// 16-step ramp around the primary hue (290deg); step 80 is exactly the Section 6 primary.
const RAMP_STEPS: readonly (readonly [number, number, number])[] = [
  [10, 77, 4],
  [20, 77, 7],
  [30, 77, 10],
  [40, 77, 13],
  [50, 77, 16.5],
  [60, 77, 20],
  [70, 77, 23],
  [80, 77, 26],
  [90, 74, 31],
  [100, 70, 36],
  [110, 66, 42],
  [120, 62, 49],
  [130, 58, 58],
  [140, 54, 68],
  [150, 50, 82],
  [160, 46, 93],
];

function buildBrandRamp(): BrandVariants {
  const entries = RAMP_STEPS.map(([step, s, l]) => [step, step === 80 ? BRAND_PRIMARY : hslToHex(290, s, l)] as const);
  return Object.fromEntries(entries) as unknown as BrandVariants;
}

export const brandRamp: BrandVariants = buildBrandRamp();

const sharedOverrides: Partial<Theme> = {
  fontFamilyBase: FONT_FAMILY,
  borderRadiusSmall: '4px',
  borderRadiusMedium: '6px',
  borderRadiusLarge: '6px',
  borderRadiusXLarge: '10px',
};

export const lightTheme: Theme = {
  ...createLightTheme(brandRamp),
  ...sharedOverrides,
  colorNeutralBackground2: '#F3F6F8',
  colorNeutralForeground1: '#0F172A',
  colorNeutralForeground2: '#334155',
  colorNeutralForeground3: '#475569',
  colorNeutralStroke1: '#64748B',
  colorNeutralStroke2: '#D3DCE4',
  colorNeutralStroke3: '#D3DCE4',
};

const darkBrand = brandRamp[150];

export const darkTheme: Theme = {
  ...createDarkTheme(brandRamp),
  ...sharedOverrides,
  colorBrandForeground1: darkBrand,
  colorBrandForeground2: darkBrand,
  colorBrandForegroundLink: darkBrand,
  colorBrandForegroundLinkHover: brandRamp[160],
  colorBrandForegroundLinkPressed: brandRamp[160],
  colorBrandForegroundLinkSelected: darkBrand,
  colorCompoundBrandForeground1: darkBrand,
  colorCompoundBrandForeground1Hover: brandRamp[160],
  colorCompoundBrandForeground1Pressed: brandRamp[160],
  colorCompoundBrandStroke: brandRamp[130],
  colorCompoundBrandStrokeHover: brandRamp[140],
  colorCompoundBrandStrokePressed: brandRamp[140],
  colorBrandStroke1: brandRamp[130],
  colorNeutralBackground2: '#1b1f27',
};
