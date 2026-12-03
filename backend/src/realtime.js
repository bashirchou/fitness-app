const { WebSocketServer, WebSocket } = require('ws');
const { verifyToken } = require('./auth');

const connections = new Map();

function addConnection(userId, socket) {
  if (!connections.has(userId)) connections.set(userId, new Set());
  connections.get(userId).add(socket);
}

function removeConnection(userId, socket) {
  const sockets = connections.get(userId);
  if (!sockets) return;
  sockets.delete(socket);
  if (!sockets.size) connections.delete(userId);
}

function sendToUser(userId, payload) {
  const sockets = connections.get(String(userId));
  if (!sockets) return;
  const data = JSON.stringify(payload);
  for (const socket of sockets) {
    if (socket.readyState === WebSocket.OPEN) socket.send(data);
  }
}

function publishMessage(row, senderId, recipientId) {
  const base = {
    id: String(row.id),
    body: row.body,
    createdAtIso: new Date(row.created_at).toISOString(),
  };

  sendToUser(senderId, {
    type: 'message',
    conversationUserId: String(recipientId),
    message: { ...base, fromMe: true },
  });
  sendToUser(recipientId, {
    type: 'message',
    conversationUserId: String(senderId),
    message: { ...base, fromMe: false },
  });
}

function initRealtime(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket, req) => {
    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      socket.close(1008, 'invalid connection');
      return;
    }

    const token = url.searchParams.get('token');
    const claims = token ? verifyToken(token) : null;
    if (!claims) {
      socket.close(1008, 'unauthorized');
      return;
    }

    const userId = String(claims.sub);
    socket.userId = userId;
    socket.isAlive = true;
    addConnection(userId, socket);

    socket.on('pong', () => { socket.isAlive = true; });
    socket.on('close', () => removeConnection(userId, socket));
  });

  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, 30000);
  heartbeat.unref();

  return wss;
}

module.exports = { initRealtime, publishMessage };
