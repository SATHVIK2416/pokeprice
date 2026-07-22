// Profile Screen - User profile management
import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
    Image,
    Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AnimatedInput } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';
import { useDispatch } from 'react-redux';
import { clearGuestMode } from '../store/authSlice';
import { useAuth, useUser } from '@clerk/clerk-expo';

const ProfileScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { signOut } = useAuth();
    const { user } = useUser();

    const [isEditing, setIsEditing] = useState(false);
    const [displayName, setDisplayName] = useState(user?.firstName || user?.username || '');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [localError, setLocalError] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const saveScaleAnim = useRef(new Animated.Value(1)).current;

    const handleSavePressIn = () => {
        Animated.spring(saveScaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
        }).start();
    };

    const handleSavePressOut = () => {
        Animated.spring(saveScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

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

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.headerButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Profile</Text>
                <TouchableOpacity onPress={handleLogout} style={styles.headerButton}>
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
            </View>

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
                            <Text style={styles.avatarText}>{getInitials(user?.firstName || user?.username)}</Text>
                        </View>
                    )}
                    <Text style={styles.displayName}>{user?.firstName || user?.username}</Text>
                    {user?.username && <Text style={styles.username}>@{user?.username}</Text>}
                    <Text style={styles.email}>{user?.primaryEmailAddress?.emailAddress}</Text>
                    <Text style={styles.memberSince}>
                        Member since {formatDate(user?.createdAt)}
                    </Text>
                </View>

                {/* Edit Profile Section */}
                <View style={styles.editSection}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>
                            {isEditing ? 'Edit Profile' : 'Profile Info'}
                        </Text>
                        {!isEditing && (
                            <TouchableOpacity onPress={() => setIsEditing(true)}>
                                <Text style={styles.editButtonText}>Edit</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {localError ? (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                            <Text style={styles.errorText}>{localError}</Text>
                        </View>
                    ) : null}

                    {/* Display Name */}
                    <AnimatedInput
                        label="Display Name"
                        icon="text-outline"
                        placeholder="Your display name"
                        value={displayName}
                        onChangeText={setDisplayName}
                        editable={isEditing}
                        maxLength={100}
                    />

                    {/* Email (read-only) */}
                    <AnimatedInput
                        label="Email"
                        icon="mail-outline"
                        value={user?.primaryEmailAddress?.emailAddress}
                        editable={false}
                        keyboardType="email-address"
                    />

                    {/* Password Change (only in edit mode) */}
                    {isEditing && user?.passwordEnabled && (
                        <>
                            <View style={styles.divider} />
                            <Text style={styles.passwordSectionTitle}>Change Password</Text>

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

                    {/* Edit mode buttons */}
                    {isEditing && (
                        <View style={styles.editActions}>
                            <TouchableOpacity
                                style={styles.cancelButton}
                                onPress={handleCancel}
                            >
                                <Text style={styles.cancelButtonText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleSave}
                                onPressIn={handleSavePressIn}
                                onPressOut={handleSavePressOut}
                                disabled={isSaving}
                                activeOpacity={0.9}
                            >
                                <Animated.View style={{ transform: [{ scale: saveScaleAnim }] }}>
                                    <LinearGradient
                                        colors={[COLORS.primary, COLORS.accent]}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 0 }}
                                        style={[styles.saveButton, isSaving && styles.primaryButtonDisabled]}
                                    >
                                        {isSaving ? (
                                            <ActivityIndicator color={COLORS.textInverse} size="small" />
                                        ) : (
                                            <Text style={styles.saveButtonText}>Save Changes</Text>
                                        )}
                                    </LinearGradient>
                                </Animated.View>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Logout Button (non-edit mode) */}
                    {!isEditing && (
                        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                            <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
                            <Text style={styles.logoutButtonText}>Logout</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Danger Zone */}
                <View style={styles.dangerSection}>
                    <TouchableOpacity onPress={handleDeleteAccount}>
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
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.md,
        paddingBottom: SPACING.md,
        backgroundColor: COLORS.surface,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceAlt,
    },
    headerButton: {
        padding: SPACING.xs,
    },
    headerTitle: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    logoutText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.error,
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
    editSection: {
        paddingHorizontal: SPACING.lg,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: SPACING.md,
    },
    sectionTitle: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
    editButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.primary,
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FEE2E2',
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        gap: SPACING.sm,
    },
    errorText: {
        flex: 1,
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.error,
    },
    divider: {
        height: 1,
        backgroundColor: COLORS.surfaceAlt,
        marginVertical: SPACING.lg,
    },
    passwordSectionTitle: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginBottom: SPACING.md,
    },
    editActions: {
        flexDirection: 'row',
        gap: SPACING.md,
        marginTop: SPACING.md,
    },
    cancelButton: {
        flex: 1,
        borderRadius: BORDER_RADIUS.round,
        paddingVertical: SPACING.md,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.surfaceAlt,
        backgroundColor: COLORS.surface,
    },
    cancelButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textSecondary,
    },
    saveButton: {
        flex: 2,
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.round,
        paddingVertical: SPACING.md,
        alignItems: 'center',
        ...SHADOWS.md,
    },
    primaryButtonDisabled: {
        opacity: 0.7,
    },
    saveButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '700',
        color: COLORS.textInverse,
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: SPACING.xl,
        paddingVertical: SPACING.md,
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.error,
        gap: SPACING.sm,
    },
    logoutButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.error,
    },
    dangerSection: {
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.xl,
        alignItems: 'center',
    },
    deleteAccountText: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.error,
        opacity: 0.7,
    },
});

export default ProfileScreen;
