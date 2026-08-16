// Profile Screen - User profile management (tab)
import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Alert,
    Image,
    TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedInput } from '../components';
import { ScreenHeader, AppButton, ErrorBanner, EmptyState } from '../components/ui';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';
import { useDispatch, useSelector } from 'react-redux';
import { clearGuestMode } from '../store/authSlice';
import { useAuth, useUser } from '@clerk/clerk-expo';

const ProfileScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { isSignedIn, signOut } = useAuth();
    const { user } = useUser();
    const { isGuest } = useSelector((state) => state.auth);

    const [isEditing, setIsEditing] = useState(false);
    const [displayName, setDisplayName] = useState(user?.firstName || user?.username || '');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [localError, setLocalError] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const getInitials = (name) => {
        if (!name) return '?';
        const parts = name.trim().split(/\s+/);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return name.substring(0, 2).toUpperCase();
    };

    const formatDate = (date) => {
        if (!date) return 'N/A';
        return new Date(date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    };

    const handleSave = async () => {
        setLocalError('');

        if (displayName.trim() && displayName.trim() !== (user?.firstName || user?.username)) {
            setIsSaving(true);
            try {
                await user?.update({ firstName: displayName.trim() });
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
            } catch (err) {
                setLocalError(err.errors?.[0]?.message || 'Failed to update password');
                setIsSaving(false);
                return;
            }
            setIsSaving(false);
        }

        setIsEditing(false);
    };

    const handleCancel = () => {
        setDisplayName(user?.firstName || user?.username || '');
        setCurrentPassword('');
        setNewPassword('');
        setLocalError('');
        setIsEditing(false);
    };

    const handleLogout = () => {
        Alert.alert(
            'Logout',
            'Are you sure you want to logout?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Logout',
                    style: 'destructive',
                    onPress: async () => {
                        dispatch(clearGuestMode());
                        await signOut();
                        navigation.replace('Login');
                    },
                },
            ],
        );
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            'Delete Account',
            'This will permanently delete your account. Are you sure?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            dispatch(clearGuestMode());
                            await user?.delete();
                            navigation.replace('Login');
                        } catch (e) {
                            Alert.alert('Error', 'Failed to delete account');
                            console.error(e);
                        }
                    },
                },
            ],
        );
    };

    // Guest state - invite to sign in instead of showing account management
    if (!isSignedIn || isGuest) {
        return (
            <SafeAreaView style={styles.container} edges={['top']}>
                <ScreenHeader title="Profile" />
                <View style={styles.guestWrap}>
                    <EmptyState
                        icon="person-circle-outline"
                        title="You're browsing as a guest"
                        subtitle="Sign in to save your scan history and keep your collection in sync"
                        actionLabel="Sign In"
                        onAction={() => navigation.navigate('Login')}
                    />
                    <AppButton
                        title="Create Account"
                        variant="secondary"
                        onPress={() => navigation.navigate('Register')}
                        style={styles.guestSecondary}
                    />
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                title="Profile"
                right={{
                    icon: 'log-out-outline',
                    color: COLORS.error,
                    onPress: handleLogout,
                    accessibilityLabel: 'Logout',
                }}
            />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
            >
                {/* Avatar + User Info */}
                <View style={styles.profileSection}>
                    {user?.imageUrl ? (
                        <Image source={{ uri: user.imageUrl }} style={styles.avatarImage} />
                    ) : (
                        <View style={styles.avatarCircle}>
                            <Text style={styles.avatarText}>
                                {getInitials(user?.firstName || user?.username)}
                            </Text>
                        </View>
                    )}
                    <Text style={styles.displayName}>{user?.firstName || user?.username}</Text>
                    {user?.username && <Text style={styles.username}>@{user?.username}</Text>}
                    <Text style={styles.email}>
                        {user?.primaryEmailAddress?.emailAddress}
                    </Text>
                    <Text style={styles.memberSince}>
                        Member since {formatDate(user?.createdAt)}
                    </Text>
                </View>

                {/* Account section */}
                <View style={styles.card}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>
                            {isEditing ? 'Edit Profile' : 'Account'}
                        </Text>
                        {!isEditing && (
                            <TouchableOpacity
                                onPress={() => setIsEditing(true)}
                                accessibilityRole="button"
                                accessibilityLabel="Edit profile"
                            >
                                <Text style={styles.editButtonText}>Edit</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <ErrorBanner message={localError} onDismiss={() => setLocalError('')} />

                    <AnimatedInput
                        label="Display Name"
                        icon="text-outline"
                        placeholder="Your display name"
                        value={displayName}
                        onChangeText={setDisplayName}
                        editable={isEditing}
                        maxLength={100}
                    />

                    <AnimatedInput
                        label="Email"
                        icon="mail-outline"
                        value={user?.primaryEmailAddress?.emailAddress}
                        editable={false}
                        keyboardType="email-address"
                    />

                    {/* Password change (edit mode only) */}
                    {isEditing && user?.passwordEnabled && (
                        <>
                            <View style={styles.divider} />
                            <Text style={styles.subsectionTitle}>Change Password</Text>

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
                    )}

                    {isEditing && (
                        <View style={styles.editActions}>
                            <AppButton
                                title="Cancel"
                                onPress={handleCancel}
                                variant="secondary"
                                style={styles.editButton}
                            />
                            <AppButton
                                title="Save Changes"
                                onPress={handleSave}
                                loading={isSaving}
                                style={[styles.editButton, styles.saveButton]}
                            />
                        </View>
                    )}
                </View>

                {/* Danger zone */}
                <View style={styles.dangerSection}>
                    <TouchableOpacity
                        onPress={handleDeleteAccount}
                        style={styles.deleteRow}
                        accessibilityRole="button"
                        accessibilityLabel="Delete account"
                    >
                        <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                        <Text style={styles.deleteAccountText}>Delete Account</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    guestWrap: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: SPACING.lg,
    },
    guestSecondary: {
        marginTop: SPACING.sm,
        alignSelf: 'stretch',
    },
    scrollContent: {
        paddingBottom: SPACING.xxl,
    },
    profileSection: {
        alignItems: 'center',
        paddingVertical: SPACING.xl,
        paddingHorizontal: SPACING.lg,
    },
    avatarCircle: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: COLORS.primary,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
        ...SHADOWS.md,
    },
    avatarText: {
        fontSize: TYPOGRAPHY.sizes.xxl,
        fontWeight: '700',
        color: COLORS.textInverse,
    },
    avatarImage: {
        width: 96,
        height: 96,
        borderRadius: 48,
        marginBottom: SPACING.md,
    },
    displayName: {
        fontSize: TYPOGRAPHY.sizes.xl,
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    username: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
        marginTop: SPACING.xs,
    },
    email: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textSecondary,
        marginTop: SPACING.xs,
    },
    memberSince: {
        fontSize: TYPOGRAPHY.sizes.xs,
        color: COLORS.textTertiary,
        marginTop: SPACING.sm,
    },
    card: {
        marginHorizontal: SPACING.lg,
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.lg,
        padding: SPACING.lg,
        ...SHADOWS.sm,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: SPACING.md,
    },
    sectionTitle: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    subsectionTitle: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginBottom: SPACING.md,
    },
    editButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.primary,
    },
    divider: {
        height: 1,
        backgroundColor: COLORS.border,
        marginVertical: SPACING.lg,
    },
    editActions: {
        flexDirection: 'row',
        gap: SPACING.md,
        marginTop: SPACING.md,
    },
    editButton: {
        flex: 1,
    },
    saveButton: {
        flex: 2,
    },
    dangerSection: {
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.xl,
        alignItems: 'center',
    },
    deleteRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.sm,
        padding: SPACING.sm,
    },
    deleteAccountText: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.error,
        opacity: 0.7,
        fontWeight: '600',
    },
});

export default ProfileScreen;
