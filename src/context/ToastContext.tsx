import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import React, {
    createContext,
    useCallback,
    useContext,
    useRef,
    useState,
} from "react";
import { Animated, StyleSheet, Text, View, Modal } from "react-native";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  type?: ToastType;
  duration?: number;
}

interface ToastContextType {
  showToast: (
    title: string,
    message?: string,
    type?: ToastType,
    duration?: number,
  ) => void;
  showSuccess: (title: string, message?: string, duration?: number) => void;
  showError: (title: string, message?: string, duration?: number) => void;
  showWarning: (title: string, message?: string, duration?: number) => void;
  showInfo: (title: string, message?: string, duration?: number) => void;
  hideToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

let globalShowToast:
  | ((
      title: string,
      message?: string,
      type?: ToastType,
      duration?: number,
    ) => void)
  | null = null;

export const triggerGlobalToast = (
  title: string,
  message?: string,
  type: ToastType = "info",
  duration = 3000,
) => {
  if (globalShowToast) {
    globalShowToast(title, message, type, duration);
  }
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const colors = useTheme();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const hideToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      title: string,
      message?: string,
      type: ToastType = "info",
      duration = 3000,
    ) => {
      const id = Math.random().toString(36).substring(2, 9);
      const newToast: ToastMessage = { id, title, message, type, duration };

      setToasts((prev) => {
        const updated = [...prev, newToast];
        // Keep only the last 3 toasts
        if (updated.length > 3) {
          updated.shift();
        }
        return updated;
      });
    },
    [hideToast],
  );

  const showSuccess = useCallback(
    (title: string, message?: string, duration = 3000) => {
      showToast(title, message, "success", duration);
    },
    [showToast],
  );

  const showError = useCallback(
    (title: string, message?: string, duration = 3000) => {
      showToast(title, message, "error", duration);
    },
    [showToast],
  );

  const showWarning = useCallback(
    (title: string, message?: string, duration = 3000) => {
      showToast(title, message, "warning", duration);
    },
    [showToast],
  );

  const showInfo = useCallback(
    (title: string, message?: string, duration = 3000) => {
      showToast(title, message, "info", duration);
    },
    [showToast],
  );

  globalShowToast = showToast;

  return (
    <ToastContext.Provider
      value={{
        showToast,
        showSuccess,
        showError,
        showWarning,
        showInfo,
        hideToast,
      }}
    >
      {children}
      {/* Toast Render Overlay - Wrapped in Modal to ensure it renders on top of Drawers/Modals */}
      {toasts.length > 0 && (
        <Modal transparent visible={true} animationType="none" pointerEvents="box-none">
          <View style={styles.toastContainer} pointerEvents="box-none">
            {toasts.map((toast) => (
              <ToastItem
                key={toast.id}
                toast={toast}
                onDismiss={() => hideToast(toast.id)}
                colors={colors}
              />
            ))}
          </View>
        </Modal>
      )}
    </ToastContext.Provider>
  );
};

const ToastItem: React.FC<{
  toast: ToastMessage;
  onDismiss: () => void;
  colors: any;
}> = ({ toast, onDismiss, colors }) => {
  const translateY = useRef(new Animated.Value(-60)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const touchStartX = useRef<number | null>(null);
  const timerRef = useRef<any>(null);
  const isDismissing = useRef(false);

  const slideOutAndDismiss = () => {
    if (isDismissing.current) return;
    isDismissing.current = true;
    
    // Slide out to the right to hint that it's swipeable
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 400,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  const handleTouchStart = (e: any) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    touchStartX.current = e.nativeEvent.pageX;
  };

  const handleTouchMove = (e: any) => {
    if (touchStartX.current === null || isDismissing.current) return;

    const deltaX = e.nativeEvent.pageX - touchStartX.current;
    translateX.setValue(deltaX);
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || isDismissing.current) return;

    const currentX = (translateX as any)._value || 0;
    const threshold = 100;

    if (Math.abs(currentX) > threshold) {
      // Swipe far enough to dismiss
      isDismissing.current = true;
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: currentX > 0 ? 500 : -500,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => {
        onDismiss();
      });
    } else {
      // Snap back and restart timer if duration > 0
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 10,
      }).start();

      if (toast.duration && toast.duration > 0) {
        timerRef.current = setTimeout(() => {
          slideOutAndDismiss();
        }, toast.duration);
      }
    }

    touchStartX.current = null;
  };

  React.useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-dismiss timeout
    if (toast.duration && toast.duration > 0) {
      timerRef.current = setTimeout(() => {
        slideOutAndDismiss();
      }, toast.duration);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const getIconName = (): keyof typeof Ionicons.glyphMap => {
    switch (toast.type) {
      case "success":
        return "checkmark-circle";
      case "error":
        return "alert-circle";
      case "warning":
        return "warning";
      default:
        return "information-circle";
    }
  };

  const getBadgeColor = () => {
    switch (toast.type) {
      case "success":
        return "#10B981";
      case "error":
        return "#EF4444";
      case "warning":
        return "#F59E0B";
      default:
        return "#3B82F6";
    }
  };

  const badgeColor = getBadgeColor();

  return (
    <Animated.View
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={[
        styles.toastCard,
        {
          backgroundColor: colors.cardBackground,
          borderColor: colors.border,
          transform: [{ translateY }, { translateX }],
          opacity,
        },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: `${badgeColor}1A` }]}>
        <Ionicons name={getIconName()} size={22} color={badgeColor} />
      </View>

      <View style={styles.textCol}>
        <Text style={[styles.title, { color: colors.text }]}>
          {toast.title}
        </Text>
        {toast.message ? (
          <Text style={[styles.message, { color: colors.textMuted }]}>
            {toast.message}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};

const styles = StyleSheet.create({
  toastContainer: {
    position: "absolute",
    top: 50,
    left: 16,
    right: 16,
    zIndex: 99999,
    alignItems: "center",
    gap: 8,
  },
  toastCard: {
    width: "100%",
    maxWidth: 500,
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 6,
    borderWidth: 1,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  message: {
    fontSize: 12,
    marginTop: 2,
    fontFamily: "Inter_400Regular",
  },
});
