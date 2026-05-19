import { Server } from "socket.io";
import http from "http";

const server = http.createServer();
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const rooms = new Map();

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on("join_room", ({ roomId, user }) => {
    socket.join(roomId);
    
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        id: roomId,
        host: socket.id,
        participants: [],
        nowPlaying: null,
        isPlaying: false,
        position: 0,
        lastUpdate: Date.now()
      });
    }

    const room = rooms.get(roomId);
    
    // Add user if not exists
    const existing = room.participants.find((p: any) => p.id === socket.id);
    if (!existing) {
      room.participants.push({ id: socket.id, name: user.name || "Guest", color: user.color || "oklch(0.6 0.15 250)" });
    }

    io.to(roomId).emit("room_state_update", room);
  });

  socket.on("sync_playback", ({ roomId, isPlaying, position }) => {
    const room = rooms.get(roomId);
    if (room && room.host === socket.id) {
      room.isPlaying = isPlaying;
      room.position = position;
      room.lastUpdate = Date.now();
      socket.to(roomId).emit("host_sync", { isPlaying, position, timestamp: room.lastUpdate });
    }
  });

  socket.on("chat_message", ({ roomId, who, text, color }) => {
    // Broadcast the message to everyone else in the room
    socket.to(roomId).emit("chat_message", { who, text, color });
  });

  socket.on("disconnect", () => {
    rooms.forEach((room, roomId) => {
      room.participants = room.participants.filter((p: any) => p.id !== socket.id);
      if (room.host === socket.id && room.participants.length > 0) {
        room.host = room.participants[0].id; // Transfer host
      } else if (room.participants.length === 0) {
        rooms.delete(roomId); // Empty room cleanup
      } else {
        io.to(roomId).emit("room_state_update", room);
      }
    });
  });
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`BROSYNC Socket.io sync server running on port ${PORT}`);
});
