import React, { useMemo, useRef, useState, useEffect } from 'react';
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
  disabledBackgroundColor?: string;
  disabledTextColor?: string;
  knobBackgroundColor?: string;
}

const KNOB_WIDTH = 64;
const KNOB_HEIGHT = 48;
const KNOB_PADDING = 4;

export function SlideToConfirm({
  onConfirm,
  disabled = false,
  loading = false,
  text = 'Slide to redeem',
  disabledText = 'Insufficient points',
  confirmedText = 'Redeeming...',
  primaryColor = '#006844',
  borderColor = '#E0E7E1',
  textColor = '#FFFFFF',
  disabledBackgroundColor = '#F3F5F3',
  disabledTextColor = '#63736A',
  knobBackgroundColor = '#FFFFFF',
}: SlideToConfirmProps) {
  const [pan] = useState(() => new Animated.Value(0));
  const [shimmerWave] = useState(() => new Animated.Value(0.55));
  const [loadingFadeAnim] = useState(() => new Animated.Value(0));
  const [trackWidth, setTrackWidth] = useState(340);
  const [confirming, setConfirming] = useState(false);
  const [internalLoading, setInternalLoading] = useState(false);

  const isLoadingState = loading || internalLoading;

  // Reset slider when external loading completes (e.g., if an error occurred)
  const [prevLoading, setPrevLoading] = useState(loading);
  if (prevLoading !== loading) {
    setPrevLoading(loading);
    if (prevLoading && !loading) {
      setConfirming(false);
      setInternalLoading(false);
    }
  }

  const prevLoadingRef = useRef(loading);
  useEffect(() => {
    if (prevLoadingRef.current && !loading) {
      Animated.spring(pan, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 10,
        speed: 12,
      }).start();
    }
    prevLoadingRef.current = loading;
  }, [loading, pan]);

  // Fallback reset if onConfirm completes synchronously without toggling external `loading`
  useEffect(() => {
    if (!internalLoading || loading) return;
    const timer = setTimeout(() => {
      setConfirming(false);
      setInternalLoading(false);
      Animated.spring(pan, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 10,
        speed: 12,
      }).start();
    }, 900);
    return () => clearTimeout(timer);
  }, [internalLoading, loading, pan]);

  // Native-driver shimmer loop
  useEffect(() => {
    if (!disabled && !isLoadingState) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerWave, {
            toValue: 1,
            duration: 1200,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(shimmerWave, {
            toValue: 0.55,
            duration: 1200,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [disabled, isLoadingState, shimmerWave]);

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

  const maxSlideEst = Math.max(1, trackWidth - KNOB_WIDTH - KNOB_PADDING * 2);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled && !isLoadingState && !confirming,
        onStartShouldSetPanResponderCapture: () => !disabled && !isLoadingState && !confirming,
        onMoveShouldSetPanResponder: () => !disabled && !isLoadingState && !confirming,
        onMoveShouldSetPanResponderCapture: () => !disabled && !isLoadingState && !confirming,
        onPanResponderMove: (_, gestureState) => {
          if (disabled || isLoadingState || confirming) return;
          const maxSlide = Math.max(0, trackWidth - KNOB_WIDTH - KNOB_PADDING * 2);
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
          if (disabled || isLoadingState || confirming) return;
          const maxSlide = Math.max(0, trackWidth - KNOB_WIDTH - KNOB_PADDING * 2);
          const threshold = maxSlide * 0.7;

          if (gestureState.dx >= threshold && maxSlide > 0) {
            setConfirming(true);

            Animated.timing(pan, {
              toValue: maxSlide,
              duration: 150,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }).start(() => {
              setInternalLoading(true);
              onConfirm();
            });
          } else {
            Animated.spring(pan, {
              toValue: 0,
              useNativeDriver: true,
              bounciness: 12,
              speed: 12,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          if (confirming) return;
          Animated.spring(pan, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 12,
            speed: 12,
          }).start();
        },
      }),
    [confirming, disabled, isLoadingState, onConfirm, pan, trackWidth]
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== trackWidth) {
      setTrackWidth(w);
    }
  };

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

  const targetTextOpacity = pan.interpolate({
    inputRange: [0, maxSlideEst * 0.3, maxSlideEst * 0.65, maxSlideEst],
    outputRange: [0, 0.1, 0.8, 1],
    extrapolate: 'clamp',
  });
  const targetTextTranslateX = pan.interpolate({
    inputRange: [0, maxSlideEst],
    outputRange: [-45, 0],
    extrapolate: 'clamp',
  });

  const containerBg = disabled ? disabledBackgroundColor : primaryColor;

  return (
    <View
      onLayout={handleLayout}
      accessibilityRole="adjustable"
      accessibilityLabel={disabled ? disabledText : text}
      accessibilityState={{ disabled: disabled || isLoadingState, busy: isLoadingState }}
      style={[
        styles.container,
        {
          backgroundColor: containerBg,
          borderColor: disabled ? borderColor : primaryColor,
        },
      ]}
    >
      {/* Track Content */}
      <View style={styles.textContainer} pointerEvents="none">
        {isLoadingState ? (
          <Animated.View style={[styles.loadingRow, { opacity: loadingFadeAnim }]}>
            <ActivityIndicator size="small" color={textColor} />
            <Text style={[styles.trackText, { color: textColor }]}>{confirmedText}</Text>
          </Animated.View>
        ) : disabled ? (
          <Text style={[styles.trackText, { color: disabledTextColor }]}>{disabledText}</Text>
        ) : (
          <Animated.View style={[styles.textLayerContainer, { opacity: shimmerWave }]}>
            <Animated.View
              style={[
                styles.centerLayer,
                styles.sourcePadding,
                {
                  opacity: sourceTextOpacity,
                  transform: [{ translateX: sourceTextTranslateX }],
                },
              ]}
            >
              <Text numberOfLines={1} style={[styles.trackText, { color: textColor }]}>{text}</Text>
            </Animated.View>

            <Animated.View
              style={[
                styles.centerLayer,
                styles.overlayRow,
                {
                  opacity: targetTextOpacity,
                  transform: [{ translateX: targetTextTranslateX }],
                },
              ]}
            >
              <Text numberOfLines={1} style={[styles.trackText, { color: textColor }]}>{confirmedText}</Text>
            </Animated.View>
          </Animated.View>
        )}
      </View>

      {/* Sliding Knob */}
      {!disabled && !isLoadingState && (
        <Animated.View
          style={[
            styles.knob,
            {
              backgroundColor: knobBackgroundColor,
              transform: [{ translateX: pan }],
            },
          ]}
          {...panResponder.panHandlers}
        >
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
    height: 56,
    width: '100%',
    borderRadius: 28,
    borderWidth: 1,
    justifyContent: 'center',
    padding: KNOB_PADDING,
    position: 'relative',
    overflow: 'hidden',
  },
  textContainer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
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
  sourcePadding: {
    paddingLeft: 44,
    paddingRight: 16,
  },
  overlayRow: {
    position: 'absolute',
  },
  trackText: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans_700Bold',
    includeFontPadding: false,
  },
  knob: {
    width: KNOB_WIDTH,
    height: KNOB_HEIGHT,
    borderRadius: 24,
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
