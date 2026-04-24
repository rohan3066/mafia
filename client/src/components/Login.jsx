import React, { useState } from 'react';

const Login = ({ onCreate, onJoin }) => {
    const [name, setName] = useState('');
    const [roomInput, setRoomInput] = useState('');

    return (
        <div className="glass-panel text-center">
            <h1 className="mafia-text" style={{ fontSize: '3rem', marginBottom: '40px' }}>MAFIA</h1>
            
            <input 
                placeholder="Enter your name" 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
            />

            <div style={{ marginBottom: '30px' }}>
                <button 
                    onClick={() => onCreate(name)} 
                    disabled={!name}
                    style={{ marginBottom: '15px', background: 'var(--accent-primary)', color: 'white' }}
                >
                    Create New Game
                </button>
            </div>

            <div style={{ position: 'relative', margin: '20px 0', borderTop: '1px solid var(--panel-border)' }}>
                <span style={{ position: 'absolute', top: '-12px', left: '50%', transform: 'translateX(-50%)', background: 'var(--bg-color)', padding: '0 10px', color: '#888' }}>OR</span>
            </div>

            <div>
                <input 
                    placeholder="Enter Room Code" 
                    value={roomInput} 
                    onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                />
                <button 
                    onClick={() => onJoin(name, roomInput)} 
                    disabled={!name || !roomInput}
                >
                    Join Existing Game
                </button>
            </div>
        </div>
    );
};

export default Login;
