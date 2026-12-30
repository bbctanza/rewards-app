import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  PanResponder,
  Animated,
  ActivityIndicator,
  LayoutChangeEvent,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface SlideToConfirmProps {
  onConfirm: () => void;
  disabled?: boolean;
  loading?: boolean;
  text?: string;
  disabledText?: string;
  confirmedText?: string;
  primaryColor?: string;
  borderColor?: string;
  textColor?: string;
  disabledTextColor?: string;
}

const KNOB_WIDTH = 64;
const KNOB_HEIGHT = 44;
const KNOB_PADDING = 4;

export function SlideToConfirm({
  onConfirm,
  disabled = false,
  loading = false,
  text = 'Slide to Redeem',
  disabledText = 'Insufficient Points',
  confirmedText = 'Redeeming...',
  primaryColor = '#10B981',
  borderColor = '#E2E8F0',
  textColor = '#FFFFFF',
  disabledTextColor = '#94A3B8',
}: SlideToConfirmProps) {
  // Driven 100% on Native UI Thread for 60/120 FPS zero-lag dragging
  const pan = useRef(new Animated.Value(0)).current;
  const shimmerWave = useRef(new Animated.Value(0.45)).current;
  const loadingFadeAnim = useRef(new Animated.Value(0)).current;
  const isConfirmed = useRef(false);
  const trackWidthRef = useRef(340);
  const [internalLoading, setInternalLoading] = useState(false);

  // Native-driver shimmer loop
  useEffect(() => {
    if (!disabled && !loading && !internalLoading) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerWave, {
            toValue: 1,
            duration: 1200,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(shimmerWave, {
            toValue: 0.45,
            duration: 1200,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [disabled, loading, internalLoading, shimmerWave]);

  const isLoadingState = loading || internalLoading;

  useEffect(() => {
    if (isLoadingState) {
      Animated.timing(loadingFadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      loadingFadeAnim.setValue(0);
    }
  }, [isLoadingState, loadingFadeAnim]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderMove: (_, gestureState) => {
        if (disabled || isLoadingState || isConfirmed.current) return;
        const maxSlide = Math.max(0, trackWidthRef.current - KNOB_WIDTH - KNOB_PADDING * 2);
        const rawDx = gestureState.dx;

        let newX = rawDx;
        if (rawDx < 0) {
          newX = -Math.pow(Math.abs(rawDx), 0.75) * 0.4;
        } else if (rawDx > maxSlide) {
          const overflow = rawDx - maxSlide;
          newX = maxSlide + Math.pow(overflow, 0.75) * 0.4;
        }

        pan.setValue(newX);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (disabled || isLoadingState || isConfirmed.current) return;
        const maxSlide = Math.max(0, trackWidthRef.current - KNOB_WIDTH - KNOB_PADDING * 2);
        const threshold = maxSlide * 0.70;

        if (gestureState.dx >= threshold && maxSlide > 0) {
          isConfirmed.current = true;

          // Phase 1: Smoothly complete knob slide on Native Driver
          Animated.timing(pan, {
            toValue: maxSlide,
            duration: 150,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }).start(() => {
            // Phase 2: Show loading state & trigger action
            setInternalLoading(true);
            onConfirm();

            setTimeout(() => {
              isConfirmed.current = false;
              setInternalLoading(false);
              Animated.spring(pan, {
                toValue: 0,
                useNativeDriver: true,
                bounciness: 10,
                speed: 12,
              }).start();
            }, 1600);
          });
        } else {
          // Elastic recoil snap back on Native Driver
          Animated.spring(pan, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 12,
            speed: 12,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(pan, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 12,
          speed: 12,
        }).start();
      },
    })
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      trackWidthRef.current = w;
    }
  };

  const maxSlideEst = Math.max(1, trackWidthRef.current - KNOB_WIDTH - KNOB_PADDING * 2);

  // Layer 1: "Slide to Redeem" remains 100% visible ahead of knob, then pushed right & faded out as knob passes 50%
  const sourceTextOpacity = pan.interpolate({
    inputRange: [0, maxSlideEst * 0.45, maxSlideEst * 0.75],
    outputRange: [1, 0.8, 0],
    extrapolate: 'clamp',
  });
  const sourceTextTranslateX = pan.interpolate({
    inputRange: [0, maxSlideEst],
    outputRange: [0, 35],
    extrapolate: 'clamp',
  });

  // Layer 2: "Redeeming..." unrolls directly out from BEHIND the knob as it slides right
  const targetTextOpacity = pan.interpolate({
    inputRange: [0, maxSlideEst * 0.30, maxSlideEst * 0.65, maxSlideEst],
    outputRange: [0, 0.1, 0.8, 1],
    extrapolate: 'clamp',
  });
  const targetTextTranslateX = pan.interpolate({
    inputRange: [0, maxSlideEst],
    outputRange: [-45, 0],
    extrapolate: 'clamp',
  });

  const containerBg = disabled ? '#F1F5F9' : primaryColor;

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.container,
        {
          backgroundColor: containerBg,
          borderColor: disabled ? borderColor : primaryColor,
        },
      ]}>
      {/* Track Content */}
      <View style={styles.textContainer} pointerEvents="none">
        {isLoadingState ? (
          <Animated.View style={[styles.loadingRow, { opacity: loadingFadeAnim }]}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={[styles.trackText, { color: '#FFFFFF' }]}>{confirmedText}</Text>
          </Animated.View>
        ) : disabled ? (
          <Text style={[styles.trackText, { color: disabledTextColor }]}>{disabledText}</Text>
        ) : (
          <Animated.View style={[styles.textLayerContainer, { opacity: shimmerWave }]}>
            {/* Layer 1: "Slide to Redeem" (Stays visible ahead of knob, pushed right as knob approaches) */}
            <Animated.View
              style={[
                styles.centerLayer,
                {
                  opacity: sourceTextOpacity,
                  transform: [{ translateX: sourceTextTranslateX }],
                },
              ]}>
              <Text style={[styles.trackText, { color: textColor }]}>{text}</Text>
            </Animated.View>

            {/* Layer 2: "Redeeming..." (Unrolls directly out from BEHIND the trailing edge of the knob) */}
            <Animated.View
              style={[
                styles.centerLayer,
                styles.overlayRow,
                {
                  opacity: targetTextOpacity,
                  transform: [{ translateX: targetTextTranslateX }],
                },
              ]}>
              <Text style={[styles.trackText, { color: textColor }]}>{confirmedText}</Text>
            </Animated.View>
          </Animated.View>
        )}
      </View>

      {/* Sliding White Knob (Native UI Thread Driven) */}
      {!disabled && !isLoadingState && (
        <Animated.View
          style={[
            styles.knob,
            {
              transform: [{ translateX: pan }],
            },
          ]}
          {...panResponder.panHandlers}>
          <View style={styles.iconRow} pointerEvents="none">
            <Ionicons name="chevron-forward" size={18} color={primaryColor} style={{ marginRight: -10 }} />
            <Ionicons name="chevron-forward" size={18} color={primaryColor} />
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 54,
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    padding: KNOB_PADDING,
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 14,
  },
  textContainer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  textLayerContainer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  centerLayer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayRow: {
    position: 'absolute',
  },
  trackText: {
    fontSize: 15,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.3,
  },
  knob: {
    width: KNOB_WIDTH,
    height: KNOB_HEIGHT,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
