import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";
import { notificationService } from "../services/notificationService";

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

export function SocketProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }
    try {
      const result = await notificationService.listNotifications({ limit: 1 });
      setUnreadCount(result.unreadCount || 0);
    } catch {
      // Keep UI quiet when backend is temporarily unreachable
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setSocket(null);
      setConnected(false);
      setUnreadCount(0);
      return undefined;
    }

    refreshUnreadCount();

    const instance = io(SOCKET_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      autoConnect: true,
      reconnectionAttempts: 5,
    });

    const handleNotification = (notification) => {
      setUnreadCount((count) => count + 1);
      toast.info(notification?.title || "New notification");
    };

    instance.on("connect", () => setConnected(true));
    instance.on("disconnect", () => setConnected(false));
    instance.on("connect_error", () => setConnected(false));
    instance.on("notification:new", handleNotification);

    setSocket(instance);

    return () => {
      instance.off("notification:new", handleNotification);
      instance.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [isAuthenticated, user?.id, refreshUnreadCount, toast]);

  const value = useMemo(
    () => ({
      socket,
      connected,
      unreadCount,
      setUnreadCount,
      refreshUnreadCount,
    }),
    [socket, connected, unreadCount, refreshUnreadCount]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within SocketProvider");
  return ctx;
}
