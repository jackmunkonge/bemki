import {
  ActionIcon,
  Anchor,
  AppShell,
  Badge,
  Button,
  createTheme,
  defaultVariantColorsResolver,
  Modal,
  Input,
  InputWrapper,
  NavLink,
  Notification,
  Paper,
  SegmentedControl,
  ThemeIcon,
  Title,
  type CSSVariablesResolver,
  type MantineColorsTuple,
  type VariantColorsResolver,
} from '@mantine/core';
import { accents, tokens, type Mode } from './tokens';

// 10 shades around the accent: index 1 = accent-soft, 5 = accent, 8 = accent-strong.
const palettes: Record<Mode, MantineColorsTuple> = {
  student: ['#FDF4F0', '#FBE6DD', '#F8D3C3', '#F4BDA6', '#F1A88D', '#EE9475', '#D97F61', '#C06A4D', '#A9583B', '#86452E'],
  teacher: ['#F1F7F3', '#E2EEE5', '#CFE2D5', '#BAD4C3', '#A4C4AF', '#8DB39B', '#76A085', '#5F8A6E', '#4A6E57', '#395644'],
};

/** One mode's accent as CSS variables, for a part of the page whose mode isn't the signed-in user's. */
export const accentVars = (mode: Mode) =>
  ({
    ...Object.fromEntries(palettes[mode].map((c, i) => [`--mantine-color-bemki-${i}`, c])),
    '--mantine-color-bemki-filled': palettes[mode][5],
    '--mantine-primary-color-filled': palettes[mode][5],
    '--bemki-accent': palettes[mode][5],
    '--bemki-accent-strong': palettes[mode][8],
    '--bemki-accent-soft': palettes[mode][1],
  }) as Record<string, string>;

// Warm greys between ink and paper. 1 = sunken, 2 = line, 5 = ink-subtle, 6 = ink-muted, 9 = ink.
const warmGray: MantineColorsTuple = ['#FAF7F2', '#F1ECE4', '#E7E0D6', '#DDD5CA', '#C9C0B5', '#A1978E', '#6B625A', '#544C45', '#3D3631', '#2B2622'];

/**
 * Accent buttons carry ink text (white on the accent fails contrast).
 * Light and subtle variants use accent-strong for their label.
 */
const variantColorResolver: VariantColorsResolver = (input) => {
  const base = defaultVariantColorsResolver(input);
  const color = input.color ?? input.theme.primaryColor;
  if (color !== 'bemki') return base;
  switch (input.variant) {
    case 'filled':
      return { ...base, background: 'var(--mantine-color-bemki-5)', hover: 'var(--mantine-color-bemki-4)', color: tokens.ink, border: 'none' };
    case 'light':
      return { ...base, background: 'var(--mantine-color-bemki-1)', hover: 'var(--mantine-color-bemki-2)', color: 'var(--mantine-color-bemki-8)' };
    case 'subtle':
      return { ...base, hover: 'var(--mantine-color-bemki-0)', color: 'var(--mantine-color-bemki-8)' };
    case 'outline':
      return { ...base, color: 'var(--mantine-color-bemki-8)', border: '1px solid var(--mantine-color-bemki-5)' };
    default:
      return base;
  }
};

