// Redux store configuration
import { configureStore } from '@reduxjs/toolkit';
import scanReducer from './scanSlice';
import historyReducer from './historySlice';
import authReducer from './authSlice';

export const store = configureStore({
    reducer: {
        scan: scanReducer,
        history: historyReducer,
        auth: authReducer,
    },
    // currentImage is a string URI (serializable); keep the default
    // serializable check enabled to catch real non-serializable leaks.
});

export default store;
