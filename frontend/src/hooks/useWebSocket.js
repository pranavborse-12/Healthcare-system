import { useEffect, useRef } from 'react';

const WS_BASE = `ws://localhost:8000`;

export function useWebSocket(endpoint, handlers = {}) {
  const ws = useRef(null);
  const reconnectTimer = useRef(null);
  const shouldConnect = useRef(true);

  const token = localStorage.getItem('access_token');

  useEffect(() => {
    // Don't connect if no token or endpoint has undefined/pending
    if (!token) return;
    if (!endpoint || endpoint.includes('undefined') || endpoint.includes('pending') || endpoint.includes('null')) return;

    shouldConnect.current = true;

    function connect() {
      if (!shouldConnect.current) return;

      try {
        const url = `${WS_BASE}${endpoint}?token=${token}`;
        ws.current = new WebSocket(url);

        ws.current.onopen = () => {
          console.log(`✅ WS connected: ${endpoint}`);
          // Clear any pending reconnect
          if (reconnectTimer.current) {
            clearTimeout(reconnectTimer.current);
            reconnectTimer.current = null;
          }
        };

        ws.current.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            const handler = handlers[msg.type];
            if (handler) handler(msg.data);
            handlers.onMessage?.(msg);
          } catch (err) {
            console.error('WS parse error:', err);
          }
        };

        ws.current.onerror = () => {
          // Silently ignore — onclose will handle reconnect
        };

        ws.current.onclose = (event) => {
          console.log(`WS closed: ${endpoint} code=${event.code}`);
          // Only reconnect on unexpected close, not on auth failure (4001/4003)
          if (shouldConnect.current && event.code !== 4001 && event.code !== 4003) {
            reconnectTimer.current = setTimeout(connect, 5000);
          }
        };

      } catch (err) {
        console.error('WS connect error:', err);
      }
    }

    connect();

    return () => {
      shouldConnect.current = false;
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
      }
      if (ws.current) {
        ws.current.onclose = null; // Prevent reconnect on intentional close
        ws.current.close();
      }
    };
  }, [endpoint, token]);

  return ws;
}


export function usePatientWS(patientId, handlers) {
  // Only build endpoint when patientId is a real UUID
  const isValidId = patientId && patientId !== 'undefined' && patientId !== 'null' && patientId.length > 10;
  return useWebSocket(isValidId ? `/ws/patient/${patientId}` : null, handlers);
}

export function useAdminWS(handlers) {
  return useWebSocket('/ws/admin', handlers);
}

export function useDoctorWS(handlers) {
  return useWebSocket('/ws/doctor', handlers);
}