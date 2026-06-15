// Storage service for persisting scan history locally
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
    SCAN_HISTORY: '@pokeprice_scan_history',
    SETTINGS: '@pokeprice_settings',
    // Auth keys are managed by authService.js:
    // ACCESS_TOKEN: '@pokeprice_access_token',
    // REFRESH_TOKEN: '@pokeprice_refresh_token',
    // USER_DATA: '@pokeprice_user_data',
};

const MAX_HISTORY_ITEMS = 50;

/**
 * Save a scan result to history
 * @param {Object} scanResult - The scan result to save
 * @returns {Promise<Object>} - Result of the save operation
 */
export const saveScanToHistory = async (scanResult) => {
    try {
        // Get existing history
        const history = await getScanHistory();

        // Create history entry with timestamp
        const historyEntry = {
            id: Date.now().toString(),
            timestamp: new Date().toISOString(),
            ...scanResult,
        };

        // Add to beginning of array (most recent first)
        const updatedHistory = [historyEntry, ...history];

        // Limit history size
        const trimmedHistory = updatedHistory.slice(0, MAX_HISTORY_ITEMS);

        // Save to storage
        await AsyncStorage.setItem(
            STORAGE_KEYS.SCAN_HISTORY,
            JSON.stringify(trimmedHistory)
        );

        return {
            success: true,
            entry: historyEntry,
        };
    } catch (error) {
        console.error('Error saving scan to history:', error);
        return {
            success: false,
            error: error.message || 'Failed to save scan',
        };
    }
};

/**
 * Get all scan history
 * @returns {Promise<Array>} - Array of scan history entries
 */
export const getScanHistory = async () => {
    try {
        const historyJson = await AsyncStorage.getItem(STORAGE_KEYS.SCAN_HISTORY);

        if (!historyJson) {
            return [];
        }

        return JSON.parse(historyJson);
    } catch (error) {
        console.error('Error getting scan history:', error);
        return [];
    }
};

/**
 * Get a single scan from history by ID
 * @param {string} scanId - The ID of the scan to retrieve
 * @returns {Promise<Object|null>} - The scan entry or null
 */
export const getScanById = async (scanId) => {
    try {
        const history = await getScanHistory();
        return history.find(entry => entry.id === scanId) || null;
    } catch (error) {
        console.error('Error getting scan by ID:', error);
        return null;
    }
};

/**
 * Delete a scan from history
 * @param {string} scanId - The ID of the scan to delete
 * @returns {Promise<Object>} - Result of the delete operation
 */
export const deleteScanFromHistory = async (scanId) => {
    try {
        const history = await getScanHistory();
        const updatedHistory = history.filter(entry => entry.id !== scanId);

        await AsyncStorage.setItem(
            STORAGE_KEYS.SCAN_HISTORY,
            JSON.stringify(updatedHistory)
        );

        return { success: true };
    } catch (error) {
        console.error('Error deleting scan from history:', error);
        return {
            success: false,
            error: error.message || 'Failed to delete scan',
        };
    }
};

/**
 * Clear all scan history
 * @returns {Promise<Object>} - Result of the clear operation
 */
export const clearScanHistory = async () => {
    try {
        await AsyncStorage.removeItem(STORAGE_KEYS.SCAN_HISTORY);
        return { success: true };
    } catch (error) {
        console.error('Error clearing scan history:', error);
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
        console.error('Error saving settings:', error);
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
        console.error('Error getting settings:', error);
        return {
            darkMode: false,
            autoSaveScans: true,
        };
    }
};
