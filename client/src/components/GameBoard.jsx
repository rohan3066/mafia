import React, { useState, useEffect, useRef } from 'react';

const GameBoard = ({ roomId, players, phase, role, socket, socketId, logs, timer }) => {
    const [message, setMessage] = useState('');
    const [messages, setMessages] = useState([]);
    const chatEndRef = useRef(null);
    const isAlive = players.find(p => p.id === socketId)?.isAlive;

    useEffect(() => {
        socket.on('new-message', (msg) => {
            setMessages(prev => [...prev, msg]);
        });
        return () => socket.off('new-message');
    }, [socket]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, logs]);

    const sendMessage = (e) => {
        e.preventDefault();
        if (message.trim()) {
            socket.emit('send-chat', { roomId, message });
            setMessage('');
        }
    };

    const handleAction = (targetId) => {
        if (!isAlive) return;
        if (phase === 'NIGHT' && role === 'MAFIA') {
            socket.emit('night-action', { roomId, targetId });
        } else if (phase === 'VOTING') {
            socket.emit('vote', { roomId, targetId });
        }
    };

    return (
        <div className="glass-panel" style={{ maxWidth: '1000px', width: '95vw' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div>
                    <span className={`phase-indicator phase-${phase.toLowerCase()}`}>
                        {phase} {timer !== null && `(${timer}s)`}
                    </span>
                    <h3 className={role === 'MAFIA' ? 'mafia-text' : 'villager-text'}>
                        ROLE: {role} {!isAlive && "(DEAD)"}
                    </h3>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.8rem', color: '#888' }}>
                    ROOM: {roomId}
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                {/* Left Side: Players and Actions */}
                <div>
                    <h4>PLAYERS</h4>
                    <div className="player-list">
                        {players.map(player => (
                            <div 
                                key={player.id} 
                                className={`player-card ${!player.isAlive ? 'dead' : ''} ${((phase === 'VOTING' || (phase === 'NIGHT' && role === 'MAFIA')) && player.isAlive && player.id !== socketId) ? 'voting' : ''}`}
                                onClick={() => handleAction(player.id)}
                            >
                                <span>{player.name} {player.id === socketId && "(You)"}</span>
                                {phase === 'NIGHT' && role === 'MAFIA' && player.isAlive && player.id !== socketId && (
                                    <span style={{ fontSize: '0.6rem', color: 'red' }}>KILL</span>
                                )}
                                {phase === 'VOTING' && player.isAlive && player.id !== socketId && (
                                    <span style={{ fontSize: '0.6rem', color: 'cyan' }}>VOTE</span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right Side: Chat and Logs */}
                <div style={{ display: 'flex', flexDirection: 'column', height: '450px' }}>
                    <h4>CHAT & LOGS</h4>
                    <div className="chat-box">
                        {logs.map((log, i) => (
                            <div key={`log-${i}`} className="message system">{log}</div>
                        ))}
                        {messages.map((msg, i) => (
                            <div key={`msg-${i}`} className={`message ${msg.type}`}>
                                <strong>{msg.sender}: </strong>{msg.text}
                            </div>
                        ))}
                        <div ref={chatEndRef} />
                    </div>
                    
                    <form onSubmit={sendMessage} style={{ display: 'flex', gap: '10px' }}>
                        <input 
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder={isAlive ? "Type your message..." : "Dead players can only haunt..."}
                            disabled={phase === 'NIGHT' && role !== 'MAFIA'}
                        />
                        <button type="submit" style={{ padding: '0 20px', width: 'auto' }}>SEND</button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default GameBoard;
