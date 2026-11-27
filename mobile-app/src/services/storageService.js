// Storage service for persisting scan history locally
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE } from '../utils/constants';

const genId = () => {
    try {
        // eslint-disable-next-line global-require
        const uuid = require('react-native-uuid').default || require('react-native-uuid');
        if (uuid?.v4) return uuid.v4();
    } catch (_) { /* fallback below */ }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const STORAGE_KEYS = {
    SCAN_HISTORY: '@pokeprice_scan_history',
    SETTINGS: '@pokeprice_settings',
};

const HISTORY_VERSION = STORAGE.HISTORY_VERSION;
const MAX_HISTORY_ITEMS = STORAGE.MAX_HISTORY_ITEMS;

const isValidEntry = (e) =>
    e && typeof e === 'object' && typeof e.id === 'string' && typeof e.timestamp === 'string';

const scopedKey = (base, userId) => (userId ? `${base}:${userId}` : base);

/**
 * Save a scan result to history
 * @param {Object} scanResult - The scan result to save
 * @param {string} [userId] - Clerk user id for per-user namespacing
 * @returns {Promise<Object>} - Result of the save operation
 */
export const saveScanToHistory = async (scanResult, userId) => {
    try {
        // Get existing history
        const history = await getScanHistory(userId);

        // Create history entry with collision-free id
        const historyEntry = {
            id: genId(),
            timestamp: new Date().toISOString(),
            ...scanResult,
        };

        // Add to beginning of array (most recent first)
        const updatedHistory = [historyEntry, ...history];

        // Limit history size
        const trimmedHistory = updatedHistory.slice(0, MAX_HISTORY_ITEMS);

        // Save to storage (versioned envelope for future migrations)
        await AsyncStorage.setItem(
            scopedKey(STORAGE_KEYS.SCAN_HISTORY, userId),
            JSON.stringify({ version: HISTORY_VERSION, items: trimmedHistory })
        );

        return {
            success: true,
            entry: historyEntry,
        };
    } catch (error) {
        if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Error saving scan to history:', error?.message);
        return {
            success: false,
            error: error.message || 'Failed to save scan',
        };
    }
};

/**
 * Get all scan history
 * @param {string} [userId] - Clerk user id for per-user namespacing
 * @returns {Promise<Array>} - Array of scan history entries
 */
export const getScanHistory = async (userId) => {
    try {
        const historyJson = await AsyncStorage.getItem(scopedKey(STORAGE_KEYS.SCAN_HISTORY, userId));

        if (!historyJson) {
            // Migrate legacy unversioned array / unscoped key once.
            if (userId) {
                const legacy = await AsyncStorage.getItem(STORAGE_KEYS.SCAN_HISTORY);
                if (legacy) {
                    try {
                        const parsed = JSON.parse(legacy);
                        const items = Array.isArray(parsed) ? parsed : parsed.items;
                        if (Array.isArray(items)) {
                            const valid = items.filter(isValidEntry).slice(0, MAX_HISTORY_ITEMS);
                            await AsyncStorage.setItem(
                                scopedKey(STORAGE_KEYS.SCAN_HISTORY, userId),
                                JSON.stringify({ version: HISTORY_VERSION, items: valid })
                            );
                            return valid;
                        }
                    } catch (_) { /* fall through */ }
                }
            }
            return [];
        }

        const parsed = JSON.parse(historyJson);
        const items = Array.isArray(parsed) ? parsed : parsed.items;
        if (!Array.isArray(items)) return [];
        // Schema-validate; drop corrupt rows instead of wiping everything silently.
        return items.filter(isValidEntry);
    } catch (error) {
        if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Error getting scan history:', error?.message);
        return [];
    }
};

/**
 * Get a single scan from history by ID
 * @param {string} scanId - The ID of the scan to retrieve
 * @param {string} [userId] - Clerk user id
 * @returns {Promise<Object|null>} - The scan entry or null
 */
export const getScanById = async (scanId, userId) => {
    try {
        const history = await getScanHistory(userId);
        return history.find(entry => entry.id === scanId) || null;
    } catch (error) {
        if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Error getting scan by ID:', error?.message);
        return null;
    }
};

/**
 * Delete a scan from history
 * @param {string} scanId - The ID of the scan to delete
 * @param {string} [userId] - Clerk user id
 * @returns {Promise<Object>} - Result of the delete operation
 */
export const deleteScanFromHistory = async (scanId, userId) => {
    try {
        const history = await getScanHistory(userId);
        const updatedHistory = history.filter(entry => entry.id !== scanId);

        await AsyncStorage.setItem(
            scopedKey(STORAGE_KEYS.SCAN_HISTORY, userId),
            JSON.stringify({ version: HISTORY_VERSION, items: updatedHistory })
        );

        return { success: true };
    } catch (error) {
        if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Error deleting scan from history:', error?.message);
        return {
            success: false,
            error: error.message || 'Failed to delete scan',
        };
    }
};

/**
 * Clear all scan history
 * @param {string} [userId] - Clerk user id (omit to clear legacy global key)
 * @returns {Promise<Object>} - Result of the clear operation
 */
export const clearScanHistory = async (userId) => {
    try {
        await AsyncStorage.removeItem(scopedKey(STORAGE_KEYS.SCAN_HISTORY, userId));
        // Also clear legacy global key on explicit logout wipe.
        if (userId) {
            try { await AsyncStorage.removeItem(STORAGE_KEYS.SCAN_HISTORY); } catch (_) {}
        }
        return { success: true };
    } catch (error) {
        if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Error clearing scan history:', error?.message);
        return {
            success: false,
            error: error.message || 'Failed to clear history',
        };
    }
};

/**
 * Save app settings
 * @param {Object} settings - Settings to save
 * @returns {Promise<Object>} - Result of the save operation
 */
export const saveSettings = async (settings) => {
    try {
        const currentSettings = await getSettings();
        const updatedSettings = { ...currentSettings, ...settings };

        await AsyncStorage.setItem(
            STORAGE_KEYS.SETTINGS,
            JSON.stringify(updatedSettings)
        );

        return { success: true };
    } catch (error) {
        if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Error saving settings:', error?.message);
        return {
            success: false,
            error: error.message || 'Failed to save settings',
        };
    }
};

/**
 * Get app settings
 * @returns {Promise<Object>} - App settings
 */
export const getSettings = async () => {
    try {
        const settingsJson = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);

        if (!settingsJson) {
            // Return default settings
            return {
                darkMode: false,
                autoSaveScans: true,
            };
        }

        return JSON.parse(settingsJson);
    } catch (error) {
        if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Error getting settings:', error?.message);
        return {
            darkMode: false,
            autoSaveScans: true,
        };
    }
};

