# Clerk Authentication — Required Changes

Full audit of the Clerk login/auth integration in the PokéPrice Expo mobile app.

---

## 🔴 Critical Issues (Will Crash or Break Auth)

### 1. `ForgotPasswordScreen` — Still Uses Old Backend Auth, Not Clerk
**File:** [ForgotPasswordScreen.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/screens/ForgotPasswordScreen.js)

```js
// Line 17 — imports a function that no longer exists
import { forgotPassword } from '../services/authService';
```

`authService.js` was gutted during the Clerk migration — it only exports `getAccessToken` (returns `null`) and `clearAuthData` (no-op). The `forgotPassword` function **does not exist**, so this screen will crash at runtime.

> [!CAUTION]
> This is an **import crash** — the app will error the moment this screen is navigated to.

**Fix:** Rewrite using Clerk's `useSignIn` hook with the `reset_password_email_code` strategy:
```js
const { signIn } = useSignIn();
await signIn.create({ strategy: 'reset_password_email_code', identifier: email });
```

---

### 2. `ResetPasswordScreen` — Same Dead Import Problem
**File:** [ResetPasswordScreen.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/screens/ResetPasswordScreen.js)

```js
// Line 17 — both functions are undefined/non-existent
import { resetPassword, forgotPassword } from '../services/authService';
```

Both `resetPassword` and `forgotPassword` are called but don't exist in `authService.js`. This screen will crash.

> [!CAUTION]
> Same import crash as above. Both password-reset screens are completely broken.

**Fix:** Rewrite to use Clerk's `signIn.attemptFirstFactor` with `strategy: 'reset_password_email_code'` for verification and `signIn.resetPassword` for setting the new password.

---

