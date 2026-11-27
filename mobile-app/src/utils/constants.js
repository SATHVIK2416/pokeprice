// Constants and design tokens for the PokéPrice app ("Archival Slab & Market Ticker")
import { Platform } from 'react-native';

// API Configuration
// Set EXPO_PUBLIC_API_URL (e.g. https://api.example.com) for production builds;
// defaults to the Android emulator host loopback for local development.
const _defaultApiUrl = (typeof __DEV__ !== 'undefined' && !__DEV__)
    ? 'https://api.pokeprice.com'
    : 'http://10.0.2.2:8000';
const _envApiUrl = process.env.EXPO_PUBLIC_API_URL || _defaultApiUrl;
const _isTest = typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'test';
if (typeof __DEV__ !== 'undefined' && !__DEV__ && !_isTest && _envApiUrl.startsWith('http://')) {
    throw new Error('EXPO_PUBLIC_API_URL must use https:// in production builds.');
}
export const API_BASE_URL = _envApiUrl;
export const API_ENDPOINTS = {
    SCAN: '/scan',
    PROFILE: '/auth/me',
};

// Auth config — public client ID only (safe to embed); overridable per-env.
export const GOOGLE_WEB_CLIENT_ID =
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
    '1083875997478-5e5qtee5ri9lruit7f0f6mkp9ji7n2hg.apps.googleusercontent.com';

// Image Processing Settings
export const IMAGE_CONFIG = {
    MAX_WIDTH: 1024,
    MAX_HEIGHT: 1024,
    QUALITY: 0.8, // JPEG quality (0-1)
    FORMAT: 'jpeg',
    MAX_UPLOAD_BYTES: 10 * 1024 * 1024, // must match backend MAX_UPLOAD_BYTES
};

// Storage
export const STORAGE = {
    HISTORY_VERSION: 1,
    MAX_HISTORY_ITEMS: 50,
};

// Card Aspect Ratio (standard trading card 2.5 : 3.5)
export const CARD_ASPECT_RATIO = 2.5 / 3.5; // width / height (~0.7143)

// API Timeouts
export const TIMEOUTS = {
    UPLOAD: 30000, // 30 seconds
    REQUEST: 15000, // 15 seconds
};

// Light Mode Palette ("Archival Sleeve Paper") - all text pairs >= 4.55:1 WCAG AA
export const LIGHT_COLORS = {
    // Surfaces & Borders
    background: '#F6F4EF',
    surface: '#FFFFFF',
    surfaceAlt: '#ECEAE3',
    border: '#D8D4CA',
    borderStrong: '#B8B3A6',

    // Text
    textPrimary: '#141413',
    textSecondary: '#4E4C46',
    textTertiary: '#65625A',
    textInverse: '#FFFFFF',

    // Restrained Collector Crimson Accent
    primary: '#C8232C',
    primaryText: '#C8232C',
    primaryPressed: '#A31B23',
    primarySubtle: '#FCEAEA',
    primaryDark: '#A31B23',
    primaryLight: '#FCEAEA',

    // Foil / Holo / Rare Slab Accent
    gold: '#8C5B00',
    goldSubtle: '#FEF6DF',

    // Semantic
    success: '#157347',
    successSubtle: '#E6F4EC',
    successLight: '#E6F4EC',
    warning: '#925200',
    warningSubtle: '#FEF3DC',
    warningLight: '#FEF3DC',
    error: '#B91C1C',
    errorSubtle: '#FDECEC',
    errorLight: '#FDECEC',
    info: '#1D4ED8',
    infoSubtle: '#EAF1FF',
    infoLight: '#EAF1FF',

    // Skeleton
    skeletonBase: '#E5E1D8',
    skeletonHighlight: '#EFECE4',

    // Camera & Overlays
    overlay: 'rgba(14, 15, 18, 0.72)',
    overlayLight: 'rgba(14, 15, 18, 0.36)',
    cameraBackdrop: '#0E0F12',
    reticle: '#F2F0EA',
};

// Dark Mode Palette ("Matte Obsidian Binder") - all text pairs >= 4.55:1 WCAG AA
export const DARK_COLORS = {
    // Surfaces & Borders
    background: '#0E0F12',
    surface: '#16181D',
    surfaceAlt: '#1F2229',
    border: '#2B2F38',
    borderStrong: '#434956',

    // Text
    textPrimary: '#F2F0EA',
    textSecondary: '#A8A59C',
    textTertiary: '#8C8980',
    textInverse: '#FFFFFF',

    // Restrained Collector Crimson Accent
    primary: '#D62B34',
    primaryText: '#F45D64',
    primaryPressed: '#B82028',
    primarySubtle: '#2C1618',
    primaryDark: '#B82028',
    primaryLight: '#2C1618',

    // Foil / Holo / Rare Slab Accent
    gold: '#E5B84B',
    goldSubtle: '#2B2313',

    // Semantic
    success: '#34D399',
    successSubtle: '#122920',
    successLight: '#122920',
    warning: '#FBBF24',
    warningSubtle: '#2B2210',
    warningLight: '#2B2210',
    error: '#F87171',
    errorSubtle: '#2D1618',
    errorLight: '#2D1618',
    info: '#60A5FA',
    infoSubtle: '#162238',
    infoLight: '#162238',

    // Skeleton
    skeletonBase: '#1F2229',
    skeletonHighlight: '#2B2F38',

    // Camera & Overlays
    overlay: 'rgba(8, 9, 11, 0.78)',
    overlayLight: 'rgba(8, 9, 11, 0.44)',
    cameraBackdrop: '#0E0F12',
    reticle: '#F2F0EA',
};

