import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { apiRequest } from '../lib/api.js';
import { DEFAULT_CURRENCIES } from '../lib/format.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [impersonatedBy, setImpersonatedBy] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [theme, setTheme] = useState(() => localStorage.getItem('ws_theme') || 'light');
  const [currency, setCurrency] = useState(() => localStorage.getItem('ws_currency') || 'USD');
  const [currencies, setCurrencies] = useState(DEFAULT_CURRENCIES);
  const [notifications, setNotifications] = useState([]);
  const [liveFeed, setLiveFeed] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [toasts, setToasts] = useState([]);
  const wsRef = useRef(null);

  const pushToast = useCallback((title, body, tone = 'accent') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, body, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('ws_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('ws_currency', currency);
  }, [currency]);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('ws_token');
    if (!token) {
      setUser(null);
      setLoadingAuth(false);
      return;
    }
    try {
      const data = await apiRequest('/api/auth/me');
      setUser(data.user);
      setImpersonatedBy(data.impersonatedBy || null);
      if (data.user?.preferred_currency) {
        setCurrency(data.user.preferred_currency);
      }
      const notifRes = await apiRequest('/api/marketplace/notifications');
      setNotifications(notifRes.notifications || []);
    } catch {
      localStorage.removeItem('ws_token');
      setUser(null);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
    apiRequest('/api/marketplace/currencies')
      .then((res) => {
        if (res.currencies) {
          const map = {};
          res.currencies.forEach((c) => {
            map[c.code] = c;
          });
          setCurrencies(map);
        }
      })
      .catch(() => {});
    apiRequest('/api/jobs/feed')
      .then((res) => setLiveFeed(res.feed || []))
      .catch(() => {});
  }, [refreshMe]);

  // WebSocket connection for real-time chat, notifications, and job updates feed
  useEffect(() => {
    const token = localStorage.getItem('ws_token');
    if (!token || !user) return;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl =
      import.meta.env.VITE_WS_URL || `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(`${wsUrl}?token=${encodeURIComponent(token)}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.event === 'connected') {
          setOnlineUsers(msg.data?.onlineUsers || []);
        } else if (msg.event === 'presence') {
          setOnlineUsers((prev) => {
            const next = new Set(prev);
            if (msg.data.online) next.add(msg.data.userId);
            else next.delete(msg.data.userId);
            return Array.from(next);
          });
        } else if (msg.event === 'typing') {
          window.dispatchEvent(new CustomEvent('ws:typing', { detail: msg.data }));
        } else if (msg.event === 'notification') {
          setNotifications((prev) => [msg.data, ...prev]);
          pushToast(msg.data.title, msg.data.body);
          window.dispatchEvent(new CustomEvent('ws:notification', { detail: msg.data }));
        } else if (msg.event === 'chat_message') {
          window.dispatchEvent(new CustomEvent('ws:chat_message', { detail: msg.data }));
        } else if (msg.event === 'read_receipt') {
          window.dispatchEvent(new CustomEvent('ws:read_receipt', { detail: msg.data }));
        } else if (msg.event === 'job_updated') {
          setLiveFeed((prev) => [msg.data, ...prev].slice(0, 30));
          window.dispatchEvent(new CustomEvent('ws:job_updated', { detail: msg.data }));
        } else if (msg.event === 'job_created') {
          window.dispatchEvent(new CustomEvent('ws:job_created', { detail: msg.data }));
        }
      } catch {
        // ignore
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [user?.id, pushToast]);

  const loginWithToken = async (token, userObj) => {
    localStorage.setItem('ws_token', token);
    localStorage.removeItem('ws_impersonate_id');
    setUser(userObj);
    if (userObj?.preferred_currency) setCurrency(userObj.preferred_currency);
    await refreshMe();
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    localStorage.removeItem('ws_token');
    localStorage.removeItem('ws_impersonate_id');
    setUser(null);
    setImpersonatedBy(null);
    setNotifications([]);
  };

  const startImpersonation = async (targetUserId) => {
    localStorage.setItem('ws_impersonate_id', targetUserId);
    await refreshMe();
    pushToast('Support View Active', 'You are viewing the app as the selected user.');
  };

  const stopImpersonation = async () => {
    localStorage.removeItem('ws_impersonate_id');
    setImpersonatedBy(null);
    await refreshMe();
  };

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  const changeCurrency = async (nextCode) => {
    setCurrency(nextCode);
    if (user) {
      try {
        await apiRequest('/api/account/preferences', {
          method: 'PUT',
          body: JSON.stringify({ preferredCurrency: nextCode }),
        });
      } catch {
        // ignore
      }
    }
  };

  const markNotificationsRead = async () => {
    await apiRequest('/api/marketplace/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const sendTyping = useCallback((conversationId, recipientId, isTyping) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(
        JSON.stringify({ event: 'typing', conversationId, recipientId, isTyping })
      );
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        impersonatedBy,
        loadingAuth,
        theme,
        toggleTheme,
        currency,
        currencies,
        changeCurrency,
        notifications,
        markNotificationsRead,
        liveFeed,
        onlineUsers,
        sendTyping,
        toasts,
        pushToast,
        refreshMe,
        loginWithToken,
        logout,
        startImpersonation,
        stopImpersonation,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
