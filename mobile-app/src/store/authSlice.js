// Redux slice for authentication state management
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import {
    loginUser,
    registerUser,
    logoutUser,
    fetchProfile,
    updateProfile,
    checkExistingSession,
    googleSignIn,
} from '../services/authService';

// ─── Async Thunks ───

export const performLogin = createAsyncThunk(
    'auth/login',
    async ({ email, password }, { rejectWithValue }) => {
        const result = await loginUser(email, password);
        if (!result.success) {
            return rejectWithValue(result.error);
        }
        return result.data;
    }
);

export const performGoogleSignIn = createAsyncThunk(
    'auth/googleSignIn',
    async (_, { rejectWithValue }) => {
        const result = await googleSignIn();
        if (!result.success) {
            return rejectWithValue(result.error);
        }
        return result.data;
    }
);

export const performRegister = createAsyncThunk(
    'auth/register',
    async ({ username, email, password, displayName }, { rejectWithValue }) => {
        const result = await registerUser(username, email, password, displayName);
        if (!result.success) {
            return rejectWithValue(result.error);
        }
        return result.data;
    }
);

export const performLogout = createAsyncThunk(
    'auth/logout',
    async (_, { rejectWithValue }) => {
        const result = await logoutUser();
        if (!result.success) {
            return rejectWithValue('Logout failed');
        }
        return true;
    }
);

export const restoreSession = createAsyncThunk(
    'auth/restoreSession',
    async (_, { rejectWithValue }) => {
        const user = await checkExistingSession();
        if (!user) {
            return rejectWithValue('No active session');
        }
        return user;
    }
);

export const loadProfile = createAsyncThunk(
    'auth/loadProfile',
    async (_, { rejectWithValue }) => {
        const result = await fetchProfile();
        if (!result.success) {
            return rejectWithValue(result.error);
        }
        return result.data;
    }
);

export const editProfile = createAsyncThunk(
    'auth/editProfile',
    async (updates, { rejectWithValue }) => {
        const result = await updateProfile(updates);
        if (!result.success) {
            return rejectWithValue(result.error);
        }
        return result.data;
    }
);

// ─── Slice ───

const initialState = {
    user: null,
    isAuthenticated: false,
    isGuest: false,          // true if user tapped "Continue as Guest"
    isLoading: false,
    isRestoringSession: true, // true while checking stored tokens at app launch
    error: null,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        setGuestMode: (state) => {
            state.isGuest = true;
            state.isAuthenticated = false;
            state.isRestoringSession = false;
            state.user = null;
        },
        clearAuthError: (state) => {
            state.error = null;
        },
        // Called when session restoration completes (even if no session found)
        sessionCheckComplete: (state) => {
            state.isRestoringSession = false;
        },
    },
    extraReducers: (builder) => {
        builder
            // --- Login ---
            .addCase(performLogin.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(performLogin.fulfilled, (state, action) => {
                state.isLoading = false;
                state.isAuthenticated = true;
                state.isGuest = false;
                state.user = action.payload.user;
            })
            .addCase(performLogin.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload || 'Login failed';
            })

            // --- Register ---
            .addCase(performRegister.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(performRegister.fulfilled, (state, action) => {
                state.isLoading = false;
                state.isAuthenticated = true;
                state.isGuest = false;
                state.user = action.payload.user;
            })
            .addCase(performRegister.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload || 'Registration failed';
            })

            // --- Google Sign In ---
            .addCase(performGoogleSignIn.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(performGoogleSignIn.fulfilled, (state, action) => {
                state.isLoading = false;
                state.isAuthenticated = true;
                state.isGuest = false;
                state.user = action.payload.user;
            })
            .addCase(performGoogleSignIn.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload || 'Google sign in failed';
            })

            // --- Logout ---
            .addCase(performLogout.fulfilled, (state) => {
                state.user = null;
                state.isAuthenticated = false;
                state.isGuest = false;
            })

            // --- Restore Session ---
            .addCase(restoreSession.pending, (state) => {
                state.isRestoringSession = true;
            })
            .addCase(restoreSession.fulfilled, (state, action) => {
                state.isRestoringSession = false;
                state.isAuthenticated = true;
                state.user = action.payload;
            })
            .addCase(restoreSession.rejected, (state) => {
                state.isRestoringSession = false;
                state.isAuthenticated = false;
                state.user = null;
            })

            // --- Load Profile ---
            .addCase(loadProfile.fulfilled, (state, action) => {
                state.user = action.payload;
            })

            // --- Edit Profile ---
            .addCase(editProfile.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(editProfile.fulfilled, (state, action) => {
                state.isLoading = false;
                state.user = action.payload;
            })
            .addCase(editProfile.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload || 'Profile update failed';
            });
    },
});

export const { setGuestMode, clearAuthError, sessionCheckComplete } = authSlice.actions;
export default authSlice.reducer;
