// Processing Screen - Shows upload progress and handles API call
import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    Image,
    StyleSheet,
    Animated,
    useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { LinearGradient } from 'expo-linear-gradient';
import { performScan, resetScan } from '../store/scanSlice';
import { ProgressIndicator } from '../components';
import { ScreenHeader, AppButton } from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ProcessingScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const { width } = useWindowDimensions();
    const { currentImage, status, uploadProgress, error, result } = useSelector(
        (state) => state.scan
    );

    const PREVIEW_WIDTH = Math.min(width * 0.6, 280);
    const PREVIEW_HEIGHT = PREVIEW_WIDTH / 0.71;

    const scanLineAnim = useRef(new Animated.Value(0)).current;
    const hasSignalledError = useRef(false);

    // Start scan when screen mounts
    useEffect(() => {
        if (currentImage && status === 'idle') {
            dispatch(performScan({ imageUri: currentImage }));
        }
    }, [currentImage, status, dispatch]);

    // Navigate to results when scan is complete
    useEffect(() => {
        if (status === 'success' && result) {
            haptics.success();
            navigation.replace('Results', { scanResult: result });
        }
    }, [status, result, navigation]);

    // Tactile feedback the first time an error appears
    useEffect(() => {
        if (status === 'error' && !hasSignalledError.current) {
            hasSignalledError.current = true;
            haptics.error();
        }
        if (status !== 'error') {
            hasSignalledError.current = false;
        }
    }, [status]);

    // Laser scanning animation loop
    useEffect(() => {
        if (status !== 'error') {
            const loop = Animated.loop(
                Animated.sequence([
                    Animated.timing(scanLineAnim, {
                        toValue: 1,
                        duration: 1800,
                        useNativeDriver: true,
                    }),
                    Animated.timing(scanLineAnim, {
                        toValue: 0,
                        duration: 1800,
                        useNativeDriver: true,
                    }),
                ])
            );
            loop.start();
            return () => loop.stop();
        } else {
            scanLineAnim.setValue(0);
        }
    }, [status]);

    const handleCancel = () => {
        dispatch(resetScan());
        navigation.goBack();
    };

    const handleRetry = () => {
        if (currentImage) {
            dispatch(performScan({ imageUri: currentImage }));
        }
    };

    // Get status message
    const getStatusMessage = () => {
        switch (status) {
            case 'preprocessing':
                return 'Preparing image...';
            case 'uploading':
                return 'Uploading...';
            case 'error':
                return 'Something went wrong';
            default:
                return 'Processing...';
        }
    };

    const translateY = scanLineAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, PREVIEW_HEIGHT],
    });

    return (
        <SafeAreaView style={styles.container}>
            <ScreenHeader
                title="Scanning"
                right={{
                    icon: 'close',
                    onPress: handleCancel,
                    accessibilityLabel: 'Cancel scan',
                }}
            />

            {/* Content */}
            <View style={styles.content}>
                {/* Preview image */}
                {currentImage && (
                    <View
                        style={[
                            styles.previewContainer,
                            { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT },
                        ]}
                    >
                        <Image
                            source={{ uri: currentImage }}
                            style={styles.previewImage}
                            resizeMode="cover"
                        />
                        {status !== 'error' && (
                            <Animated.View
                                style={[
                                    styles.scanLine,
                                    {
                                        transform: [{ translateY }],
                                    },
                                ]}
                            >
                                <LinearGradient
                                    colors={[
                                        'rgba(255, 59, 92, 0.1)',
                                        COLORS.primary,
                                        'rgba(255, 59, 92, 0.1)',
                                    ]}
                                    style={StyleSheet.absoluteFill}
                                />
                            </Animated.View>
                        )}
                    </View>
                )}

                {/* Progress indicator */}
                <View style={styles.progressContainer}>
                    {status === 'error' ? (
                        <View style={styles.errorContainer}>
                            <Text style={styles.errorTitle}>Something went wrong</Text>
                            <Text style={styles.errorText}>
                                {error || 'An error occurred while scanning your card.'}
                            </Text>
                            <AppButton
                                title="Try Again"
                                icon="refresh"
                                onPress={handleRetry}
                                style={styles.retryButton}
                            />
                        </View>
                    ) : (
                        <ProgressIndicator
                            progress={status === 'uploading' ? uploadProgress : 0}
                            status={getStatusMessage()}
                        />
                    )}
                </View>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
                <Text style={styles.footerText}>
                    {status === 'error'
                        ? 'Check your connection and try again'
                        : 'Please wait while we analyze your card...'}
                </Text>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    content: {
        flex: 1,
        paddingHorizontal: SPACING.lg,
        justifyContent: 'center',
    },
    previewContainer: {
        alignSelf: 'center',
        borderRadius: BORDER_RADIUS.lg,
        overflow: 'hidden',
        backgroundColor: COLORS.surfaceAlt,
        marginBottom: SPACING.xxl,
        position: 'relative',
        ...SHADOWS.lg,
    },
    previewImage: {
        width: '100%',
        height: '100%',
    },
    scanLine: {
        position: 'absolute',
        left: 0,
        right: 0,
        height: 12,
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 10,
        elevation: 6,
    },
    progressContainer: {
        alignItems: 'center',
        paddingVertical: SPACING.xl,
    },
    errorContainer: {
        alignItems: 'center',
    },
    errorTitle: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '700',
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    errorText: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textSecondary,
        textAlign: 'center',
        marginBottom: SPACING.lg,
        paddingHorizontal: SPACING.xl,
    },
    retryButton: {
        minWidth: 200,
    },
    footer: {
        paddingHorizontal: SPACING.xl,
        paddingBottom: SPACING.xl,
        alignItems: 'center',
    },
    footerText: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textTertiary,
        textAlign: 'center',
    },
});

export default ProcessingScreen;
