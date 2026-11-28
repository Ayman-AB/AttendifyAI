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
