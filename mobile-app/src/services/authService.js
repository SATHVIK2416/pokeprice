// Authentication API service replaced by Clerk
import * as SecureStore from 'expo-secure-store';

export const getAccessToken = async () => {
    // Attempt to read from SecureStore if we really need it outside React
    try {
      // Note: Getting Clerk token outside React requires the Clerk singleton or passing it.
      // We will update apiService to expect the token as an argument.
      return null; 
    } catch {
      return null;
    }
};

export const clearAuthData = async () => {
    // Handled by Clerk's signOut() hook
};
