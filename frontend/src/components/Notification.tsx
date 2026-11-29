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

function validationMessage(control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  const { validity } = control;
  if (validity.customError) return control.validationMessage;
  if (validity.valueMissing) return 'Complete this required field.';
  if (validity.typeMismatch && control instanceof HTMLInputElement && control.type === 'email') {
    return 'Enter a valid email address.';
  }
  if (validity.tooShort && 'minLength' in control) return `Enter at least ${control.minLength} characters.`;
  if (validity.tooLong && 'maxLength' in control) return `Enter no more than ${control.maxLength} characters.`;
  return 'Enter a valid value for this field.';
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

      control.focus();
      toast.error(validationMessage(control), { id: 'attendify-native-validation' });
    };

    document.addEventListener('invalid', handleInvalid, true);
    return () => document.removeEventListener('invalid', handleInvalid, true);
  }, []);

  return null;
}
