const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { 
    createRoom, 
    joinRoom, 
    leaveRoom, 
    startGame, 
    handleNightAction, 
    handleVote, 
    handleChatMessage 
} = require('./gameLogic');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const rooms = {}; // In-memory store: { roomId: { players, state, phase, etc } }

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('create-room', ({ playerName }) => {
        const { roomId, room } = createRoom(socket.id, playerName);
        rooms[roomId] = room;
        socket.join(roomId);
        socket.emit('room-created', { roomId, players: room.players });
    });

    socket.on('join-room', ({ roomId, playerName }) => {
        const result = joinRoom(rooms, roomId, socket.id, playerName);
        if (result.error) {
            socket.emit('error', { message: result.error });
        } else {
            socket.join(roomId);
            io.to(roomId).emit('player-joined', { players: rooms[roomId].players });
            socket.emit('room-joined', { roomId, players: rooms[roomId].players, gameState: rooms[roomId].state });
        }
    });

    socket.on('start-game', ({ roomId }) => {
        const room = rooms[roomId];
        if (room && room.players[0].id === socket.id) { // Only host can start
            startGame(room, (event, data, targetId) => {
                if (targetId) {
                    io.to(targetId).emit(event, data);
                } else {
                    io.to(roomId).emit(event, data);
                }
            });
        }
    });

    socket.on('night-action', ({ roomId, targetId }) => {
        handleNightAction(rooms[roomId], socket.id, targetId, (event, data) => {
            io.to(roomId).emit(event, data);
        });
    });

    socket.on('vote', ({ roomId, targetId }) => {
        handleVote(rooms[roomId], socket.id, targetId, (event, data) => {
            io.to(roomId).emit(event, data);
        });
    });

    socket.on('send-chat', ({ roomId, message }) => {
        handleChatMessage(rooms[roomId], socket.id, message, (event, data) => {
            io.to(roomId).emit(event, data);
        });
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        for (const roomId in rooms) {
            const room = rooms[roomId];
            const result = leaveRoom(room, socket.id);
            if (result.remainingPlayers === 0) {
                delete rooms[roomId];
            } else if (result.removed) {
                if (result.phase === 'LOBBY') {
                    io.to(roomId).emit('player-left', { players: room.players });
                } else {
                    io.to(roomId).emit('phase-change', { 
                        phase: room.phase, 
                        players: room.players.map(p => ({ id: p.id, name: p.name, isAlive: p.isAlive })),
                        logs: room.logs
                    });
                    // Check if game should end
                    // (Note: checkWinCondition is in gameLogic.js, I should probably export it or handle it there)
                }
            }
        }
    });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
