import React, { useState, useEffect } from 'react';
import { useSocket } from './context/SocketContext';
import Login from './components/Login';
import Lobby from './components/Lobby';
import GameBoard from './components/GameBoard';

function App() {
  const socket = useSocket();
  const [inRoom, setInRoom] = useState(false);
  const [roomId, setRoomId] = useState('');
  const [players, setPlayers] = useState([]);
  const [phase, setPhase] = useState('LOBBY');
  const [role, setRole] = useState(null);
  const [logs, setLogs] = useState([]);
  const [timer, setTimer] = useState(null);
  const [winner, setWinner] = useState(null);

  useEffect(() => {
    if (!socket) return;

    socket.on('room-created', ({ roomId, players }) => {
      setRoomId(roomId);
      setPlayers(players);
      setInRoom(true);
    });

    socket.on('room-joined', ({ roomId, players, gameState }) => {
      setRoomId(roomId);
      setPlayers(players);
      setInRoom(true);
      if (gameState) {
        setPhase(gameState.phase);
        setLogs(gameState.logs);
      }
    });

    socket.on('player-joined', ({ players }) => setPlayers(players));
    socket.on('player-left', ({ players }) => setPlayers(players));

    socket.on('game-started', ({ phase, players, logs }) => {
      setPhase(phase);
      setPlayers(players);
      setLogs(logs);
      setWinner(null);
    });

    socket.on('phase-change', ({ phase, players, logs }) => {
      setPhase(phase);
      setPlayers(players);
      setLogs(logs);
    });

    socket.on('timer-tick', ({ remaining }) => setTimer(remaining));

    socket.on('game-over', ({ winner, players }) => {
      setPhase('END');
      setWinner(winner);
      setPlayers(players);
    });

    socket.on('error', ({ message }) => alert(message));

    // Dynamic role listener
    const handleRole = ({ role }) => {
      console.log(`Received role: ${role}`);
      setRole(role);
    };
    socket.on('role-assigned', handleRole);

    return () => {
      socket.off('room-created');
      socket.off('room-joined');
      socket.off('player-joined');
      socket.off('player-left');
      socket.off('game-started');
      socket.off('phase-change');
      socket.off('timer-tick');
      socket.off('game-over');
      socket.off('role-assigned');
    };
  }, [socket]);

  const handleCreateRoom = (name) => {
    socket.emit('create-room', { playerName: name });
  };

  const handleJoinRoom = (name, roomId) => {
    socket.emit('join-room', { roomId, playerName: name });
  };

  const handleStartGame = () => {
    socket.emit('start-game', { roomId });
  };

  if (winner) {
    return (
      <div className="glass-panel text-center">
        <h1 className={winner === 'MAFIA' ? 'mafia-text' : 'villager-text'}>
          {winner} WIN!
        </h1>
        <div className="player-list">
          {players.map(p => (
            <div key={p.id} className="player-card">
              <span>{p.name} - <strong>{p.role}</strong></span>
              <span>{p.isAlive ? "Survived" : "Eliminated"}</span>
            </div>
          ))}
        </div>
        <button onClick={() => window.location.reload()}>Back to Menu</button>
      </div>
    );
  }

  if (!inRoom) {
    return <Login onCreate={handleCreateRoom} onJoin={handleJoinRoom} />;
  }

  if (phase === 'LOBBY') {
    return (
      <Lobby 
        roomId={roomId} 
        players={players} 
        socketId={socket.id} 
        onStart={handleStartGame} 
      />
    );
  }

  return (
    <GameBoard 
      roomId={roomId} 
      players={players} 
      phase={phase} 
      role={role} 
      socket={socket} 
      socketId={socket.id} 
      logs={logs}
      timer={timer}
    />
  );
}

export default App;
