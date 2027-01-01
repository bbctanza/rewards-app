import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Modal } from 'react-native';
import LottieView from 'lottie-react-native';

interface ConfettiOverlayProps {
  visible: boolean;
  onFinish?: () => void;
  inline?: boolean;
}

export function ConfettiOverlay({ visible, onFinish, inline = false }: ConfettiOverlayProps) {
  const lottieRef = useRef<LottieView>(null);

  useEffect(() => {
    if (visible) {
      lottieRef.current?.play();
      const timer = setTimeout(() => {
        if (onFinish) onFinish();
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [visible, onFinish]);

  if (!visible) return null;

  const animation = (
    <View style={[styles.container, inline && styles.inline]} pointerEvents="none">
      {LottieView ? (
        <LottieView
          ref={lottieRef}
          source={{
            uri: 'https://assets5.lottiefiles.com/packages/lf20_u4yrau.json',
          }}
          autoPlay
          loop={false}
          style={styles.lottie}
          resizeMode="cover"
        />
      ) : null}
    </View>
  );

  if (inline) return animation;
  return <Modal transparent visible={visible} animationType="fade">{animation}</Modal>;
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
    zIndex: 9999,
  },
  lottie: {
    width: '100%',
    height: '100%',
  },
  inline: { backgroundColor: 'transparent' },
});