// Static default COLORS export (light tokens + nested dark palette)
export const COLORS = {
    ...LIGHT_COLORS,
    dark: DARK_COLORS,
};

const selectPlatform = (map) =>
    Platform && typeof Platform.select === 'function' ? Platform.select(map) : map.default;

const sansFamily = (fontName) =>
    selectPlatform({
        web: `'${fontName}', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`,
        default: fontName,
    });

const monoFamily = (fontName) =>
    selectPlatform({
        web: `'${fontName}', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`,
        default: fontName,
    });

const SANS_MEDIUM = sansFamily('PlusJakartaSans-Medium');
const SANS_SEMIBOLD = sansFamily('PlusJakartaSans-SemiBold');
const SANS_BOLD = sansFamily('PlusJakartaSans-Bold');
const SANS_EXTRABOLD = sansFamily('PlusJakartaSans-ExtraBold');
const MONO_MEDIUM = monoFamily('JetBrainsMono-Medium');
const MONO_SEMIBOLD = monoFamily('JetBrainsMono-SemiBold');
const MONO_BOLD = monoFamily('JetBrainsMono-Bold');

// Typography
export const TYPOGRAPHY = {
    fontFamily: {
        regular: SANS_MEDIUM,
        medium: SANS_MEDIUM,
        semibold: SANS_SEMIBOLD,
        bold: SANS_BOLD,
        extrabold: SANS_EXTRABOLD,
        mono: MONO_MEDIUM,
        monoMedium: MONO_MEDIUM,
        monoSemiBold: MONO_SEMIBOLD,
        monoBold: MONO_BOLD,
    },
    sizes: {
        micro: 11,
        xs: 12,
        sm: 13,
        md: 15,
        lg: 18,
        xl: 22,
        xxl: 24,
        hero: 32,
        display: 32,
    },
    tabular: {
        fontVariant: ['tabular-nums'],
    },
    presets: {
        heroPrice: {
            fontFamily: MONO_BOLD,
            fontSize: 32,
            lineHeight: 36,
            letterSpacing: -1.0,
            fontVariant: ['tabular-nums'],
        },
        h1: {
            fontFamily: SANS_EXTRABOLD,
            fontSize: 24,
            lineHeight: 30,
            letterSpacing: -0.6,
        },
        h2: {
            fontFamily: SANS_BOLD,
            fontSize: 18,
            lineHeight: 24,
            letterSpacing: -0.3,
        },
        body: {
            fontFamily: SANS_MEDIUM,
            fontSize: 15,
            lineHeight: 22,
        },
        bodyStrong: {
            fontFamily: SANS_SEMIBOLD,
            fontSize: 15,
            lineHeight: 22,
        },
        caption: {
            fontFamily: SANS_MEDIUM,
            fontSize: 13,
            lineHeight: 18,
        },
        microLabel: {
            fontFamily: MONO_SEMIBOLD,
            fontSize: 11,
            lineHeight: 14,
            letterSpacing: 0.9,
            textTransform: 'uppercase',
        },
        mono: {
            fontFamily: MONO_MEDIUM,
            fontVariant: ['tabular-nums'],
        },
        monoSemiBold: {
            fontFamily: MONO_SEMIBOLD,
            fontVariant: ['tabular-nums'],
        },
        monoBold: {
            fontFamily: MONO_BOLD,
            fontVariant: ['tabular-nums'],
        },
    },
};

// Spacing
export const SPACING = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
};

// Architectural Border Radii
export const BORDER_RADIUS = {
    xs: 4,
    sm: 6,
    md: 10,
    lg: 14,
    xl: 18,
    round: 999,
};

// Flat / Hairline Elevation (heavy shadows stripped; shutter keeps minimal depth)
const FLAT_ELEVATION = {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
};

export const SHADOWS = {
    none: FLAT_ELEVATION,
    hairline: FLAT_ELEVATION,
    sm: FLAT_ELEVATION,
    md: FLAT_ELEVATION,
    lg: FLAT_ELEVATION,
    shutter: {
        shadowColor: '#0E0F12',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 2,
    },
};

// Motion - crisp mechanical feedback across the app
export const MOTION = {
    pressScale: 0.98,
    spring: { tension: 420, friction: 28, useNativeDriver: true },
    springGentle: { tension: 260, friction: 26, useNativeDriver: true },
    duration: {
        fast: 150,
        normal: 220,
        slow: 350,
    },
};

// Skeleton loading placeholders
export const SKELETON = {
    base: LIGHT_COLORS.skeletonBase,
    highlight: LIGHT_COLORS.skeletonHighlight,
    dark: {
        base: DARK_COLORS.skeletonBase,
        highlight: DARK_COLORS.skeletonHighlight,
    },
};

// Icon sizes
export const ICON_SIZES = {
    xs: 14,
    sm: 16,
    md: 20,
    lg: 24,
    xl: 32,
};
