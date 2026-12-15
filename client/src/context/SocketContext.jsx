import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';

export const SocketContext = createContext(null);

const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL;
const isLocalhostSocket =
  !configuredSocketUrl ||
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(configuredSocketUrl);

const SOCKET_URL =
  import.meta.env.DEV && isLocalhostSocket && typeof window !== 'undefined'
    ? window.location.origin
    : configuredSocketUrl || 'http://localhost:5001';

export function SocketProvider({ children, autoConnect = false }) {
  const socketRef = useRef(null);
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  const connect = useCallback(() => {
    if (socketRef.current) {
      if (!socketRef.current.connected) {
        socketRef.current.connect();
      }
      return socketRef.current;
    }

    const instance = io(SOCKET_URL, {
      autoConnect: true,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 10,
      transports: ['websocket', 'polling'],
    });

    instance.on('connect', () => setIsConnected(true));
    instance.on('disconnect', () => setIsConnected(false));
    instance.on('connect_error', () => setIsConnected(false));

    socketRef.current = instance;
    setSocket(instance);
    return instance;
  }, []);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setSocket(null);
      setIsConnected(false);
    }
  }, []);

  useEffect(() => {
    if (autoConnect) {
      connect();
    }
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
    };
  }, [autoConnect, connect]);

  const emit = useCallback((event, payload, ack) => {
    if (!socketRef.current) return false;
    if (ack) {
      socketRef.current.emit(event, payload, ack);
    } else {
      socketRef.current.emit(event, payload);
    }
    return true;
  }, []);

  const value = useMemo(
    () => ({
      socket,
      isConnected,
      connect,
      disconnect,
      emit,
    }),
    [socket, isConnected, connect, disconnect, emit]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}
