import React from 'react';
import { View, ScrollView, KeyboardAvoidingView, StyleSheet, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SPACING } from '../../utils/constants';
import { useTheme } from '../../utils/theme';

// Shared screen wrapper: theme-aware, safe-area aware, optional scroll + keyboard avoidance
const Screen = ({
    children,
    scroll = false,
    padded = false,
    keyboardAvoid = false,
    edges = ['top'],
    style,
    contentContainerStyle,
    refreshControl,
    ...props
}) => {
    const { colors } = useTheme();

    const body = scroll ? (
        <ScrollView
            style={styles.flex}
            contentContainerStyle={[
                padded && styles.padded,
                styles.scrollContent,
                contentContainerStyle,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
            {...props}
        >
            {children}
        </ScrollView>
    ) : (
        <View style={[styles.flex, padded && styles.padded, style]} {...props}>
            {children}
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={edges}>
            {keyboardAvoid ? (
                <KeyboardAvoidingView
                    style={styles.flex}
                    behavior={Platform.OS === 'web' ? undefined : 'padding'}
                >
                    {body}
                </KeyboardAvoidingView>
            ) : (
                body
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    flex: {
        flex: 1,
    },
    padded: {
        padding: SPACING.lg,
    },
    scrollContent: {
        flexGrow: 1,
    },
});

export default Screen;
