// Camera Screen - Live camera preview with capture functionality
import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Alert,
    Platform,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { setCurrentImage, toggleFlash, setCameraReady } from '../store/scanSlice';
import { CardOverlay, ScanButton } from '../components';
import { COLORS, SPACING, BORDER_RADIUS } from '../utils/constants';

const CameraScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { flashMode, cameraReady } = useSelector((state) => state.scan);
    const cameraRef = useRef(null);
    const [permission, requestPermission] = useCameraPermissions();
    const [isCapturing, setIsCapturing] = useState(false);

    // Request permission on mount
    useEffect(() => {
        if (!permission?.granted) {
            requestPermission();
        }
    }, []);

    const handleCameraReady = () => {
        dispatch(setCameraReady(true));
    };

    const handleCapture = async () => {
        if (!cameraRef.current || isCapturing || !cameraReady) return;

        setIsCapturing(true);

        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.8,
                skipProcessing: Platform.OS === 'android',
            });

            dispatch(setCurrentImage(photo.uri));
            navigation.navigate('Processing');
        } catch (error) {
            console.error('Capture error:', error);
            Alert.alert('Error', 'Failed to capture photo. Please try again.');
        } finally {
            setIsCapturing(false);
        }
    };

    const handlePickImage = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [2.5, 3.5], // Card aspect ratio
                quality: 0.8,
            });

            if (!result.canceled && result.assets?.[0]) {
                dispatch(setCurrentImage(result.assets[0].uri));
                navigation.navigate('Processing');
            }
        } catch (error) {
            console.error('Image picker error:', error);
            Alert.alert('Error', 'Failed to pick image. Please try again.');
        }
    };

    const handleToggleFlash = () => {
        dispatch(toggleFlash());
    };

    const handleGoBack = () => {
        navigation.goBack();
    };

    // Flash icon based on mode
    const getFlashIcon = () => {
        switch (flashMode) {
            case 'on':
                return 'flash';
            case 'auto':
                return 'flash-outline';
            default:
                return 'flash-off';
        }
    };

    // Permission not granted
    if (!permission?.granted) {
        return (
            <View style={styles.permissionContainer}>
                <Ionicons name="camera-outline" size={64} color={COLORS.textSecondary} />
                <Text style={styles.permissionTitle}>Camera Access Required</Text>
                <Text style={styles.permissionText}>
                    We need camera access to scan your Pokémon cards
                </Text>
                <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
                    <Text style={styles.permissionButtonText}>Grant Permission</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Camera preview */}
            <CameraView
                ref={cameraRef}
                style={styles.camera}
                facing="back"
                flash={flashMode}
                onCameraReady={handleCameraReady}
            >
                {/* Card alignment overlay */}
                <CardOverlay />

                {/* Top controls */}
                <View style={styles.topControls}>
                    <TouchableOpacity style={styles.controlButton} onPress={handleGoBack}>
                        <Ionicons name="close" size={28} color={COLORS.textInverse} />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.controlButton} onPress={handleToggleFlash}>
                        <Ionicons name={getFlashIcon()} size={24} color={COLORS.textInverse} />
                    </TouchableOpacity>
                </View>

                {/* Bottom controls */}
                <View style={styles.bottomControls}>
                    {/* Gallery button */}
                    <TouchableOpacity style={styles.sideButton} onPress={handlePickImage}>
                        <Ionicons name="images" size={28} color={COLORS.textInverse} />
                    </TouchableOpacity>

                    {/* Capture button */}
                    <ScanButton
                        onPress={handleCapture}
                        disabled={isCapturing || !cameraReady}
                        size={72}
                    />

                    {/* Placeholder for symmetry */}
                    <View style={styles.sideButton} />
                </View>
            </CameraView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    camera: {
        flex: 1,
    },
    permissionContainer: {
        flex: 1,
        backgroundColor: COLORS.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: SPACING.xl,
    },
    permissionTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginTop: SPACING.lg,
        marginBottom: SPACING.sm,
    },
    permissionText: {
        fontSize: 16,
        color: COLORS.textSecondary,
        textAlign: 'center',
        marginBottom: SPACING.xl,
    },
    permissionButton: {
        backgroundColor: COLORS.primary,
        paddingHorizontal: SPACING.xl,
        paddingVertical: SPACING.md,
        borderRadius: BORDER_RADIUS.round,
    },
    permissionButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: COLORS.textInverse,
    },
    topControls: {
        position: 'absolute',
        top: 60,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: SPACING.lg,
    },
    controlButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    bottomControls: {
        position: 'absolute',
        bottom: 60,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        paddingHorizontal: SPACING.xl,
    },
    sideButton: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default CameraScreen;
