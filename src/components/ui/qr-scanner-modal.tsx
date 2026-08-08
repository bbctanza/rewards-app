import React, { useRef, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  TextInput,
  ActivityIndicator,
  Platform,
  PanResponder,
  Animated,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/use-theme';

// Safely import expo-camera so web and environments without native camera modules don't crash
let CameraView: any = null;
let useCameraPermissionsHook: any = () => [null, async () => {}];

try {
  const expoCamera = require('expo-camera');
  if (expoCamera.CameraView) CameraView = expoCamera.CameraView;
  if (expoCamera.useCameraPermissions) useCameraPermissionsHook = expoCamera.useCameraPermissions;
} catch {
  // Gracefully fallback on platforms where expo-camera native module is unavailable
}

interface QRScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScan: (code: string) => void;
  title?: string;
  subtitle?: string;
}

const SCREEN_HEIGHT = Dimensions.get('window').height;
const DISMISS_THRESHOLD = 100;

export function QRScannerModal({
  visible,
  onClose,
  onScan,
  title = 'Scan QR Code',
  subtitle = 'Align QR code or barcode within frame',
}: QRScannerModalProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissionsHook();
  const [manualCode, setManualCode] = useState('');
  const [manualSubmitting, setManualSubmitting] = useState(false);

  const translateY = useRef(new Animated.Value(0)).current;
  const laserY = useRef(new Animated.Value(0)).current;
  const [cameraHeight, setCameraHeight] = React.useState(0);

  React.useEffect(() => {
    if (!visible) return;
    const animateLaser = () => {
      Animated.sequence([
        Animated.timing(laserY, { toValue: 1, duration: 1800, useNativeDriver: true }),
        Animated.timing(laserY, { toValue: 0, duration: 1800, useNativeDriver: true }),
      ]).start(({ finished }) => { if (finished) animateLaser(); });
    };
    animateLaser();
    return () => laserY.stopAnimation();
  }, [visible]);

  const resetPosition = () => {
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => gestureState.dy > 5,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > DISMISS_THRESHOLD || gestureState.vy > 0.5) {
          Animated.timing(translateY, {
            toValue: SCREEN_HEIGHT,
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
    })
  ).current;

  const scanLockRef = useRef(false);

  React.useEffect(() => {
    if (visible) {
      scanLockRef.current = false;
    }
  }, [visible]);

  const handleManualSubmit = () => {
    if (!manualCode.trim()) return;
    setManualSubmitting(true);
    onScan(manualCode.trim());
    setManualCode('');
    setManualSubmitting(false);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />
        <Animated.View
          style={[
            styles.drawerContent,
            { backgroundColor: colors.background, transform: [{ translateY }] },
          ]}
        >
          <SafeAreaView style={{ flex: 1 }}>
            {/* Swipeable Header Section */}
            <View style={styles.headerContainer} {...panResponder.panHandlers}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
              <View style={styles.headerRow}>
            <View style={styles.titleBox}>
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: `${colors.primary}15` },
                ]}
              >
                <Ionicons name="qr-code-outline" size={22} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                  {title}
                </Text>
                <Text style={[styles.headerSub, { color: colors.textMuted }]}>
                  {subtitle}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: colors.inputBackground, borderColor: colors.border },
              ]}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Viewfinder Frame */}
        <View style={styles.cameraOuterContainer}>
          {permission?.granted && CameraView ? (
            <View style={[styles.cameraFrame, { borderColor: colors.border }]}>
              <CameraView
                style={StyleSheet.absoluteFill}
                barcodeScannerSettings={{
                  barcodeTypes: ['qr', 'code128', 'code39', 'ean13', 'ean8', 'pdf417'],
                }}
                onBarcodeScanned={(result: any) => {
                  if (result?.data && !scanLockRef.current) {
                    scanLockRef.current = true;
                    onScan(result.data);
                  }
                }}
              />

              {/* Animated full-width laser scan line */}
              <View
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
                onLayout={(e) => setCameraHeight(e.nativeEvent.layout.height)}
              >
                <Animated.View
                  style={[{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    height: 2.5,
                    borderRadius: 2,
                    backgroundColor: colors.primary,
                    shadowColor: colors.primary,
                    shadowOffset: { width: 0, height: 0 },
                    shadowOpacity: 0.9,
                    shadowRadius: 8,
                    elevation: 6,
                    top: cameraHeight * 0.15,
                    transform: [{
                      translateY: laserY.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, cameraHeight * 0.7],
                      }),
                    }],
                  }]}
                />
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.permBox,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.permIconCircle,
                  { backgroundColor: `${colors.primary}15` },
                ]}
              >
                <Ionicons name="camera" size={36} color={colors.primary} />
              </View>
              <Text style={[styles.permTitle, { color: colors.text }]}>
                Camera Access Needed
              </Text>
              <Text style={[styles.permDesc, { color: colors.textMuted }]}>
                Enable camera permissions to quickly scan member QR codes and reward vouchers.
              </Text>
              <TouchableOpacity
                style={[styles.permBtn, { backgroundColor: colors.primary }]}
                onPress={requestPermission}
                activeOpacity={0.85}
              >
                <Text style={styles.permBtnText}>Grant Permission</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Manual Code Input Bar */}
        <View style={[styles.manualContainer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Text style={[styles.manualLabel, { color: colors.textMuted }]}>
            Or Enter Code Manually
          </Text>
          <View style={styles.manualInputRow}>
            <View
              style={[
                styles.inputWrapper,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons name="keypad-outline" size={18} color={colors.textMuted} />
              <TextInput
                style={[styles.manualInput, { color: colors.text }]}
                placeholder="e.g. QST-8F2A or RWD-991A"
                placeholderTextColor={colors.textMuted}
                value={manualCode}
                onChangeText={setManualCode}
                autoCapitalize="characters"
                onSubmitEditing={handleManualSubmit}
              />
            </View>
            <TouchableOpacity
              style={[
                styles.submitBtn,
                { backgroundColor: colors.primary },
                !manualCode.trim() && { opacity: 0.5 },
              ]}
              onPress={handleManualSubmit}
              disabled={!manualCode.trim() || manualSubmitting}
              activeOpacity={0.8}
            >
              {manualSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Verify</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  drawerContent: {
    height: '90%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  container: {
    flex: 1,
  },
  headerContainer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  headerSub: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginTop: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraOuterContainer: {
    flex: 1,
    paddingHorizontal: 20,
    marginVertical: 4,
  },
  cameraFrame: {
    flex: 1,
    borderRadius: 19,
    overflow: 'hidden',
    borderWidth: 1,
  },
  maskBlock: {
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  viewfinderBox: {
    width: 220,
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 7,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 7,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 7,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 7,
  },
  scanLaser: {
    width: '85%',
    height: 2.5,
    borderRadius: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 4,
  },
  permBox: {
    flex: 1,
    borderRadius: 19,
    borderWidth: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  permIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  permTitle: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  permDesc: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    fontFamily: 'Inter_500Medium',
    lineHeight: 18,
  },
  permBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 15,
  },
  permBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  manualContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  manualLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    fontFamily: 'Inter_700Bold',
  },
  manualInputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputWrapper: {
    flex: 1,
    height: 48,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  manualInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  submitBtn: {
    paddingHorizontal: 20,
    height: 48,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
});
