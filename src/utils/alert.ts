import { Alert as RNAlert, Platform } from 'react-native';

export interface AlertButton {
  text?: string;
  onPress?: (value?: string) => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface AlertOptions {
  cancelable?: boolean;
  onDismiss?: () => void;
}

export class AppAlert {
  static alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AlertOptions
  ): void {
    if (Platform.OS === 'web') {
      const fullMessage = message ? `${title}\n\n${message}` : title;

      if (!buttons || buttons.length === 0) {
        window.alert(fullMessage);
        return;
      }

      if (buttons.length === 1) {
        window.alert(fullMessage);
        if (buttons[0].onPress) {
          buttons[0].onPress();
        }
        return;
      }

      // Two or more buttons — use confirm dialog logic for web fallback
      const confirmButton = buttons.find((b) => b.style !== 'cancel') || buttons[0];
      const cancelButton = buttons.find((b) => b.style === 'cancel');

      const confirmed = window.confirm(fullMessage);
      if (confirmed) {
        if (confirmButton && confirmButton.onPress) {
          confirmButton.onPress();
        }
      } else {
        if (cancelButton && cancelButton.onPress) {
          cancelButton.onPress();
        }
      }
      return;
    }

    // Native platform fallback
    RNAlert.alert(title, message, buttons, options);
  }
}

export const Alert = AppAlert;
