import { Alert as RNAlert, Platform } from 'react-native';
import { triggerGlobalToast, ToastType } from '@/context/ToastContext';
import { triggerGlobalConfirm } from '@/context/ConfirmContext';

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
    // Single-button notifications -> trigger Toast banner!
    if (!buttons || buttons.length <= 1) {
      let toastType: ToastType = 'info';
      const lowerTitle = title.toLowerCase();
      const lowerMsg = (message || '').toLowerCase();

      if (lowerTitle.includes('error') || lowerTitle.includes('failed') || lowerMsg.includes('error')) {
        toastType = 'error';
      } else if (lowerTitle.includes('success') || lowerTitle.includes('updated') || lowerTitle.includes('created') || lowerTitle.includes('✨')) {
        toastType = 'success';
      } else if (lowerTitle.includes('warning') || lowerTitle.includes('missing')) {
        toastType = 'warning';
      }

      triggerGlobalToast(title, message, toastType);

      if (buttons && buttons.length === 1 && buttons[0].onPress) {
        buttons[0].onPress();
      }
      return;
    }

    // Multi-button confirmation dialogs -> trigger Floating Confirm Modal (replaces browser window.confirm!)
    triggerGlobalConfirm({ title, message, buttons });
  }
}

export const Alert = AppAlert;
