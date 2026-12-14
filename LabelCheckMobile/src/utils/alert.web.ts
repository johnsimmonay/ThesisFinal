/// <reference lib="dom" />
// Web replacement for React Native's Alert (react-native-web's Alert.alert is a no-op).
// Uses the browser's alert/confirm and calls the matching button's onPress.
type AlertButton = {
  text?: string;
  onPress?: (value?: string) => void;
  style?: 'default' | 'cancel' | 'destructive';
};

function alert(title: string, message?: string, buttons?: AlertButton[]) {
  const body = [title, message].filter(Boolean).join('\n\n');
  // Defer so the call returns first, like the native Alert does.
  setTimeout(() => {
    if (!buttons || buttons.length <= 1) {
      window.alert(body);
      buttons?.[0]?.onPress?.();
      return;
    }
    const cancel = buttons.find(b => b.style === 'cancel');
    const action =
      buttons.find(b => b !== cancel && b.style !== 'cancel') ??
      buttons[buttons.length - 1];
    const label = action.text ? `\n\nOK = ${action.text}` : '';
    if (window.confirm(body + label)) {
      action.onPress?.();
    } else {
      cancel?.onPress?.();
    }
  }, 0);
}

export const Alert = { alert };
