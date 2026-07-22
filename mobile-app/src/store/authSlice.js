// Redux slice for guest state management (Clerk handles main auth)
import { createSlice } from '@reduxjs/toolkit';

const initialState = {
    isGuest: false,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        setGuestMode: (state) => {
            state.isGuest = true;
        },
        clearGuestMode: (state) => {
            state.isGuest = false;
        },
    },
});

export const { setGuestMode, clearGuestMode } = authSlice.actions;
export default authSlice.reducer;