export function bemkiTheme(mode: Mode) {
  return createTheme({
    fontFamily: 'var(--font-nunito-sans), Nunito Sans, system-ui, sans-serif',
    headings: {
      fontFamily: 'var(--font-nunito-sans), Nunito Sans, system-ui, sans-serif',
      fontWeight: '600',
      sizes: {
        h1: { fontSize: '28px', lineHeight: '36px' },
        h2: { fontSize: '20px', lineHeight: '28px' },
        h3: { fontSize: '17px', lineHeight: '24px' },
        h4: { fontSize: '16px', lineHeight: '24px' },
      },
    },
    fontSizes: { xs: '12px', sm: '14px', md: '16px', lg: '17px', xl: '20px' },
    lineHeights: { xs: '1.334', sm: '1.43', md: '1.5', lg: '1.41', xl: '1.4' },
    spacing: { xs: '8px', sm: '12px', md: '16px', lg: '24px', xl: '32px' },
    colors: { bemki: palettes[mode], gray: warmGray },
    primaryColor: 'bemki',
    primaryShade: 5,
    black: tokens.ink,
    white: tokens.surface,
    defaultRadius: 'md',
    radius: { xs: '4px', sm: '6px', md: '8px', lg: '12px', xl: '999px' },
    shadows: {
      xs: '0 1px 2px rgba(43, 38, 34, 0.06)',
      sm: '0 1px 2px rgba(43, 38, 34, 0.06)',
      md: '0 8px 24px rgba(43, 38, 34, 0.10)',
      lg: '0 8px 24px rgba(43, 38, 34, 0.10)',
    },
    focusRing: 'auto',
    cursorType: 'pointer',
    variantColorResolver,
    components: {
    DatePicker: { defaultProps: { weekendDays: [], hideOutsideDates: true } },
    DatePickerInput: { defaultProps: { weekendDays: [], hideOutsideDates: true } },
    Radio: { defaultProps: { iconColor: 'var(--bemki-ink)' } },
    RadioIndicator: { defaultProps: { iconColor: 'var(--bemki-ink)' } },
      Button: Button.extend({
        defaultProps: { color: 'bemki', radius: 'md' },
        // 40 high; `lg` is the 48 touch size for the main actions on phone.
        vars: (_theme, props) => ({
          root: props.size === undefined || props.size === 'lg' ? { '--button-height': props.size === 'lg' ? '48px' : '40px', '--button-padding-x': '16px', '--button-fz': '14px' } : {},
        }),
        styles: { root: { fontWeight: 600 }, section: { marginInlineEnd: 8 } },
        classNames: { root: 'button' },
      }),
      ActionIcon: ActionIcon.extend({ defaultProps: { variant: 'subtle', color: 'gray', size: 36 } }),
      Anchor: Anchor.extend({ defaultProps: { c: 'bemki.8', fw: 600, fz: 'sm', underline: 'hover' } }),
      SegmentedControl: SegmentedControl.extend({
        defaultProps: { radius: 'md', transitionDuration: 200, withItemsBorders: false },
        styles: { root: { background: 'var(--bemki-sunken)', padding: 4 }, label: { padding: '6px 12px', fontSize: 14, lineHeight: '20px' }, indicator: { borderRadius: 6, boxShadow: 'var(--bemki-raised)' } },
        classNames: { label: 'segment' },
      }),
      Input: Input.extend({
        vars: (_theme, props) => ({ wrapper: props.size === undefined || props.size === 'sm' ? { '--input-height': '40px' } : {} }),
        styles: { input: { borderColor: 'var(--bemki-line)', background: 'var(--bemki-surface)' } },
        classNames: { input: 'field' },
      }),
      InputWrapper: InputWrapper.extend({ defaultProps: { withAsterisk: false, inputWrapperOrder: ['label', 'input', 'description', 'error'] }, styles: { label: { fontSize: 14, lineHeight: '20px', fontWeight: 600, marginBottom: 4 }, description: { fontSize: 14, lineHeight: '20px' }, error: { fontSize: 14, lineHeight: '20px' } } }),
      Badge: Badge.extend({
        defaultProps: { radius: 'xl', variant: 'light', color: 'gray' },
        vars: () => ({ root: { '--badge-height': '24px', '--badge-padding-x': '8px' } }),
        styles: { root: { textTransform: 'none', fontWeight: 400, letterSpacing: 0, fontSize: 12 } },
      }),
      Paper: Paper.extend({ defaultProps: { radius: 16, shadow: 'xs' }, styles: { root: { background: 'var(--bemki-surface)' } } }),
      ThemeIcon: ThemeIcon.extend({ defaultProps: { size: 36, radius: 'md', variant: 'light', color: 'gray' } }),
      NavLink: NavLink.extend({
        defaultProps: { color: 'bemki', variant: 'light' },
        styles: { root: { height: 40, borderRadius: 8, padding: '0 12px' }, label: { fontSize: 14 } },
      }),
      Notification: Notification.extend({ classNames: { root: 'toast-root', description: 'toast-text' } }),
      Title: Title.extend({ styles: { root: { color: tokens.ink } } }),
      Modal: Modal.extend({ defaultProps: { radius: 16, centered: true, overlayProps: { backgroundOpacity: 0.25, color: tokens.ink } } }),
      AppShell: AppShell.extend({
        styles: {
          header: { background: 'var(--bemki-surface)', borderColor: 'var(--bemki-line)' },
          navbar: { background: 'var(--bemki-surface)', borderColor: 'var(--bemki-line)' },
        },
      }),
    },
  });
}

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-body': 'var(--bemki-paper)',
    '--mantine-color-text': tokens.ink,
    '--mantine-color-dimmed': tokens.inkMuted,
    '--mantine-color-default': 'var(--bemki-surface)',
    '--mantine-color-default-border': 'var(--bemki-line)',
    '--mantine-color-default-hover': 'var(--bemki-sunken)',
    '--mantine-color-placeholder': tokens.inkSubtle,
    '--mantine-color-anchor': 'var(--mantine-color-bemki-8)',
    '--mantine-color-error': tokens.error,
    // Mantine's own surfaces and light greys follow the class tint.
    '--mantine-color-white': 'var(--bemki-surface)',
    '--mantine-color-gray-0': 'var(--bemki-paper)',
    '--mantine-color-gray-1': 'var(--bemki-sunken)',
    '--mantine-color-gray-2': 'var(--bemki-line)',
    '--mantine-color-gray-light': 'var(--bemki-sunken)',
    '--mantine-color-gray-light-hover': 'var(--bemki-line)',
    '--mantine-color-gray-light-color': tokens.ink,
  },
  dark: {},
});

export { accents };
