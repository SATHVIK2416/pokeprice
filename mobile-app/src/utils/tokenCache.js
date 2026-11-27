// SecureStore token cache utility for Clerk authentication
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Creates a SecureStore-backed TokenCache instance.
 * Conforms to Clerk's TokenCache interface: { getToken, saveToken, clearToken }.
 */
const createTokenCache = () => {
    return {
        async getToken(key) {
            try {
                return await SecureStore.getItemAsync(key);
            } catch (err) {
                if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('[tokenCache] getToken failed:', err?.message);
                return null;
            }
        },
        async saveToken(key, value) {
            try {
                return await SecureStore.setItemAsync(key, value);
            } catch (err) {
                if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('[tokenCache] saveToken failed:', err?.message);
                return;
            }
        },
        async clearToken(key) {
            try {
                return await SecureStore.deleteItemAsync(key);
            } catch (err) {
                if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('[tokenCache] clearToken failed:', err?.message);
                return;
            }
        },
    };
};

/**
 * Token cache instance:
 * - On Native (iOS / Android): SecureStore keychain/keystore encryption.
 * - On Web: `undefined` so Clerk falls back to standard browser session handling.
 */
export const tokenCache = Platform.OS !== 'web' ? createTokenCache() : undefined;

export default tokenCache;

