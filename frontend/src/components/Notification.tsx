'use client';

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

type NotificationType = 'success' | 'error' | 'info';

interface NotificationProps {
  type: NotificationType;
  message: string;
  onClose?: () => void;
}

export default function Notification({ type, message, onClose }: NotificationProps) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const options = {
      id: `attendify-${type}-${message}`,
      onDismiss: () => onCloseRef.current?.(),
      onAutoClose: () => onCloseRef.current?.(),
    };

    switch (type) {
      case 'success':
        toast.success(message, options);
        break;
      case 'error':
        toast.error(message, options);
        break;
      case 'info':
        toast.info(message, options);
        break;
    }
  }, [message, type]);

  return null;
}

export function ValidationToastListener() {
  useEffect(() => {
    const handleInvalid = (event: Event) => {
      const control = event.target;
      if (
        !(control instanceof HTMLInputElement) &&
        !(control instanceof HTMLSelectElement) &&
        !(control instanceof HTMLTextAreaElement)
      ) {
        return;
      }

      event.preventDefault();
      const firstInvalidControl = control.form?.querySelector(':invalid');
      if (firstInvalidControl && firstInvalidControl !== control) return;

      toast.error(control.validationMessage, { id: 'attendify-native-validation' });
    };

    document.addEventListener('invalid', handleInvalid, true);
    return () => document.removeEventListener('invalid', handleInvalid, true);
  }, []);

  return null;
}
