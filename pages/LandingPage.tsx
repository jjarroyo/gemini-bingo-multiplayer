import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    loginAnonymously,
    db,
    set,
    ref,
    get,
    child,
} from '../services/firebase';
import { MonitorPlay, Users, Gamepad2, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';

const LandingPage: React.FC = () => {
    const navigate = useNavigate();
    const [joinCode, setJoinCode] = useState('');
    const [playerName, setPlayerName] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [isJoining, setIsJoining] = useState(false);

    const generateRoomCode = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let result = '';
        for (let i = 0; i < 4; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    };

    const handleCreateRoom = async () => {
        setIsCreating(true);
        try {
            const user = await loginAnonymously();
            if (!user) throw new Error('No se pudo autenticar');

            const newRoomCode = generateRoomCode();
            const roomRef = ref(db, `partidas/${newRoomCode}`);

            const snapshot = await get(roomRef);
            if (snapshot.exists()) {
                toast.error('Error de colisión, intenta de nuevo');
                setIsCreating(false);
                return;
            }

            await set(roomRef, {
                createdAt: Date.now(),
                hostId: user.uid,
                status: 'IDLE',
                drawnNumbers: [],
                players: {},
                currentPattern: 'ANY_LINE',
                maxCards: 5,
            });

            toast.success(`¡Sala ${newRoomCode} creada!`);
            navigate(`/admin?room=${newRoomCode}`);
        } catch (error) {
            console.error(error);
            toast.error('Error al crear sala');
        } finally {
            setIsCreating(false);
        }
    };

    const handleJoinRoom = async () => {
        if (!joinCode || !playerName) {
            toast.error('Ingresa código y nombre');
            return;
        }

        setIsJoining(true);
        try {
            const user = await loginAnonymously();
            if (!user) throw new Error('No se pudo autenticar');

            const code = joinCode.toUpperCase();
            const roomRef = ref(db, `partidas/${code}`);
            const snapshot = await get(roomRef);

            if (!snapshot.exists()) {
                toast.error('¡Esa sala no existe!');
                setIsJoining(false);
                return;
            }

            const roomData = snapshot.val();
            if (Date.now() - roomData.createdAt > 43200000) {
                // 12 horas
                toast.error('Esta sala ha caducado');
                setIsJoining(false);
                return;
            }

            localStorage.setItem(
                'bingo_player',
                JSON.stringify({ name: playerName, id: user.uid })
            );

            toast.success(`Uniendo a ${code}...`);
            navigate(
                `/play?room=${code}&name=${encodeURIComponent(playerName)}`
            );
        } catch (error) {
            console.error(error);
            toast.error('Error al unirse');
        } finally {
            setIsJoining(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
            <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-600/20 rounded-full blur-3xl" />
            <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-purple-600/20 rounded-full blur-3xl" />

            <div className="z-10 max-w-4xl w-full text-center space-y-12">
                <div className="space-y-4">
                    <h1 className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 drop-shadow-lg">
                        GEMINI BINGO
                    </h1>
                    <p className="text-slate-400 text-xl">
                        Multiplayer Real-time Experience
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
                    <div className="bg-slate-800/50 backdrop-blur-lg border border-slate-700 p-8 rounded-3xl hover:border-blue-500 transition-all group flex flex-col items-center">
                        <div className="bg-blue-500/20 p-4 rounded-full mb-6 group-hover:scale-110 transition-transform">
                            <MonitorPlay size={48} className="text-blue-400" />
                        </div>
                        <h2 className="text-2xl font-bold mb-4">
                            Crear Partida
                        </h2>
                        <p className="text-slate-400 mb-8 flex-1">
                            Sé el anfitrión. Genera un código, controla el
                            tablero y canta las bolas.
                        </p>
                        <button
                            onClick={handleCreateRoom}
                            disabled={isCreating}
                            className="w-full py-4 bg-blue-600 hover:bg-blue-700 rounded-xl font-bold text-lg shadow-lg shadow-blue-600/20 transition-all flex items-center justify-center gap-2"
                        >
                            {isCreating ? 'Creando...' : 'Crear Sala Nueva'}{' '}
                            <ArrowRight size={20} />
                        </button>
                    </div>

                    <div className="bg-slate-800/50 backdrop-blur-lg border border-slate-700 p-8 rounded-3xl hover:border-green-500 transition-all group flex flex-col items-center">
                        <div className="bg-green-500/20 p-4 rounded-full mb-6 group-hover:scale-110 transition-transform">
                            <Users size={48} className="text-green-400" />
                        </div>
                        <h2 className="text-2xl font-bold mb-4">
                            Unirse a Partida
                        </h2>

                        <div className="w-full space-y-3 flex-1">
                            <input
                                type="text"
                                placeholder="Tu Nombre"
                                value={playerName}
                                onChange={(e) => setPlayerName(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-center focus:border-green-500 outline-none transition-colors"
                            />
                            <input
                                type="text"
                                placeholder="CÓDIGO DE SALA (Ej: AXYZ)"
                                value={joinCode}
                                onChange={(e) =>
                                    setJoinCode(e.target.value.toUpperCase())
                                }
                                maxLength={4}
                                className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-center font-mono tracking-widest uppercase focus:border-green-500 outline-none transition-colors"
                            />
                        </div>

                        <button
                            onClick={handleJoinRoom}
                            disabled={isJoining}
                            className="w-full mt-6 py-4 bg-green-600 hover:bg-green-700 rounded-xl font-bold text-lg shadow-lg shadow-green-600/20 transition-all flex items-center justify-center gap-2"
                        >
                            {isJoining ? 'Entrando...' : 'Entrar a Jugar'}{' '}
                            <Gamepad2 size={20} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LandingPage;
