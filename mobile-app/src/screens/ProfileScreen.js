// Profile Screen - Collector account sheet, guest auth entry, and theme preferences
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { AnimatedInput } from '../components';
import {
    AppButton,
    AppIcon,
    EmptyState,
    ErrorBanner,
    PressableScale,
    ScreenHeader,
    useToast,
} from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { clearGuestMode } from '../store/authSlice';
import { clearHistory } from '../store/historySlice';
import { clearApiTokenProvider } from '../services/apiService';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';

const THEME_OPTIONS = [
    { key: 'system', label: 'System', icon: 'smartphone' },
    { key: 'light', label: 'Light', icon: 'sun' },
    { key: 'dark', label: 'Dark', icon: 'moon' },
];

const getInitials = (name) => {
    if (!name || typeof name !== 'string' || !name.trim()) return null;
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
};

const formatDate = (date) => {
    if (!date) return '—';
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
};

const AppearanceCard = ({ mode, colorScheme, colors, onSelect }) => {
    const activeSummary =
        mode === 'system'
            ? `System (${colorScheme === 'dark' ? 'Dark' : 'Light'})`
            : mode === 'dark'
            ? 'Dark'
            : 'Light';

    return (
        <View
            style={[
                styles.sheetCard,
                {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                },
            ]}
        >
            <View style={styles.sheetHeader}>
                <Text style={[styles.microLabel, { color: colors.textTertiary }]}>
                    APPEARANCE
                </Text>
                <Text style={[styles.appearanceStatus, { color: colors.textSecondary }]}>
                    {activeSummary}
                </Text>
            </View>

            <View
                style={[
                    styles.segmentedTrack,
                    {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                    },
                ]}
            >
                {THEME_OPTIONS.map((option) => {
                    const selected = mode === option.key;
                    return (
                        <PressableScale
                            key={option.key}
                            onPress={() => onSelect(option.key)}
                            style={[
                                styles.segmentItem,
                                selected && {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.borderStrong,
                                    borderWidth: 1,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            accessibilityLabel={`${option.label} theme`}
                        >
                            <AppIcon
                                name={option.icon}
                                size={15}
                                color={selected ? colors.primaryText : colors.textTertiary}
                            />
                            <Text
                                style={[
                                    styles.segmentLabel,
                                    {
                                        color: selected
                                            ? colors.textPrimary
                                            : colors.textSecondary,
                                        fontFamily: selected
                                            ? TYPOGRAPHY.fontFamily.bold
                                            : TYPOGRAPHY.fontFamily.medium,
                                    },
                                ]}
                            >
                                {option.label}
                            </Text>
                        </PressableScale>
                    );
                })}
            </View>
        </View>
    );
};

const LedgerRow = ({ label, value, mono = false, first = false, colors }) => (
    <View
        style={[
            styles.ledgerRow,
            !first && { borderTopWidth: 1, borderTopColor: colors.border },
        ]}
    >
        <Text style={[styles.ledgerLabel, { color: colors.textSecondary }]}>
            {label}
        </Text>
        <Text
            style={[
                styles.ledgerValue,
                mono && styles.ledgerValueMono,
                { color: colors.textPrimary },
            ]}
            numberOfLines={1}
        >
            {value || '—'}
        </Text>
    </View>
);

const ProfileScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const toast = useToast();
    const { colors, mode, colorScheme, setThemeMode } = useTheme();
    const { isSignedIn, signOut } = useAuth();
    const { user } = useUser();
    const { isGuest } = useSelector((state) => state.auth);

    const [isEditing, setIsEditing] = useState(false);
    const [displayName, setDisplayName] = useState(
        user?.firstName || user?.username || ''
    );
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [localError, setLocalError] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [confirmAction, setConfirmAction] = useState(null); // 'logout' | 'delete' | null
    const [isProcessingAction, setIsProcessingAction] = useState(false);

    useEffect(() => {
        if (!isEditing) {
            setDisplayName(user?.firstName || user?.username || '');
        }
    }, [user?.firstName, user?.username, isEditing]);

    const handleSelectTheme = (nextMode) => {
        haptics.selection();
        setThemeMode(nextMode);
    };

    const handleSave = async () => {
        setLocalError('');
        let didUpdate = false;

        if (
            displayName.trim() &&
            displayName.trim() !== (user?.firstName || user?.username)
        ) {
            setIsSaving(true);
            try {
                await user?.update({ firstName: displayName.trim() });
                didUpdate = true;
            } catch (err) {
                setLocalError(err.errors?.[0]?.message || 'Failed to update name');
                setIsSaving(false);
                return;
            }
            setIsSaving(false);
        }

        if (newPassword) {
            if (!currentPassword) {
                setLocalError('Current password is required to change password');
                return;
            }
            if (newPassword.length < 8) {
                setLocalError('New password must be at least 8 characters');
                return;
            }
            setIsSaving(true);
            try {
                await user?.updatePassword({
                    currentPassword,
                    newPassword,
                });
                setCurrentPassword('');
                setNewPassword('');
                didUpdate = true;
            } catch (err) {
                setLocalError(err.errors?.[0]?.message || 'Failed to update password');
                setIsSaving(false);
                return;
            }
            setIsSaving(false);
        }

        setIsEditing(false);
        if (didUpdate) {
            haptics.success();
            toast('Profile updated', 'success');
        }
    };

    const handleCancelEdit = () => {
        setDisplayName(user?.firstName || user?.username || '');
        setCurrentPassword('');
        setNewPassword('');
        setLocalError('');
        setIsEditing(false);
    };

    const executeLogout = async () => {
        setIsProcessingAction(true);
        try {
            if (user?.id) {
                await dispatch(clearHistory(user.id)).unwrap?.().catch(() => {});
            }
        } catch (_) {
            /* non-fatal */
        }
        dispatch(clearGuestMode());
        clearApiTokenProvider();
        try {
            await signOut();
        } finally {
            setIsProcessingAction(false);
            setConfirmAction(null);
        }
        navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    };

    const executeDeleteAccount = async () => {
        setIsProcessingAction(true);
        try {
            if (user?.id) {
                await dispatch(clearHistory(user.id)).unwrap?.().catch(() => {});
            }
            dispatch(clearGuestMode());
            clearApiTokenProvider();
            await user?.delete();
            setIsProcessingAction(false);
            setConfirmAction(null);
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        } catch (e) {
            setIsProcessingAction(false);
            setConfirmAction(null);
            toast('Failed to delete account', 'error');
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Delete account failed:', e?.message);
            }
        }
    };

    // Guest state — invite to sign in + allow theme switching
    if (!isSignedIn || isGuest) {
        return (
            <SafeAreaView
                style={[styles.container, { backgroundColor: colors.background }]}
                edges={['top']}
            >
                <ScreenHeader title="Profile" style={styles.constrained} />
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.guestScroll}
                >
                    <View
                        style={[
                            styles.sheetCard,
                            styles.guestCard,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <EmptyState
                            icon="user"
                            title="You're browsing as a guest"
                            subtitle="Sign in to save your scan history and keep your collection in sync"
                            actionLabel="Sign In"
                            actionVariant="primary"
                            onAction={() => navigation.navigate('Login')}
                            style={styles.guestEmpty}
                        />
                        <AppButton
                            title="Create Account"
                            variant="secondary"
                            size="md"
                            onPress={() => navigation.navigate('Register')}
                            style={styles.guestSecondary}
                        />
                    </View>

                    <AppearanceCard
                        mode={mode}
                        colorScheme={colorScheme}
                        colors={colors}
                        onSelect={handleSelectTheme}
                    />
                </ScrollView>
            </SafeAreaView>
        );
    }

    const resolvedName = user?.firstName || user?.username || 'Collector';
    const initials = getInitials(user?.firstName || user?.username);
    const primaryEmail = user?.primaryEmailAddress?.emailAddress || '';

    return (
        <SafeAreaView
            style={[styles.container, { backgroundColor: colors.background }]}
            edges={['top']}
        >
            <ScreenHeader
                title="Profile"
                style={styles.constrained}
                right={{
                    icon: 'log-out',
                    color: colors.error,
                    onPress: () => {
                        haptics.selection();
                        setConfirmAction('logout');
                    },
                    accessibilityLabel: 'Sign out',
                }}
            />

            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'web' ? undefined : 'padding'}
            >
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                {/* Collector Identity Header */}
                <View style={styles.identityBlock}>
                    {user?.imageUrl ? (
                        <Image
                            source={{ uri: user.imageUrl }}
                            style={[
                                styles.avatarImage,
                                { borderColor: colors.borderStrong },
                            ]}
                        />
                    ) : (
                        <View
                            style={[
                                styles.avatarFallback,
                                {
                                    backgroundColor: colors.surfaceAlt,
                                    borderColor: colors.borderStrong,
                                },
                            ]}
                        >
                            {initials ? (
                                <Text
                                    style={[
                                        styles.avatarInitials,
                                        { color: colors.textPrimary },
                                    ]}
                                >
                                    {initials}
                                </Text>
                            ) : (
                                <AppIcon
                                    name="user"
                                    size={30}
                                    color={colors.textSecondary}
                                />
                            )}
                        </View>
                    )}

                    <Text style={[styles.displayName, { color: colors.textPrimary }]}>
                        {resolvedName}
                    </Text>
                    {primaryEmail ? (
                        <Text style={[styles.email, { color: colors.textSecondary }]}>
                            {primaryEmail}
                        </Text>
                    ) : null}
                    <Text style={[styles.memberSince, { color: colors.textTertiary }]}>
                        MEMBER SINCE {formatDate(user?.createdAt).toUpperCase()}
                    </Text>
                </View>

                {/* Inline Confirmation Sheet (Sign Out / Delete Account) */}
                {confirmAction === 'logout' ? (
                    <View
                        style={[
                            styles.sheetCard,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.borderStrong,
                            },
                        ]}
                    >
                        <Text style={[styles.confirmTitle, { color: colors.textPrimary }]}>
                            Sign out of PokéPrice?
                        </Text>
                        <Text
                            style={[
                                styles.confirmSubtitle,
                                { color: colors.textSecondary },
                            ]}
                        >
                            Scans cached for this account will be cleared from this device.
                        </Text>
                        <View style={styles.confirmActions}>
                            <AppButton
                                title="Cancel"
                                variant="secondary"
                                size="sm"
                                onPress={() => setConfirmAction(null)}
                                style={styles.confirmBtn}
                            />
                            <AppButton
                                title="Sign Out"
                                variant="danger"
                                size="sm"
                                loading={isProcessingAction}
                                onPress={executeLogout}
                                style={styles.confirmBtn}
                            />
                        </View>
                    </View>
                ) : null}

                {confirmAction === 'delete' ? (
                    <View
                        style={[
                            styles.sheetCard,
                            {
                                backgroundColor: colors.errorSubtle,
                                borderColor: colors.error,
                            },
                        ]}
                    >
                        <Text style={[styles.confirmTitle, { color: colors.textPrimary }]}>
                            Delete your account permanently?
                        </Text>
                        <Text
                            style={[
                                styles.confirmSubtitle,
                                { color: colors.textSecondary },
                            ]}
                        >
                            This permanently deletes your account and clears scan history.
                        </Text>
                        <View style={styles.confirmActions}>
                            <AppButton
                                title="Cancel"
                                variant="secondary"
                                size="sm"
                                onPress={() => setConfirmAction(null)}
                                style={styles.confirmBtn}
                            />
                            <AppButton
                                title="Delete"
                                variant="danger"
                                size="sm"
                                loading={isProcessingAction}
                                onPress={executeDeleteAccount}
                                style={styles.confirmBtn}
                            />
                        </View>
                    </View>
                ) : null}

                {/* Account Ledger Sheet */}
                <View
                    style={[
                        styles.sheetCard,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <View style={styles.sheetHeader}>
                        <Text style={[styles.microLabel, { color: colors.textTertiary }]}>
                            {isEditing ? 'EDIT ACCOUNT' : 'ACCOUNT'}
                        </Text>
                        {!isEditing ? (
                            <PressableScale
                                onPress={() => {
                                    haptics.selection();
                                    setIsEditing(true);
                                }}
                                accessibilityLabel="Edit profile"
                            >
                                <Text
                                    style={[
                                        styles.editLink,
                                        { color: colors.primaryText },
                                    ]}
                                >
                                    Edit
                                </Text>
                            </PressableScale>
                        ) : null}
                    </View>

                    <ErrorBanner
                        message={localError}
                        onDismiss={() => setLocalError('')}
                    />

                    {isEditing ? (
                        <View>
                            <AnimatedInput
                                label="Display Name"
                                icon="text-outline"
                                placeholder="Your display name"
                                value={displayName}
                                onChangeText={setDisplayName}
                                editable={true}
                                maxLength={100}
                            />

                            <AnimatedInput
                                label="Email"
                                icon="mail-outline"
                                value={primaryEmail}
                                editable={false}
                                keyboardType="email-address"
                            />

                            {user?.passwordEnabled ? (
                                <>
                                    <View
                                        style={[
                                            styles.divider,
                                            { backgroundColor: colors.border },
                                        ]}
                                    />
                                    <Text
                                        style={[
                                            styles.subsectionTitle,
                                            { color: colors.textPrimary },
                                        ]}
                                    >
                                        Change Password
                                    </Text>
                                    <AnimatedInput
                                        label="Current Password"
                                        icon="lock-closed-outline"
                                        placeholder="Enter current password"
                                        value={currentPassword}
                                        onChangeText={setCurrentPassword}
                                        isPassword={true}
                                    />
                                    <AnimatedInput
                                        label="New Password"
                                        icon="lock-closed-outline"
                                        placeholder="Enter new password"
                                        value={newPassword}
                                        onChangeText={setNewPassword}
                                        isPassword={true}
                                    />
                                </>
                            ) : null}

                            <View style={styles.editActions}>
                                <AppButton
                                    title="Cancel"
                                    onPress={handleCancelEdit}
                                    variant="secondary"
                                    size="md"
                                    style={styles.cancelBtn}
                                />
                                <AppButton
                                    title="Save Changes"
                                    onPress={handleSave}
                                    loading={isSaving}
                                    size="md"
                                    style={styles.saveBtn}
                                />
                            </View>
                        </View>
                    ) : (
                        <View>
                            <LedgerRow
                                first
                                label="Display Name"
                                value={user?.firstName || user?.username || 'Not set'}
                                colors={colors}
                            />
                            {user?.username ? (
                                <LedgerRow
                                    label="Username"
                                    value={`@${user.username}`}
                                    colors={colors}
                                />
                            ) : null}
                            <LedgerRow
                                label="Email"
                                value={primaryEmail}
                                colors={colors}
                            />
                            <LedgerRow
                                label="Member Since"
                                value={formatDate(user?.createdAt)}
                                mono
                                colors={colors}
                            />
                        </View>
                    )}
                </View>

                {/* Appearance Selector */}
                <AppearanceCard
                    mode={mode}
                    colorScheme={colorScheme}
                    colors={colors}
                    onSelect={handleSelectTheme}
                />

                {/* Session & Danger Actions */}
                <View style={styles.sessionSection}>
                    <AppButton
                        title="Sign Out"
                        icon="log-out"
                        variant="secondary"
                        size="md"
                        onPress={() => {
                            haptics.selection();
                            setConfirmAction('logout');
                        }}
                    />

                    <PressableScale
                        onPress={() => {
                            haptics.selection();
                            setConfirmAction('delete');
                        }}
                        style={styles.deleteRow}
                        accessibilityLabel="Delete account"
                    >
                        <AppIcon name="trash-2" size={16} color={colors.error} />
                        <Text
                            style={[styles.deleteAccountText, { color: colors.error }]}
                        >
                            Delete Account
                        </Text>
                    </PressableScale>
                </View>
            </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    guestScroll: {
        paddingTop: SPACING.lg,
        paddingBottom: SPACING.xxl,
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
    },
    guestCard: {
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.lg,
    },
    guestEmpty: {
        paddingHorizontal: 0,
        paddingTop: SPACING.md,
        paddingBottom: 0,
    },
    guestSecondary: {
        marginTop: SPACING.sm,
        alignSelf: 'stretch',
    },
    constrained: {
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
    },
    scrollContent: {
        paddingBottom: SPACING.xxl,
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
    },
    identityBlock: {
        alignItems: 'center',
        paddingVertical: SPACING.lg,
        paddingHorizontal: SPACING.lg,
    },
    avatarImage: {
        width: 84,
        height: 84,
        borderRadius: BORDER_RADIUS.round,
        borderWidth: 1,
        marginBottom: SPACING.md,
    },
    avatarFallback: {
        width: 84,
        height: 84,
        borderRadius: BORDER_RADIUS.round,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
    },
    avatarInitials: {
        fontFamily: TYPOGRAPHY.fontFamily.extrabold,
        fontSize: TYPOGRAPHY.sizes.xl,
        letterSpacing: -0.3,
    },
    displayName: {
        ...TYPOGRAPHY.presets.h1,
        fontSize: TYPOGRAPHY.sizes.xl,
    },
    email: {
        ...TYPOGRAPHY.presets.caption,
        marginTop: 2,
    },
    memberSince: {
        ...TYPOGRAPHY.presets.microLabel,
        marginTop: SPACING.sm,
    },
    sheetCard: {
        marginHorizontal: SPACING.lg,
        marginBottom: SPACING.md,
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.lg,
        padding: SPACING.lg,
    },
    sheetHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: SPACING.md,
    },
    microLabel: {
        ...TYPOGRAPHY.presets.microLabel,
    },
    appearanceStatus: {
        ...TYPOGRAPHY.presets.caption,
    },
    segmentedTrack: {
        flexDirection: 'row',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        padding: 3,
        gap: 3,
    },
    segmentItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: SPACING.sm + 1,
        borderRadius: BORDER_RADIUS.sm + 2,
    },
    segmentLabel: {
        fontSize: TYPOGRAPHY.sizes.sm,
    },
    editLink: {
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        fontSize: TYPOGRAPHY.sizes.sm,
    },
    ledgerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: SPACING.sm + 4,
        gap: SPACING.md,
    },
    ledgerLabel: {
        ...TYPOGRAPHY.presets.caption,
    },
    ledgerValue: {
        ...TYPOGRAPHY.presets.bodyStrong,
        fontSize: TYPOGRAPHY.sizes.sm + 1,
        flexShrink: 1,
        textAlign: 'right',
    },
    ledgerValueMono: {
        ...TYPOGRAPHY.presets.mono,
        fontSize: TYPOGRAPHY.sizes.sm,
    },
    divider: {
        height: 1,
        marginVertical: SPACING.md,
    },
    subsectionTitle: {
        ...TYPOGRAPHY.presets.bodyStrong,
        marginBottom: SPACING.md,
    },
    editActions: {
        flexDirection: 'row',
        gap: SPACING.sm + 2,
        marginTop: SPACING.sm,
    },
    cancelBtn: {
        flex: 1,
    },
    saveBtn: {
        flex: 2,
    },
    confirmTitle: {
        ...TYPOGRAPHY.presets.bodyStrong,
    },
    confirmSubtitle: {
        ...TYPOGRAPHY.presets.caption,
        marginTop: 2,
        marginBottom: SPACING.md,
    },
    confirmActions: {
        flexDirection: 'row',
        gap: SPACING.sm,
    },
    confirmBtn: {
        flex: 1,
    },
    sessionSection: {
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.xs,
        alignItems: 'stretch',
        gap: SPACING.md,
    },
    deleteRow: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        gap: SPACING.sm,
        paddingVertical: SPACING.sm,
        paddingHorizontal: SPACING.md,
    },
    deleteAccountText: {
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        fontSize: TYPOGRAPHY.sizes.sm,
    },
});

export default ProfileScreen;
