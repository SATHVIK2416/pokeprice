// Processing Screen - Shows upload progress and handles API call
import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    Image,
    StyleSheet,
    TouchableOpacity,
    Dimensions,
    Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { performScan, resetScan } from '../store/scanSlice';
import { ProgressIndicator } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PREVIEW_WIDTH = SCREEN_WIDTH * 0.6;
const PREVIEW_HEIGHT = PREVIEW_WIDTH / 0.71;

const ProcessingScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { currentImage, status, uploadProgress, error, result } = useSelector(
        (state) => state.scan
    );

    const scanLineAnim = useRef(new Animated.Value(0)).current;

    // Start scan when screen mounts
    useEffect(() => {
        if (currentImage && status === 'idle') {
            dispatch(performScan({ imageUri: currentImage }));
        }
    }, [currentImage, status, dispatch]);

    // Navigate to results when scan is complete
    useEffect(() => {
        if (status === 'success' && result) {
            navigation.replace('Results', { scanResult: result });
        }
    }, [status, result, navigation]);

    // Laser scanning animation loop
    useEffect(() => {
        if (status !== 'error') {
            Animated.loop(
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
                    })
                ])
            ).start();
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
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
                    <Ionicons name="close" size={24} color={COLORS.textSecondary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Scanning</Text>
                <View style={styles.headerPlaceholder} />
            </View>

            {/* Content */}
            <View style={styles.content}>
                {/* Preview image */}
                {currentImage && (
                    <View style={styles.previewContainer}>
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
                                    colors={['rgba(255, 59, 92, 0.1)', COLORS.primary, 'rgba(255, 59, 92, 0.1)']}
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
                            <Ionicons name="alert-circle" size={64} color={COLORS.error} />
                            <Text style={styles.errorText}>{error || 'An error occurred'}</Text>
                            <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
                                <Ionicons name="refresh" size={20} color={COLORS.textInverse} />
                                <Text style={styles.retryButtonText}>Try Again</Text>
                            </TouchableOpacity>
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
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
    },
    cancelButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
    headerPlaceholder: {
        width: 40,
    },
    content: {
        flex: 1,
        paddingHorizontal: SPACING.lg,
        justifyContent: 'center',
    },
    previewContainer: {
        alignSelf: 'center',
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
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
    errorText: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.error,
        textAlign: 'center',
        marginTop: SPACING.md,
        marginBottom: SPACING.lg,
        paddingHorizontal: SPACING.xl,
    },
    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.primary,
        paddingHorizontal: SPACING.xl,
        paddingVertical: SPACING.md,
        borderRadius: BORDER_RADIUS.round,
        gap: SPACING.sm,
    },
    retryButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textInverse,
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
