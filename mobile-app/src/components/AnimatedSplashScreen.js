import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet, Easing } from 'react-native';
import { TYPOGRAPHY, SPACING, MOTION } from '../utils/constants';
import { useTheme } from '../utils/theme';
import BrandMark from './ui/BrandMark';

const AnimatedSplashScreen = ({ isReady, onFinish }) => {
  const { colors } = useTheme();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        ...MOTION.springGentle,
      }),
    ]).start();

    Animated.timing(progressAnim, {
      toValue: 0.85,
      duration: 1200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [fadeAnim, scaleAnim, progressAnim]);

  useEffect(() => {
    if (isReady) {
      Animated.sequence([
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: 280,
          useNativeDriver: false,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 260,
          useNativeDriver: true,
        }),
      ]).start(() => {
        if (onFinish) onFinish();
      });
    }
  }, [isReady, progressAnim, opacityAnim, onFinish]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: colors.background, opacity: opacityAnim },
      ]}
    >
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <BrandMark size={68} style={styles.mark} />
        <Text style={[styles.wordmark, { color: colors.textPrimary }]}>POKÉPRICE</Text>
        <Text style={[styles.tagline, { color: colors.textTertiary }]}>
          CARD VALUATION · MARKET TICKER
        </Text>
      </Animated.View>

      {/* Straight, non-rotating hairline progress track */}
      <View style={[styles.progressBarContainer, { backgroundColor: colors.border }]}>
        <Animated.View
          style={[
            styles.progressFill,
            { backgroundColor: colors.primary, width: progressWidth },
          ]}
        />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  content: {
    alignItems: 'center',
  },
  mark: {
    marginBottom: SPACING.lg,
  },
  wordmark: {
    fontFamily: TYPOGRAPHY.fontFamily.extrabold,
    fontSize: 24,
    letterSpacing: 1.6,
  },
  tagline: {
    fontFamily: TYPOGRAPHY.fontFamily.monoSemiBold,
    fontSize: TYPOGRAPHY.sizes.micro,
    letterSpacing: 1.1,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xl,
  },
  progressBarContainer: {
    width: 148,
    height: 2,
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 1,
  },
});

export default AnimatedSplashScreen;
