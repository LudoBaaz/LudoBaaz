
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');

const app = express();

app.use(cors());
app.use(express.json());

// Serve LudoBaaz game screen
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'ludo-baaz-lobby' });
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: process.env.ALLOWED_ORIGIN || '*' }
});

const rooms = new Map();
const queues = new Map([[2, []], [4, []]]);
const socketRooms = new Map();

const PORT = process.env.PORT || 3000;

const code = () =>
  crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();

function snapshot(r) {
  return {
    code: r.code,
    capacity: r.capacity,
    private: r.private,
    players: r.players.map(p => ({
      id: p.id,
      name: p.name,
      connected: p.connected
    }))
  };
}

function update(r) {
  io.to(r.code).emit('room:update', snapshot(r));
}

function leave(s) {
  const c = socketRooms.get(s.id);
  if (!c) return;

  const r = rooms.get(c);
  socketRooms.delete(s.id);
  s.leave(c);

  if (!r) return;

  r.players = r.players.filter(p => p.socketId !== s.id);

  if (!r.players.length) rooms.delete(c);
  else update(r);
}

function add(r, s, name) {
  const p = {
    id: crypto.randomUUID(),
    socketId: s.id,
    name: String(name || 'Player').slice(0, 18),
    connected: true
  };

  r.players.push(p);
  s.join(r.code);
  socketRooms.set(s.id, r.code);
  update(r);

  if (r.players.length === r.capacity) {
    io.to(r.code).emit('match:ready', snapshot(r));
  }
}

io.on('connection', s => {
  s.emit('server:hello', {
    service: 'Ludo Baaz lobby',
    version: 1
  });

  s.on('quick:join', ({ players = 2, name = 'Player' } = {}, ack = () => {}) => {
    players = Number(players);

    if (![2, 4].includes(players)) {
      return ack({ ok: false, error: 'Choose 2 or 4 players' });
    }

    leave(s);

    const q = queues.get(players);
    const waiting = q.shift();

    if (waiting) {
      const r = rooms.get(waiting);

      if (r && r.players.length < players) {
        add(r, s, name);
        return ack({
          ok: true,
          status: 'matched',
          room: snapshot(r)
        });
      }
    }

    let c;
    do {
      c = code();
    } while (rooms.has(c));

    const r = {
      code: c,
      capacity: players,
      private: false,
      players: []
    };

    rooms.set(c, r);
    add(r, s, name);
    q.push(c);

    ack({
      ok: true,
      status: 'waiting',
      room: snapshot(r)
    });
  });

  s.on('private:create', ({ players = 4, name = 'Player' } = {}, ack = () => {}) => {
    players = Number(players);

    if (![2, 4].includes(players)) {
      return ack({ ok: false, error: 'Choose 2 or 4 players' });
    }

    leave(s);

    let c;
    do {
      c = code();
    } while (rooms.has(c));

    const r = {
      code: c,
      capacity: players,
      private: true,
      players: []
    };

    rooms.set(c, r);
    add(r, s, name);

    ack({ ok: true, room: snapshot(r) });
  });

  s.on('private:join', ({ code: c, name = 'Player' } = {}, ack = () => {}) => {
    c = String(c || '').trim().toUpperCase();

    const r = rooms.get(c);

    if (!r || !r.private) {
      return ack({ ok: false, error: 'Room not found' });
    }

    if (r.players.length >= r.capacity) {
      return ack({ ok: false, error: 'Room is full' });
    }

    leave(s);
    add(r, s, name);

    ack({ ok: true, room: snapshot(r) });
  });

  s.on('room:leave', () => {
    for (const q of queues.values()) {
      const i = q.findIndex(c =>
        rooms.get(c)?.players.some(p => p.socketId === s.id)
      );

      if (i >= 0) q.splice(i, 1);
    }

    leave(s);
  });

  // Prototype game event relay
  s.on('game:event', payload => {
    const c = socketRooms.get(s.id);
    const r = c && rooms.get(c);

    if (r && r.players.length === r.capacity) {
      s.to(c).emit('game:event', {
        type: String(payload?.type || '').slice(0, 32),
        data: payload?.data ?? null
      });
    }
  });

  s.on('disconnect', () => {
    const c = socketRooms.get(s.id);
    const r = c && rooms.get(c);

    if (!r) return;

    const p = r.players.find(x => x.socketId === s.id);

    if (p) {
      p.connected = false;
      p.socketId = null;

      update(r);

      io.to(c).emit('player:disconnected', {
        playerId: p.id,
        graceMs: 30000
      });

      setTimeout(() => {
        const current = rooms.get(c);
        if (!current) return;

        current.players = current.players.filter(x => x.id !== p.id);

        if (!current.players.length) rooms.delete(c);
        else update(current);

        io.to(c).emit('player:left', {
          reason: 'reconnect-timeout'
        });
      }, 30000);
    }

    socketRooms.delete(s.id);
  });
});

server.listen(PORT, () => {
  console.log(`Ludo Baaz server running on port ${PORT}`);
});
