// Profile Screen - User profile management
import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
    Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { performLogout, editProfile } from '../store/authSlice';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ProfileScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { user, isLoading, error } = useSelector((state) => state.auth);

    const [isEditing, setIsEditing] = useState(false);
    const [displayName, setDisplayName] = useState(user?.display_name || '');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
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

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    };

    const handleSave = async () => {
        setLocalError('');

        const updates = {};
        if (displayName.trim() && displayName.trim() !== user?.display_name) {
            updates.display_name = displayName.trim();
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
            updates.current_password = currentPassword;
            updates.new_password = newPassword;
        }

        if (Object.keys(updates).length === 0) {
            setIsEditing(false);
            return;
        }

        setIsSaving(true);
        const result = await dispatch(editProfile(updates));
        setIsSaving(false);

        if (editProfile.fulfilled.match(result)) {
            setCurrentPassword('');
            setNewPassword('');
            setIsEditing(false);
        }
    };

    const handleCancel = () => {
        setDisplayName(user?.display_name || '');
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
                        await dispatch(performLogout());
                        navigation.replace('Login');
                    },
                },
            ],
        );
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            'Delete Account',
            'This will deactivate your account. You can contact support to reactivate it later. Are you sure?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const { getAccessToken, clearAuthData } = require('../services/authService');
                            const { API_BASE_URL, API_ENDPOINTS } = require('../utils/constants');
                            const token = await getAccessToken();
                            const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.PROFILE}`, {
                                method: 'DELETE',
                                headers: {
                                    'Authorization': `Bearer ${token}`,
                                    'Content-Type': 'application/json',
                                },
                            });
                            if (response.ok) {
                                await clearAuthData();
                                navigation.replace('Login');
                            } else {
                                const data = await response.json();
                                Alert.alert('Error', data.detail || 'Failed to delete account');
                            }
                        } catch (e) {
                            Alert.alert('Error', 'Network error. Please try again.');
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
                    {user?.avatar_url ? (
                        <Image source={{ uri: user.avatar_url }} style={styles.avatarImage} />
                    ) : (
                        <View style={styles.avatarCircle}>
                            <Text style={styles.avatarText}>{getInitials(user?.display_name || user?.username)}</Text>
                        </View>
                    )}
                    <Text style={styles.displayName}>{user?.display_name || user?.username}</Text>
                    <Text style={styles.username}>@{user?.username}</Text>
                    <Text style={styles.email}>{user?.email}</Text>
                    <Text style={styles.memberSince}>
                        Member since {formatDate(user?.created_at)}
                    </Text>
                    {user?.google_id && (
                        <View style={styles.googleBadge}>
                            <Ionicons name="logo-google" size={12} color="#DB4437" />
                            <Text style={styles.googleBadgeText}>Signed in with Google</Text>
                        </View>
                    )}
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

                    {(error || localError) && (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                            <Text style={styles.errorText}>{localError || error}</Text>
                        </View>
                    )}

                    {/* Display Name */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Display Name</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="text-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                            <TextInput
                                style={[styles.input, !isEditing && styles.inputDisabled]}
                                placeholder="Your display name"
                                placeholderTextColor={COLORS.textTertiary}
                                value={displayName}
                                onChangeText={setDisplayName}
                                editable={isEditing}
                                maxLength={100}
                            />
                        </View>
                    </View>

                    {/* Username (read-only) */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Username</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="at-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                            <TextInput
                                style={[styles.input, styles.inputDisabled]}
                                value={`@${user?.username}`}
                                editable={false}
                            />
                        </View>
                    </View>

                    {/* Email (read-only) */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Email</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="mail-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                            <TextInput
                                style={[styles.input, styles.inputDisabled]}
                                value={user?.email}
                                editable={false}
                                keyboardType="email-address"
                            />
                        </View>
                    </View>

                    {/* Password Change (only in edit mode) */}
                    {isEditing && !user?.google_id && (
                        <>
                            <View style={styles.divider} />
                            <Text style={styles.passwordSectionTitle}>Change Password</Text>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>Current Password</Text>
                                <View style={styles.inputWrapper}>
                                    <Ionicons name="lock-closed-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Enter current password"
                                        placeholderTextColor={COLORS.textTertiary}
                                        value={currentPassword}
                                        onChangeText={setCurrentPassword}
                                        secureTextEntry={!showCurrentPassword}
                                    />
                                    <TouchableOpacity
                                        onPress={() => setShowCurrentPassword(!showCurrentPassword)}
                                        style={styles.eyeIcon}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                    >
                                        <Ionicons
                                            name={showCurrentPassword ? "eye-off-outline" : "eye-outline"}
                                            size={20}
                                            color={COLORS.textSecondary}
                                        />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>New Password</Text>
                                <View style={styles.inputWrapper}>
                                    <Ionicons name="lock-closed-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Enter new password"
                                        placeholderTextColor={COLORS.textTertiary}
                                        value={newPassword}
                                        onChangeText={setNewPassword}
                                        secureTextEntry={!showNewPassword}
                                    />
                                    <TouchableOpacity
                                        onPress={() => setShowNewPassword(!showNewPassword)}
                                        style={styles.eyeIcon}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                    >
                                        <Ionicons
                                            name={showNewPassword ? "eye-off-outline" : "eye-outline"}
                                            size={20}
                                            color={COLORS.textSecondary}
                                        />
                                    </TouchableOpacity>
                                </View>
                            </View>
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
                                style={[styles.saveButton, isSaving && styles.primaryButtonDisabled]}
                                onPress={handleSave}
                                disabled={isSaving}
                            >
                                {isSaving ? (
                                    <ActivityIndicator color={COLORS.textInverse} size="small" />
                                ) : (
                                    <Text style={styles.saveButtonText}>Save Changes</Text>
                                )}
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
    googleBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FCE8E6',
        paddingHorizontal: SPACING.sm,
        paddingVertical: 4,
        borderRadius: BORDER_RADIUS.md,
        marginTop: SPACING.sm,
        gap: 4,
    },
    googleBadgeText: {
        fontSize: TYPOGRAPHY.sizes.xs,
        color: '#DB4437',
        fontWeight: '600',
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
    inputGroup: {
        marginBottom: SPACING.md,
    },
    label: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.surfaceAlt,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        height: 56,
        ...SHADOWS.sm,
    },
    inputIcon: {
        marginRight: SPACING.sm,
    },
    input: {
        flex: 1,
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textPrimary,
        height: '100%',
    },
    inputDisabled: {
        color: COLORS.textSecondary,
    },
    eyeIcon: {
        marginLeft: SPACING.sm,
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
