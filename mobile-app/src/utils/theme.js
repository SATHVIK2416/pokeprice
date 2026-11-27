// Theme provider and hook supporting 'system' | 'light' | 'dark' with legacy darkMode compatibility
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { DARK_COLORS, LIGHT_COLORS } from './constants';
import { getSettings, saveSettings } from '../services/storageService';

export const THEME_MODES = ['system', 'light', 'dark'];

export const getThemeColors = (scheme = 'light') =>
    scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;

const resolveThemeModeFromSettings = (settings) => {
    if (!settings || typeof settings !== 'object') return 'system';
    if (THEME_MODES.includes(settings.themeMode)) {
        return settings.themeMode;
    }
    if (settings.darkMode === true) {
        return 'dark';
    }
    return 'system';
};

const defaultContextValue = {
    mode: 'system',
    colorScheme: 'light',
    isDark: false,
    colors: LIGHT_COLORS,
    isThemeLoaded: false,
    setThemeMode: async () => {},
    toggleTheme: async () => {},
};

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children, initialMode = 'system' }) => {
    const systemScheme = useColorScheme();
    const [mode, setMode] = useState(THEME_MODES.includes(initialMode) ? initialMode : 'system');
    const [isThemeLoaded, setIsThemeLoaded] = useState(false);

    useEffect(() => {
        let mounted = true;
        getSettings()
            .then((settings) => {
                if (!mounted) return;
                setMode(resolveThemeModeFromSettings(settings));
                setIsThemeLoaded(true);
            })
            .catch(() => {
                if (mounted) setIsThemeLoaded(true);
            });
        return () => {
            mounted = false;
        };
    }, []);

    const colorScheme = useMemo(() => {
        if (mode === 'light' || mode === 'dark') return mode;
        return systemScheme === 'dark' ? 'dark' : 'light';
    }, [mode, systemScheme]);

    const isDark = colorScheme === 'dark';
    const colors = useMemo(() => getThemeColors(colorScheme), [colorScheme]);

    useEffect(() => {
        if (Platform.OS !== 'web' && SystemUI && typeof SystemUI.setBackgroundColorAsync === 'function') {
            SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
        }
    }, [colors.background]);

    const setThemeMode = useCallback(async (nextMode) => {
        const normalized = THEME_MODES.includes(nextMode) ? nextMode : 'system';
        setMode(normalized);
        const resolvedDark =
            normalized === 'dark' || (normalized === 'system' && systemScheme === 'dark');
        await saveSettings({
            themeMode: normalized,
            darkMode: resolvedDark,
        });
    }, [systemScheme]);

    const toggleTheme = useCallback(async () => {
        const nextMode = isDark ? 'light' : 'dark';
        await setThemeMode(nextMode);
    }, [isDark, setThemeMode]);

    const value = useMemo(
        () => ({
            mode,
            colorScheme,
            isDark,
            colors,
            isThemeLoaded,
            setThemeMode,
            toggleTheme,
        }),
        [mode, colorScheme, isDark, colors, isThemeLoaded, setThemeMode, toggleTheme]
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
    const ctx = useContext(ThemeContext);
    const systemScheme = useColorScheme();

    if (ctx) return ctx;

    const resolvedScheme = systemScheme === 'dark' ? 'dark' : 'light';
    return {
        ...defaultContextValue,
        colorScheme: resolvedScheme,
        isDark: resolvedScheme === 'dark',
        colors: getThemeColors(resolvedScheme),
    };
};

export default ThemeContext;
