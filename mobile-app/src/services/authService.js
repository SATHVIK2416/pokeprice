// Authentication API service
import { API_BASE_URL, API_ENDPOINTS, TIMEOUTS, GOOGLE_WEB_CLIENT_ID } from '../utils/constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

const AUTH_STORAGE_KEYS = {
    ACCESS_TOKEN: 'pokeprice_access_token',
    REFRESH_TOKEN: 'pokeprice_refresh_token',
    USER_DATA: 'pokeprice_user_data',
};

// ─── Token Storage Helpers (SecureStore for tokens, AsyncStorage for user data) ───

export const storeTokens = async (accessToken, refreshToken) => {
    await Promise.all([
        SecureStore.setItemAsync(AUTH_STORAGE_KEYS.ACCESS_TOKEN, accessToken),
        SecureStore.setItemAsync(AUTH_STORAGE_KEYS.REFRESH_TOKEN, refreshToken),
    ]);
};

export const storeUserData = async (user) => {
    await AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_DATA, JSON.stringify(user));
};

export const getAccessToken = async () => {
    return await SecureStore.getItemAsync(AUTH_STORAGE_KEYS.ACCESS_TOKEN);
};

export const getRefreshToken = async () => {
    return await SecureStore.getItemAsync(AUTH_STORAGE_KEYS.REFRESH_TOKEN);
};

export const getStoredUserData = async () => {
    const data = await AsyncStorage.getItem(AUTH_STORAGE_KEYS.USER_DATA);
    return data ? JSON.parse(data) : null;
};

export const clearAuthData = async () => {
    await Promise.all([
        SecureStore.deleteItemAsync(AUTH_STORAGE_KEYS.ACCESS_TOKEN),
        SecureStore.deleteItemAsync(AUTH_STORAGE_KEYS.REFRESH_TOKEN),
        AsyncStorage.removeItem(AUTH_STORAGE_KEYS.USER_DATA),
    ]);
};

// ─── Helper: make authenticated fetch ───

const authFetch = async (url, options = {}) => {
    const token = await getAccessToken();

    const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...options.headers,
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
        ...options,
        headers,
    });

    // If 401, try refreshing the token once
    if (response.status === 401 && token) {
        const refreshed = await attemptTokenRefresh();
        if (refreshed) {
            // Retry with new token
            const newToken = await getAccessToken();
            headers['Authorization'] = `Bearer ${newToken}`;
            return fetch(url, { ...options, headers });
        }
    }

    return response;
};

// ─── Token Refresh ───

const attemptTokenRefresh = async () => {
    try {
        const refreshToken = await getRefreshToken();
        if (!refreshToken) return false;

        // Send refresh token in request body, NOT as query parameter
        const response = await fetch(
            `${API_BASE_URL}${API_ENDPOINTS.REFRESH}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh_token: refreshToken }),
            }
        );

        if (!response.ok) {
            await clearAuthData();
            return false;
        }

        const data = await response.json();
        await storeTokens(data.access_token, data.refresh_token);
        await storeUserData(data.user);
        return true;
    } catch (error) {
        console.error('Token refresh failed:', error);
        await clearAuthData();
        return false;
    }
};

// ─── API Calls ───

/**
 * Register a new user.
 * @param {string} username
 * @param {string} email
 * @param {string} password
 * @param {string|null} displayName
 * @returns {Promise<Object>} { success, data?, error? }
 */
export const registerUser = async (username, email, password, displayName = null) => {
    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.REGISTER}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username,
                email,
                password,
                display_name: displayName,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            return {
                success: false,
                error: data.detail || 'Registration failed',
            };
        }

        // Store tokens and user data
        await storeTokens(data.access_token, data.refresh_token);
        await storeUserData(data.user);

        return { success: true, data };
    } catch (error) {
        return {
            success: false,
            error: error.message || 'Network error. Please check your connection.',
        };
    }
};

/**
 * Login with email + password.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<Object>} { success, data?, error? }
 */
export const loginUser = async (email, password) => {
    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.LOGIN}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        const data = await response.json();

        if (!response.ok) {
            return {
                success: false,
                error: data.detail || 'Invalid credentials',
            };
        }

        // Store tokens and user data
        await storeTokens(data.access_token, data.refresh_token);
        await storeUserData(data.user);

        return { success: true, data };
    } catch (error) {
        return {
            success: false,
            error: error.message || 'Network error. Please check your connection.',
        };
    }
};

/**
 * Sign in with Google.
 * @returns {Promise<Object>} { success, data?, error? }
 */
export const googleSignIn = async () => {
    try {
        GoogleSignin.configure({
            webClientId: GOOGLE_WEB_CLIENT_ID,
            offlineAccess: false,
        });

        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const userInfo = await GoogleSignin.signIn();
        
        // Get the ID token. The structure of userInfo depends on the library version, 
        // typically it's userInfo.idToken or userInfo.data.idToken
        const idToken = userInfo.idToken || (userInfo.data && userInfo.data.idToken);
        
        if (!idToken) {
             return { success: false, error: 'Google sign in failed: No ID token returned' };
        }

        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.GOOGLE_AUTH}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_token: idToken }),
        });

        const data = await response.json();

        if (!response.ok) {
            // Check if there's an active Google session and sign out if auth failed on our backend
            await GoogleSignin.signOut().catch(() => {});
            return {
                success: false,
                error: data.detail || 'Google sign in failed on server',
            };
        }

        // Store tokens and user data
        await storeTokens(data.access_token, data.refresh_token);
        await storeUserData(data.user);

        return { success: true, data };
    } catch (error) {
        console.error('Google Sign-In Error:', error);
        return {
            success: false,
            error: error.message || 'Google sign in failed',
        };
    }
};

/**
 * Logout the current user.
 * @returns {Promise<Object>} { success }
 */
export const logoutUser = async () => {
    try {
        const token = await getAccessToken();
        if (token) {
            await fetch(`${API_BASE_URL}${API_ENDPOINTS.LOGOUT}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
            });
        }
    } catch (error) {
        console.warn('Logout API call failed (non-critical):', error);
    }

    // Always clear local data regardless of API response
    await clearAuthData();
    return { success: true };
};

