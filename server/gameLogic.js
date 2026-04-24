// const { v4: uuidv4 } = require('uuid'); // Unused


const PHASES = {
    LOBBY: 'LOBBY',
    NIGHT: 'NIGHT',
    DAY: 'DAY',
    VOTING: 'VOTING',
    END: 'END'
};

const createRoom = (hostId, hostName) => {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    const room = {
        id: roomId,
        players: [{ id: hostId, name: hostName, isAlive: true, role: null, socketId: hostId }],
        phase: PHASES.LOBBY,
        actions: {}, // night actions
        votes: {},
        logs: [],
        winner: null,
        timer: null
    };
    return { roomId, room };
};

const joinRoom = (rooms, roomId, socketId, playerName) => {
    const room = rooms[roomId];
    if (!room) return { error: 'Room not found' };
    if (room.phase !== PHASES.LOBBY) return { error: 'Game already in progress' };
    if (room.players.length >= 8) return { error: 'Room full' };
    
    room.players.push({
        id: socketId,
        name: playerName,
        isAlive: true,
        role: null,
        socketId: socketId
    });
    return { success: true };
};

const leaveRoom = (room, socketId) => {
    if (!room) return { remainingPlayers: 0 };
    
    const player = room.players.find(p => p.id === socketId);
    if (!player) return { remainingPlayers: room.players.length };

    if (room.phase === PHASES.LOBBY) {
        room.players = room.players.filter(p => p.id !== socketId);
    } else {
        player.isAlive = false;
        room.logs.push(`${player.name} has disconnected and is now dead.`);
    }

    return { 
        removed: true, 
        remainingPlayers: room.players.length,
        phase: room.phase
    };
};

const startGame = (room, emit) => {
    if (room.players.length < 4) {
        emit('error', { message: 'Need at least 4 players to start' });
        return;
    }

    // Assign roles
    const shuffled = [...room.players].sort(() => Math.random() - 0.5);
    const mafiaCount = Math.floor(shuffled.length / 3) || 1;
    
    shuffled.forEach((player, index) => {
        const actualPlayer = room.players.find(p => p.id === player.id);
        actualPlayer.role = index < mafiaCount ? 'MAFIA' : 'VILLAGER';
    });

    room.phase = PHASES.NIGHT;
    room.logs.push("The first night begins. Mafia, choose your target.");
    
    emit('game-started', { 
        phase: room.phase, 
        players: room.players.map(p => ({ id: p.id, name: p.name, isAlive: p.isAlive })),
        logs: room.logs
    });

    // Notify individual roles
    room.players.forEach(p => {
        console.log(`Assigning role ${p.role} to player ${p.name} (${p.id})`);
        emit('role-assigned', { role: p.role }, p.id);
    });

    startTimer(room, PHASES.NIGHT, 30, emit);
};

const handleNightAction = (room, actorId, targetId, emit) => {
    if (room.phase !== PHASES.NIGHT) return;
    const actor = room.players.find(p => p.id === actorId);
    if (!actor || actor.role !== 'MAFIA' || !actor.isAlive) return;

    room.actions.kill = targetId;
    // For MVP, we assume single Mafia or Mafia consensus.
    // In larger games, this would be a vote among Mafia.
};

const handleVote = (room, actorId, targetId, emit) => {
    if (room.phase !== PHASES.VOTING) return;
    const actor = room.players.find(p => p.id === actorId);
    if (!actor || !actor.isAlive) return;

    room.votes[actorId] = targetId;
    
    emit('vote-update', { votes: room.votes });

    const alivePlayers = room.players.filter(p => p.isAlive);
    if (Object.keys(room.votes).length === alivePlayers.length) {
        processVotes(room, emit);
    }
};

