// Constants and configuration for the PokéPrice app

// API Configuration
// Set EXPO_PUBLIC_API_URL (e.g. https://api.example.com) for production builds;
// defaults to the Android emulator host loopback for local development.
export const API_BASE_URL =
    process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:8000';
export const API_ENDPOINTS = {
    SCAN: '/scan',
    // Auth endpoints
    REGISTER: '/auth/register',
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    PROFILE: '/auth/me',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
    GOOGLE_AUTH: '/auth/google',
};

// Auth config
export const GOOGLE_WEB_CLIENT_ID = '1083875997478-5e5qtee5ri9lruit7f0f6mkp9ji7n2hg.apps.googleusercontent.com';

// Image Processing Settings
export const IMAGE_CONFIG = {
    MAX_WIDTH: 1024,
    MAX_HEIGHT: 1024,
    QUALITY: 0.8, // JPEG quality (0-1)
    FORMAT: 'jpeg',
};

// Card Aspect Ratio (standard trading card)
export const CARD_ASPECT_RATIO = 2.5 / 3.5; // width / height

// API Timeouts
export const TIMEOUTS = {
    UPLOAD: 30000, // 30 seconds
    REQUEST: 15000, // 15 seconds
};

// Colors - Premium modern palette
export const COLORS = {
    // Primary gradient colors
    primary: '#FF3B5C',
    primaryDark: '#E02444',
    primaryLight: '#FF6B85',
    accent: '#FF7E40',
    
    // Gradients
    gradientStart: '#FF3B5C',
    gradientEnd: '#FF7E40',

    // Neutrals
    background: '#F8FAFC', // Slate 50
    surface: '#FFFFFF',
    surfaceAlt: '#F1F5F9', // Slate 100
    border: '#E2E8F0', // Slate 200

    // Text
    textPrimary: '#0F172A', // Slate 900
    textSecondary: '#475569', // Slate 600
    textTertiary: '#94A3B8', // Slate 400
    textInverse: '#FFFFFF',

    // Semantic
    success: '#10B981',
    successLight: '#D1FAE5',
    error: '#EF4444',
    errorLight: '#FEE2E2',
    warning: '#F59E0B',
    warningLight: '#FEF3C7',
    info: '#3B82F6',
    infoLight: '#DBEAFE',

    // Dark Mode
    dark: {
        background: '#0B0F19',
        surface: '#1E293B',
        surfaceAlt: '#334155',
        textPrimary: '#F8FAFC',
        textSecondary: '#CBD5E1',
        textTertiary: '#64748B',
    },

    // Overlay
    overlay: 'rgba(15, 23, 42, 0.65)',
    overlayLight: 'rgba(15, 23, 42, 0.3)',
};

// Typography
export const TYPOGRAPHY = {
    fontFamily: {
        regular: 'System',
        medium: 'System',
        bold: 'System',
    },
    sizes: {
        xs: 12,
        sm: 14,
        md: 16,
        lg: 18,
        xl: 22,
        xxl: 28,
        display: 36,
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

// Border Radius
export const BORDER_RADIUS = {
    xs: 4,
    sm: 6,
    md: 12,
    lg: 20,
    xl: 28,
    round: 999,
};

// Shadows
export const SHADOWS = {
    sm: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    md: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 4,
    },
    lg: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
        elevation: 8,
    },
};

// Motion - shared animation feel across the app
export const MOTION = {
    pressScale: 0.97,
    spring: { tension: 300, friction: 20, useNativeDriver: true },
    springGentle: { tension: 150, friction: 20, useNativeDriver: true },
    duration: {
        fast: 150,
        normal: 250,
        slow: 400,
    },
};

// Skeleton loading placeholders
export const SKELETON = {
    base: '#E9EDF2',
    highlight: '#F6F8FA',
};

// Icon sizes
export const ICON_SIZES = {
    sm: 16,
    md: 20,
    lg: 24,
    xl: 32,
};