### 3. `ForgotPasswordScreen` & `ResetPasswordScreen` — Not in Navigation Stack
**File:** [App.js](file:///c:/SRM%20codes/pokeprice/mobile-app/App.js)

Neither screen is registered in the `Stack.Navigator`:
```js
// These screens exist as files but are NOT in the navigator
// ForgotPasswordScreen.js  — not imported, not in stack
// ResetPasswordScreen.js   — not imported, not in stack
```

Even after fixing the code, navigating to them will throw `"The action 'NAVIGATE' ... was not handled"`.

**Fix:** Add both screens to the navigator imports and stack:
```jsx
<Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
<Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
```

---

### 4. `LoginScreen` — No "Forgot Password" Link
**File:** [LoginScreen.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/screens/LoginScreen.js)

There are CSS styles for `forgotPassword` and `forgotPasswordText` (lines 239-247) but **no JSX element** that renders a "Forgot Password?" link. Users have no way to reach the password-reset flow.

**Fix:** Add a `TouchableOpacity` between the password input and login button:
```jsx
<TouchableOpacity
    style={styles.forgotPassword}
    onPress={() => navigation.navigate('ForgotPassword')}
>
    <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
</TouchableOpacity>
```

---

## 🟡 Medium Issues (Functional Bugs / Bad Patterns)

### 5. Guest Mode is Sticky — No Way to Exit Guest Mode
**File:** [authSlice.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/store/authSlice.js)

The Redux slice only has `setGuestMode` (sets `isGuest: true`). There is **no** `clearGuestMode` action. If a guest user later signs in via Clerk, `isGuest` stays `true` forever, causing logic issues in `AppContent` where `initialRoute` is determined by `isSignedIn || isGuest`.

**Fix:** Add a `clearGuestMode` reducer:
```js
reducers: {
    setGuestMode: (state) => { state.isGuest = true; },
    clearGuestMode: (state) => { state.isGuest = false; },
},
```
Dispatch `clearGuestMode()` upon successful sign-in in `LoginScreen` and `RegisterScreen`.

---

### 6. `authService.js` — Dead File, Misleading Exports
**File:** [authService.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/services/authService.js)

This file is effectively dead code. `getAccessToken` always returns `null`, `clearAuthData` is a no-op. Yet `ForgotPasswordScreen` and `ResetPasswordScreen` still import from it (non-existent functions).

**Fix:** Either:
- **Delete the file entirely** and remove all imports, or
- Rewrite it with Clerk-based utilities if you need auth helpers outside React components.

---

### 7. Navigation After Auth Uses `replace` — Can Break Back Stack
**Files:** [LoginScreen.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/screens/LoginScreen.js), [RegisterScreen.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/screens/RegisterScreen.js), [ProfileScreen.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/screens/ProfileScreen.js)

All auth transitions use `navigation.replace('Home')` and `navigation.replace('Login')`. While this is intentional (prevents back-navigating to login), the `AppContent` already determines `initialRoute` from `isSignedIn`. When Clerk's auth state changes, the navigator doesn't auto-reset.

**Recommendation:** Consider using `CommonActions.reset()` instead of `replace()` to fully reset the navigation stack:
```js
navigation.dispatch(
    CommonActions.reset({ index: 0, routes: [{ name: 'Home' }] })
);
```

---

### 8. `@clerk/clerk-expo` Version Is Outdated
**File:** [package.json](file:///c:/SRM%20codes/pokeprice/mobile-app/package.json)

```json
"@clerk/clerk-expo": "^0.20.36"
```

The `^0.20.36` version is significantly behind the current `@clerk/clerk-expo` releases. Recent versions have:
- Better Android deep-link handling for OAuth
- Bug fixes for `useOAuth` on Expo SDK 52
- `__clerk_status` redirect parameter support

**Fix:** Upgrade to the latest `@clerk/clerk-expo` version compatible with Expo SDK 52.

---

## 🟢 Minor Issues / Improvements

### 9. `process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` Throws on Missing Key
**File:** [App.js](file:///c:/SRM%20codes/pokeprice/mobile-app/App.js#L48-L51)

```js
//DELETE THIS LATER!!!
if (!publishableKey) {
    throw new Error('Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY');
}
```

This is marked with a `DELETE THIS LATER` comment. Throwing here is harsh — it crashes the entire app. A graceful fallback or error screen would be better.

---

### 10. `SocialOAuthButton` — Doesn't Handle the `signUp` Transfer Flow
**File:** [SocialOAuthButton.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/components/SocialOAuthButton.js)

When `startOAuthFlow` returns without a `createdSessionId`, it could mean:
- The user cancelled (current handling — shows error)
- A `signUp` transfer is needed (the OAuth account doesn't have a Clerk user yet)

The `signUp` object from `startOAuthFlow` is not destructured, so the transfer flow is silently lost.

**Fix:**
```js
const { createdSessionId, setActive, signUp, signIn } = await startOAuthFlow({ redirectUrl });

if (createdSessionId) {
    await setActive({ session: createdSessionId });
    onSuccess?.(createdSessionId);
} else if (signUp?.status === 'missing_requirements') {
    // Handle the transfer flow — e.g., complete sign-up
} else {
    onError?.('Google Sign-In incomplete or cancelled');
}
```

---

### 11. `screens/index.js` — Doesn't Export Password-Reset Screens
**File:** [index.js](file:///c:/SRM%20codes/pokeprice/mobile-app/src/screens/index.js)

`ForgotPasswordScreen` and `ResetPasswordScreen` exist as files but are not exported from the barrel index.

**Fix:** Add the exports:
```js
export { default as ForgotPasswordScreen } from './ForgotPasswordScreen';
export { default as ResetPasswordScreen } from './ResetPasswordScreen';
```

---

### 12. Console Logs Left in Production Code
**File:** [App.js](file:///c:/SRM%20codes/pokeprice/mobile-app/App.js)

```js
console.log("App.js: Full App Rendering...");
console.log("App.js: Root Layout Ready, Hiding Splash Screen");
console.log("Navigation Container Ready");
```

These should be removed or wrapped in `__DEV__` checks before production.

---

## Summary Checklist

| # | Severity | File | Issue | Status |
|---|----------|------|-------|--------|
| 1 | 🔴 Critical | `ForgotPasswordScreen.js` | Imports non-existent `forgotPassword` — crashes | `[ ]` |
| 2 | 🔴 Critical | `ResetPasswordScreen.js` | Imports non-existent `resetPassword`/`forgotPassword` — crashes | `[ ]` |
| 3 | 🔴 Critical | `App.js` | Password screens not in navigation stack | `[ ]` |
| 4 | 🔴 Critical | `LoginScreen.js` | No "Forgot Password?" link (styles exist, JSX missing) | `[ ]` |
| 5 | 🟡 Medium | `authSlice.js` | No `clearGuestMode` — guest state never resets | `[ ]` |
| 6 | 🟡 Medium | `authService.js` | Dead file with misleading exports | `[ ]` |
| 7 | 🟡 Medium | Multiple | `replace()` doesn't fully reset nav stack | `[ ]` |
| 8 | 🟡 Medium | `package.json` | `@clerk/clerk-expo` version outdated | `[ ]` |
| 9 | 🟢 Minor | `App.js` | Hard crash on missing env var (marked DELETE THIS) | `[ ]` |
| 10 | 🟢 Minor | `SocialOAuthButton.js` | Missing `signUp` transfer flow handling | `[ ]` |
| 11 | 🟢 Minor | `screens/index.js` | Password screens not exported from barrel | `[ ]` |
| 12 | 🟢 Minor | `App.js` | Console logs in production code | `[ ]` |