/**
 * Get the current user's profile from the server.
 * @returns {Promise<Object>} { success, data?, error? }
 */
export const fetchProfile = async () => {
    try {
        const response = await authFetch(`${API_BASE_URL}${API_ENDPOINTS.PROFILE}`);

        const data = await response.json();

        if (!response.ok) {
            return { success: false, error: data.detail || 'Failed to fetch profile' };
        }

        await storeUserData(data);
        return { success: true, data };
    } catch (error) {
        return { success: false, error: error.message || 'Network error' };
    }
};

/**
 * Update the current user's profile.
 * @param {Object} updates - { display_name?, avatar_url?, current_password?, new_password? }
 * @returns {Promise<Object>} { success, data?, error? }
 */
export const updateProfile = async (updates) => {
    try {
        const response = await authFetch(`${API_BASE_URL}${API_ENDPOINTS.PROFILE}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
        });

        const data = await response.json();

        if (!response.ok) {
            return { success: false, error: data.detail || 'Failed to update profile' };
        }

        await storeUserData(data);
        return { success: true, data };
    } catch (error) {
        return { success: false, error: error.message || 'Network error' };
    }
};

/**
 * Check if the user has a stored session (for app launch auto-login).
 * @returns {Promise<Object|null>} User data if session exists, null otherwise.
 */
export const checkExistingSession = async () => {
    try {
        const token = await getAccessToken();
        if (!token) return null;

        // Validate the token by fetching the profile
        const result = await fetchProfile();
        if (result.success) {
            return result.data;
        }

        // Token invalid or expired, try refresh
        const refreshed = await attemptTokenRefresh();
        if (refreshed) {
            const retryResult = await fetchProfile();
            return retryResult.success ? retryResult.data : null;
        }

        return null;
    } catch (error) {
        console.error('Session check failed:', error);
        return null;
    }
};

/**
 * Request a password reset email.
 * @param {string} email
 * @returns {Promise<Object>} { success, message?, error? }
 */
export const forgotPassword = async (email) => {
    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.FORGOT_PASSWORD}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email }),
        });

        const data = await response.json();

        if (!response.ok) {
            return {
                success: false,
                error: data.detail || 'Failed to request password reset',
            };
        }

        return { 
            success: data.success ?? true, 
            email_registered: data.email_registered, 
            message: data.message 
        };
    } catch (error) {
        return {
            success: false,
            error: error.message || 'Network error. Please check your connection.',
        };
    }
};

/**
 * Reset password using the token received in email.
 * @param {string} token - the plaintext token from the reset email
 * @param {string} email - the email address associated with the reset
 * @param {string} newPassword
 * @returns {Promise<Object>} { success, message?, error? }
 */
export const resetPassword = async (token, email, newPassword) => {
    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.RESET_PASSWORD}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, email, new_password: newPassword }),
        });

        const data = await response.json();

        if (!response.ok) {
            let errorMsg = 'Failed to reset password';
            if (data.detail) {
                errorMsg = Array.isArray(data.detail) ? data.detail.map(e => e.msg).join(', ') : data.detail;
            }
            return {
                success: false,
                error: errorMsg,
            };
        }

        return { success: true, message: data.message };
    } catch (error) {
        return {
            success: false,
            error: error.message || 'Network error. Please check your connection.',
        };
    }
};
