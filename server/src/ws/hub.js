import { WebSocketServer } from 'ws';
import { verifyAuthToken } from '../utils/crypto.js';

const userSockets = new Map(); // userId -> Set<WebSocket>
const allSockets = new Set();

export function getOnlineUserIds() {
  return Array.from(userSockets.keys());
}

export function initWebSocketServer(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://localhost');
    const token = url.searchParams.get('token');

    let userId = null;
    if (token) {
      try {
        const payload = verifyAuthToken(token);
        userId = payload.sub;
      } catch {
        ws.close(4001, 'Invalid token');
        return;
      }
    }

    ws.userId = userId;
    allSockets.add(ws);

    if (userId) {
      if (!userSockets.has(userId)) {
        userSockets.set(userId, new Set());
        broadcastGlobal({ event: 'presence', data: { userId, online: true } });
      }
      userSockets.get(userId).add(ws);
    }

    ws.send(
      JSON.stringify({
        event: 'connected',
        data: { userId, onlineUsers: getOnlineUserIds() },
      })
    );

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.event === 'ping') {
          ws.send(JSON.stringify({ event: 'pong' }));
        } else if (msg.event === 'typing' && msg.recipientId && userId) {
          broadcastToUser(msg.recipientId, {
            event: 'typing',
            data: { conversationId: msg.conversationId, userId, isTyping: Boolean(msg.isTyping) },
          });
        }
      } catch {
        // Ignore malformed frames
      }
    });

    ws.on('close', () => {
      allSockets.delete(ws);
      if (userId && userSockets.has(userId)) {
        userSockets.get(userId).delete(ws);
        if (userSockets.get(userId).size === 0) {
          userSockets.delete(userId);
          broadcastGlobal({ event: 'presence', data: { userId, online: false } });
        }
      }
    });
  });

  return wss;
}

export function broadcastToUser(userId, payload) {
  const sockets = userSockets.get(userId);
  if (!sockets) return;
  const data = JSON.stringify(payload);
  for (const ws of sockets) {
    if (ws.readyState === 1) {
      ws.send(data);
    }
  }
}

export function broadcastGlobal(payload) {
  const data = JSON.stringify(payload);
  for (const ws of allSockets) {
    if (ws.readyState === 1) {
      ws.send(data);
    }
  }
}
