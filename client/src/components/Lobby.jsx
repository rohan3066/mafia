import React from 'react';

const Lobby = ({ roomId, players, socketId, onStart }) => {
    const isHost = players.length > 0 && players[0].id === socketId;

    return (
        <div className="glass-panel text-center">
            <h1 className="mafia-text">Lobby</h1>
            <div style={{ marginBottom: '20px' }}>
                <span style={{ color: '#aaa' }}>Room Code:</span>
                <h2 style={{ letterSpacing: '4px', marginTop: '5px' }}>{roomId}</h2>
            </div>
            
            <div className="player-list">
                {players.map((player, idx) => (
                    <div key={player.id} className="player-card">
                        <span>{player.name} {player.id === socketId && "(You)"}</span>
                        {idx === 0 && <span style={{ fontSize: '0.7rem', color: 'gold' }}>HOST</span>}
                    </div>
                ))}
            </div>

            <p style={{ color: '#888', marginBottom: '20px' }}>
                {players.length < 4 
                    ? `Waiting for ${4 - players.length} more players...` 
                    : `Ready to start! (${players.length}/8)`}
            </p>

            {isHost && (
                <button 
                    onClick={onStart} 
                    disabled={players.length < 4}
                    style={{ background: players.length >= 4 ? 'var(--accent-secondary)' : '#333', color: '#000' }}
                >
                    Start Game
                </button>
            )}
        </div>
    );
};

export default Lobby;
