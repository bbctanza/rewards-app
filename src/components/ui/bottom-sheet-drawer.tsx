import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  PanResponder,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { useTheme } from '@/hooks/use-theme';

interface BottomSheetDrawerProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  scrollable?: boolean;
}

const DISMISS_THRESHOLD = 120;

export function BottomSheetDrawer({ visible, onClose, children, scrollable = false }: BottomSheetDrawerProps) {
  const colors = useTheme();
  const { height } = useWindowDimensions();
  const [translateY] = useState(() => new Animated.Value(0));

  const panResponder = useMemo(() => {
    const resetPosition = () => {
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Capture vertical downward gestures
        return gestureState.dy > 5;
      },
      onPanResponderMove: (_, gestureState) => {
        // Only allow dragging downwards
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > DISMISS_THRESHOLD || gestureState.vy > 0.5) {
          // Animate slide down offscreen then trigger onClose
          Animated.timing(translateY, {
            toValue: height,
            duration: 200,
            useNativeDriver: true,
          }).start(() => {
            translateY.setValue(0);
            onClose();
          });
        } else {
          resetPosition();
        }
      },
      onPanResponderTerminate: resetPosition,
    });
  }, [height, onClose, translateY]);

  const handle = (
    <View style={styles.handleContainer} {...(scrollable ? panResponder.panHandlers : {})}>
      <View style={styles.drawerHandle} />
    </View>
  );

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Animated.View
          style={[
            styles.drawerContent,
            {
              backgroundColor: colors.cardBackground,
              transform: [{ translateY }],
            },
          ]}
          {...(scrollable ? {} : panResponder.panHandlers)}>
          {scrollable ? (
            <>
              {handle}
              <ScrollView
                style={{ flexShrink: 1, maxHeight: height * 0.76 }}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
              >
                <Pressable onPress={(event) => event.stopPropagation()}>{children}</Pressable>
              </ScrollView>
            </>
          ) : (
            <Pressable onPress={(event) => event.stopPropagation()}>{handle}{children}</Pressable>
          )}
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: 4 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  drawerContent: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
    maxWidth: 768,
    width: '100%',
    alignSelf: 'center',
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 8,
  },
  drawerHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.45)',
  },
});