const processVotes = (room, emit) => {
    const voteCounts = {};
    Object.values(room.votes).forEach(targetId => {
        if (targetId) voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
    });

    let eliminatedId = null;
    let maxVotes = 0;
    for (const id in voteCounts) {
        if (voteCounts[id] > maxVotes) {
            maxVotes = voteCounts[id];
            eliminatedId = id;
        } else if (voteCounts[id] === maxVotes) {
            eliminatedId = null; // Tie
        }
    }

    if (eliminatedId) {
        const player = room.players.find(p => p.id === eliminatedId);
        player.isAlive = false;
        room.logs.push(`${player.name} was voted out. They were a ${player.role}.`);
    } else {
        room.logs.push("The village couldn't decide on anyone. No one was eliminated.");
    }

    room.votes = {};
    if (checkWinCondition(room, emit)) return;

    transitionToPhase(room, PHASES.NIGHT, emit);
};

const transitionToPhase = (room, nextPhase, emit) => {
    room.phase = nextPhase;
    
    if (nextPhase === PHASES.DAY) {
        const killedId = room.actions.kill;
        if (killedId) {
            const victim = room.players.find(p => p.id === killedId);
            victim.isAlive = false;
            room.logs.push(`Horror strikes! ${victim.name} was found dead in the morning.`);
        } else {
            room.logs.push("A quiet night. No one died.");
        }
        room.actions = {};
        
        if (checkWinCondition(room, emit)) return;
        
        startTimer(room, PHASES.DAY, 60, emit);
    } else if (nextPhase === PHASES.VOTING) {
        room.logs.push("It's time to vote. Who is the Mafia?");
        startTimer(room, PHASES.VOTING, 30, emit);
    } else if (nextPhase === PHASES.NIGHT) {
        room.logs.push("Night falls. Mafia, awaken.");
        startTimer(room, PHASES.NIGHT, 30, emit);
    }

    emit('phase-change', { 
        phase: room.phase, 
        players: room.players.map(p => ({ id: p.id, name: p.name, isAlive: p.isAlive })),
        logs: room.logs
    });
};

const startTimer = (room, phase, seconds, emit) => {
    if (room.timer) clearInterval(room.timer);
    let remaining = seconds;
    
    room.timer = setInterval(() => {
        remaining -= 1;
        emit('timer-tick', { remaining });
        
        if (remaining <= 0) {
            clearInterval(room.timer);
            if (phase === PHASES.NIGHT) transitionToPhase(room, PHASES.DAY, emit);
            else if (phase === PHASES.DAY) transitionToPhase(room, PHASES.VOTING, emit);
            else if (phase === PHASES.VOTING) processVotes(room, emit);
        }
    }, 1000);
};

const checkWinCondition = (room, emit) => {
    const mafia = room.players.filter(p => p.role === 'MAFIA' && p.isAlive);
    const villagers = room.players.filter(p => p.role === 'VILLAGER' && p.isAlive);

    if (mafia.length === 0) {
        room.phase = PHASES.END;
        room.winner = 'VILLAGERS';
        emit('game-over', { winner: 'VILLAGERS', players: room.players });
        return true;
    }
    if (mafia.length >= villagers.length) {
        room.phase = PHASES.END;
        room.winner = 'MAFIA';
        emit('game-over', { winner: 'MAFIA', players: room.players });
        return true;
    }
    return false;
};

const handleChatMessage = (room, senderId, message, emit) => {
    const sender = room.players.find(p => p.id === senderId);
    if (!sender) return;
    
    // Day chat only for alive players
    if (room.phase === PHASES.DAY && sender.isAlive) {
        emit('new-message', { sender: sender.name, text: message, type: 'public' });
    }
    // Mafia chat at night
    else if (room.phase === PHASES.NIGHT && sender.role === 'MAFIA' && sender.isAlive) {
        emit('new-message', { sender: sender.name, text: message, type: 'mafia' });
    }
    // Dead chat
    else if (!sender.isAlive) {
        emit('new-message', { sender: sender.name, text: message, type: 'ghost' });
    }
};

module.exports = {
    createRoom,
    joinRoom,
    leaveRoom,
    startGame,
    handleNightAction,
    handleVote,
    handleChatMessage
};
