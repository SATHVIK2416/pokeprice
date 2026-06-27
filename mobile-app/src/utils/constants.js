// Constants and configuration for the PokéPrice app

// API Configuration
export const API_BASE_URL = 'http://10.0.2.2:8000'; // Android Emulator Localhost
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

// Colors - Minimal palette
export const COLORS = {
    // Primary
    primary: '#FF6B35',
    primaryDark: '#E55A2B',
    primaryLight: '#FF8F66',

    // Neutrals
    background: '#FAFAFA',
    surface: '#FFFFFF',
    surfaceAlt: '#F5F5F5',

    // Text
    textPrimary: '#1A1A1A',
    textSecondary: '#666666',
    textTertiary: '#999999',
    textInverse: '#FFFFFF',

    // Semantic
    success: '#4CAF50',
    error: '#F44336',
    warning: '#FF9800',
    info: '#2196F3',

    // Dark Mode
    dark: {
        background: '#121212',
        surface: '#1E1E1E',
        surfaceAlt: '#2C2C2C',
        textPrimary: '#FFFFFF',
        textSecondary: '#B3B3B3',
        textTertiary: '#808080',
    },

    // Overlay
    overlay: 'rgba(0, 0, 0, 0.6)',
    overlayLight: 'rgba(0, 0, 0, 0.3)',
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
        xl: 24,
        xxl: 32,
        display: 40,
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
    sm: 4,
    md: 8,
    lg: 16,
    xl: 24,
    round: 999,
};

// Shadows
export const SHADOWS = {
    sm: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    md: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
        elevation: 4,
    },
    lg: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 8,
    },
};
