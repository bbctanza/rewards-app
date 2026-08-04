import React, { createContext, useContext, useState, useCallback } from "react";
import { View, Text, StyleSheet, Modal, TouchableOpacity, TouchableWithoutFeedback } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/hooks/use-theme";
import { AlertButton } from "@/utils/alert";

export interface ConfirmDialogConfig {
  title: string;
  message?: string;
  buttons?: AlertButton[];
}

interface ConfirmContextType {
  showConfirm: (config: ConfirmDialogConfig) => void;
  hideConfirm: () => void;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

let globalShowConfirm: ((config: ConfirmDialogConfig) => void) | null = null;

export const triggerGlobalConfirm = (config: ConfirmDialogConfig) => {
  if (globalShowConfirm) {
    globalShowConfirm(config);
  }
};

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const colors = useTheme();
  const [config, setConfig] = useState<ConfirmDialogConfig | null>(null);
  const [visible, setVisible] = useState(false);

  const showConfirm = useCallback((dialogConfig: ConfirmDialogConfig) => {
    setConfig(dialogConfig);
    setVisible(true);
  }, []);

  const hideConfirm = useCallback(() => {
    setVisible(false);
    setTimeout(() => {
      setConfig(null);
    }, 200);
  }, []);

  globalShowConfirm = showConfirm;

  const handleButtonPress = (btn?: AlertButton) => {
    hideConfirm();
    if (btn && btn.onPress) {
      setTimeout(() => {
        btn.onPress?.();
      }, 100);
    }
  };

  const isDestructive = config?.buttons?.some((b) => b.style === "destructive");

  return (
    <ConfirmContext.Provider value={{ showConfirm, hideConfirm }}>
      {children}

      {/* Floating Modern Confirm Modal */}
      <Modal visible={visible} transparent animationType="fade" onRequestClose={hideConfirm}>
        <TouchableWithoutFeedback onPress={hideConfirm}>
          <View style={styles.overlay}>
            <TouchableWithoutFeedback>
              <View
                style={[
                  styles.modalCard,
                  { backgroundColor: colors.cardBackground, borderColor: colors.border },
                ]}
              >
                {/* Header Icon */}
                <View
                  style={[
                    styles.iconCircle,
                    {
                      backgroundColor: isDestructive ? "rgba(239, 68, 68, 0.12)" : "rgba(245, 158, 11, 0.12)",
                    },
                  ]}
                >
                  <Ionicons
                    name={isDestructive ? "trash-outline" : "alert-circle-outline"}
                    size={28}
                    color={isDestructive ? "#EF4444" : "#F59E0B"}
                  />
                </View>

                {/* Title & Message */}
                <Text style={[styles.title, { color: colors.text }]}>{config?.title}</Text>
                {config?.message ? (
                  <Text style={[styles.message, { color: colors.textMuted }]}>{config.message}</Text>
                ) : null}

                {/* Actions Row */}
                <View style={styles.actionsRow}>
                  {config?.buttons && config.buttons.length > 0 ? (
                    config.buttons.map((btn, index) => {
                      const isCancel = btn.style === "cancel";
                      const isDestruct = btn.style === "destructive";

                      let bg = colors.inputBackground;
                      let textCol = colors.text;

                      if (isDestruct) {
                        bg = "#EF4444";
                        textCol = "#FFFFFF";
                      } else if (!isCancel) {
                        bg = "#3B82F6";
                        textCol = "#FFFFFF";
                      }

                      return (
                        <TouchableOpacity
                          key={index}
                          style={[styles.btn, { backgroundColor: bg }]}
                          onPress={() => handleButtonPress(btn)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.btnText, { color: textCol }]}>
                            {btn.text || "OK"}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  ) : (
                    <TouchableOpacity
                      style={[styles.btn, { backgroundColor: "#3B82F6" }]}
                      onPress={() => handleButtonPress()}
                    >
                      <Text style={[styles.btnText, { color: "#FFFFFF" }]}>OK</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error("useConfirm must be used within a ConfirmProvider");
  }
  return context;
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    textAlign: "center",
    marginBottom: 6,
  },
  message: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 4,
  },
  btn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  btnText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
});
