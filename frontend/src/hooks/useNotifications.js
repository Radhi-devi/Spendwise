import { useCallback, useEffect, useState } from 'react';
import { financeService } from '../services/financeService';
import { tokenStorage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function useNotifications() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await financeService.getUnreadNotificationsCount();
      setUnreadCount(data.unread_count || 0);
    } catch {
      // Non-blocking background count check
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshUnreadCount();
  }, [refreshUnreadCount]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const token = tokenStorage.getAccess();
    if (!token) return;

    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsBase = import.meta.env.VITE_WS_URL || `${protocol}://${window.location.host}/ws`;
    let socket;
    try {
      socket = new WebSocket(`${wsBase}/notifications/?token=${encodeURIComponent(token)}`);
      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          setUnreadCount((c) => c + 1);
          if (payload?.title) {
            toast.info(payload.title);
          }
        } catch {
          // ignore malformed messages
        }
      };
    } catch {
      // WebSocket optional when running HTTP-only dev server
    }

    return () => {
      if (socket && socket.readyState <= 1) {
        socket.close();
      }
    };
  }, [isAuthenticated, toast]);

  return { unreadCount, refreshUnreadCount };
}
