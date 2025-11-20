import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { getLetterForNumber, BALL_COLORS } from '../constants';
import { GameStatus, Player, BingoNumber, WinningPattern } from '../types';
import Ball from '../components/Ball';
import {
    Play,
    Pause,
    RotateCcw,
    Trophy,
    MonitorPlay,
    Share2,
    Activity,
    Trash2,
} from 'lucide-react';
import {
    db,
    ref,
    update,
    onValue,
    loginAnonymously,
    remove,
} from '../services/firebase';
import toast from 'react-hot-toast';
import confetti from 'canvas-confetti';

// Panel de administración: controla y monitorea la sala de bingo.
const AdminPanel: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const roomCode = searchParams.get('room');
    const [status, setStatus] = useState<GameStatus>(GameStatus.IDLE);
    const [drawnNumbers, setDrawnNumbers] = useState<number[]>([]);
    const [players, setPlayers] = useState<Player[]>([]);
    const [lastBall, setLastBall] = useState<BingoNumber | null>(null);
    const [autoPlayInterval, setAutoPlayInterval] = useState<number>(3000);
    const [winner, setWinner] = useState<string | null>(null);
    const [winningPattern, setWinningPattern] =
        useState<WinningPattern>('ANY_LINE');
    const [progress, setProgress] = useState(0);
    const [isConnected, setIsConnected] = useState(false);
    const [maxCards, setMaxCards] = useState<number>(5);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const drawnNumbersRef = useRef(drawnNumbers);
    const statusRef = useRef(status);

    // Sincroniza referencias de drawnNumbers y status.
    useEffect(() => {
        drawnNumbersRef.current = drawnNumbers;
        statusRef.current = status;
    }, [drawnNumbers, status]);

    // Conecta y sincroniza el estado de la sala con Firebase.
    useEffect(() => {
        if (!roomCode) {
            toast.error('Falta el código de sala');
            navigate('/');
            return;
        }
        const connectToRoom = async () => {
            await loginAnonymously();
            const roomRef = ref(db, `partidas/${roomCode}`);
            const unsubscribe = onValue(roomRef, (snapshot) => {
                const data = snapshot.val();
                setIsConnected(true);
                if (!data) {
                    toast.error('Sala no encontrada en la nube');
                    return;
                }
                if (data.status) setStatus(data.status);
                const numbers = data.drawnNumbers
                    ? Array.isArray(data.drawnNumbers)
                        ? data.drawnNumbers
                        : Object.values(data.drawnNumbers)
                    : [];
                setDrawnNumbers(numbers as number[]);
                if (data.lastBall) setLastBall(data.lastBall);
                else setLastBall(null);
                if (data.currentPattern) setWinningPattern(data.currentPattern);
                if (data.maxCards) setMaxCards(data.maxCards);
                if (data.players) {
                    const playersArray = Object.values(
                        data.players
                    ) as Player[];
                    setPlayers(playersArray);
                    const winnerPlayer = playersArray.find(
                        (p) => p.cards && p.cards.some((c) => c.isWinner)
                    );
                    if (
                        winnerPlayer &&
                        statusRef.current === GameStatus.PLAYING
                    ) {
                        handleWin(winnerPlayer.name);
                    }
                } else {
                    setPlayers([]);
                }
            });
            return unsubscribe;
        };
        let unsub: (() => void) | undefined;
        connectToRoom().then((fn) => (unsub = fn));
        return () => {
            if (unsub) unsub();
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [roomCode, navigate]);

    // Sortea una nueva bola y la escribe en Firebase.
    const drawBall = async () => {
        if (!roomCode) return;
        if (drawnNumbersRef.current.length >= 75) return;
        let num: number;
        do {
            num = Math.floor(Math.random() * 75) + 1;
        } while (drawnNumbersRef.current.includes(num));
        const newDrawn = [...drawnNumbersRef.current, num];
        const newBall: BingoNumber = {
            value: num,
            letter: getLetterForNumber(num),
        };
        const utterance = new SpeechSynthesisUtterance(
            `${newBall.letter}... ${newBall.value}`
        );
        window.speechSynthesis.speak(utterance);
        try {
            await update(ref(db, `partidas/${roomCode}`), {
                drawnNumbers: newDrawn,
                lastBall: newBall,
            });
        } catch (error) {
            console.error('Error al escribir en Firebase:', error);
            toast.error('Error de conexión al sortear');
        }
    };

    // Inicia el juego cambiando el estado a PLAYING.
    const startGame = async () => {
        if (players.length === 0) {
            toast.error('No hay jugadores conectados.', { icon: '👥' });
            return;
        }
        await update(ref(db, `partidas/${roomCode}`), {
            status: GameStatus.PLAYING,
        });
    };

    // Pausa el juego y detiene el sorteo automático.
    const stopGame = async () => {
        await update(ref(db, `partidas/${roomCode}`), {
            status: GameStatus.PAUSED,
        });
        if (timerRef.current) clearInterval(timerRef.current);
    };

    // Reinicia la partida, limpia bolas y ganador, mantiene cartones.
    const resetGame = async () => {
        if (
            !confirm(
                '¿Reiniciar juego para nueva ronda? Se borrarán los números y el ganador, pero los jugadores MANTIENEN sus cartones.'
            )
        )
            return;
        if (timerRef.current) clearInterval(timerRef.current);
        setWinner(null);
        const updates: any = {};
        updates[`partidas/${roomCode}/status`] = GameStatus.IDLE;
        updates[`partidas/${roomCode}/drawnNumbers`] = null;
        updates[`partidas/${roomCode}/lastBall`] = null;
        updates[`partidas/${roomCode}/winner`] = null;
        players.forEach((p) => {
            if (p.cards && p.cards.length > 0) {
                const cleanCards = p.cards.map((card) => ({
                    ...card,
                    isWinner: false,
                    isNearWin: false,
                    winType: null,
                    cells: card.cells.map((row) =>
                        row.map((cell) => ({
                            ...cell,
                            marked: cell.value === 'FREE',
                        }))
                    ),
                }));
                updates[`partidas/${roomCode}/players/${p.id}/cards`] =
                    cleanCards;
            }
        });
        await update(ref(db), updates);
        toast.success('¡Mesa limpia! Cartones listos para nueva ronda.');
    };

    // Marca el ganador, finaliza el juego y lanza confetti.
    const handleWin = async (winnerName: string) => {
        if (winner) return;
        setWinner(winnerName);
        await update(ref(db, `partidas/${roomCode}`), {
            status: GameStatus.FINISHED,
            winner: winnerName,
        });
        const utterance = new SpeechSynthesisUtterance(
            `¡Tenemos ganador! ${winnerName}!`
        );
        window.speechSynthesis.speak(utterance);
        toast.success(`🏆 ${winnerName} ha ganado!`);
        confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
        });
    };

    // Cambia el patrón de victoria y lo actualiza en Firebase.
    const changePattern = async (newPattern: WinningPattern) => {
        setWinningPattern(newPattern);
        if (roomCode) {
            await update(ref(db, `partidas/${roomCode}`), {
                currentPattern: newPattern,
            });
        }
    };

    // Cambia el máximo de cartones por jugador y lo actualiza en Firebase.
    const changeMaxCards = async (val: number) => {
        const num = Math.max(1, Math.min(50, val));
        setMaxCards(num);
        if (roomCode)
            await update(ref(db, `partidas/${roomCode}`), { maxCards: num });
    };

    // Copia el código de la sala al portapapeles.
    const copyCode = () => {
        if (!roomCode) return;
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard
                .writeText(roomCode)
                .then(() => toast.success('Copiado'));
        } else {
            toast(`Sala: ${roomCode}`, { icon: '✍️' });
        }
    };

    // Efecto visual y sorteo automático de bolas durante el juego.
    useEffect(() => {
        let animationFrameId: number;
        if (status === GameStatus.PLAYING) {
            setProgress(100);
            const startTime = Date.now();
            const duration = autoPlayInterval;
            const animate = () => {
                const now = Date.now();
                const elapsed = now - startTime;
                const remaining = Math.max(0, duration - elapsed);
                const pct = (remaining / duration) * 100;
                setProgress(pct);
                if (remaining > 0)
                    animationFrameId = requestAnimationFrame(animate);
            };
            animationFrameId = requestAnimationFrame(animate);
            timerRef.current = setInterval(() => {
                drawBall();
            }, autoPlayInterval);
        } else {
            if (timerRef.current) clearInterval(timerRef.current);
            setProgress(0);
        }
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
            cancelAnimationFrame(animationFrameId);
        };
    }, [status, autoPlayInterval]);

    // Expulsa a un jugador de la sala.
    const kickPlayer = async (playerId: string, playerName: string) => {
        if (!confirm(`¿Seguro que quieres expulsar a ${playerName}?`)) return;
        try {
            await remove(ref(db, `partidas/${roomCode}/players/${playerId}`));
            toast.success(`${playerName} expulsado.`);
        } catch (err) {
            toast.error('Error al expulsar');
        }
    };

    return (
        <div className="flex flex-col h-full bg-slate-900 p-4 md:p-8 overflow-y-auto lg:overflow-hidden">
            <header className="flex flex-col md:flex-row justify-between items-center mb-6 bg-slate-800 p-4 rounded-2xl shadow-lg gap-4 shrink-0">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                        <MonitorPlay className="text-blue-400" /> Admin Control
                        <span
                            className={`text-xs px-2 py-1 rounded-full ${
                                isConnected
                                    ? 'bg-green-900 text-green-400'
                                    : 'bg-red-900 text-red-400 animate-pulse'
                            }`}
                        >
                            {isConnected ? 'ONLINE' : 'CONECTANDO...'}
                        </span>
                    </h1>
                    <div
                        className="flex items-center gap-2 mt-1 cursor-pointer hover:text-blue-300 transition-colors"
                        onClick={copyCode}
                    >
                        <span className="text-slate-400 text-sm">Sala:</span>
                        <span className="font-mono font-bold text-yellow-400 text-lg tracking-widest">
                            {roomCode}
                        </span>
                        <Share2 size={14} />
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <div className="text-right">
                        <div className="text-xs text-slate-400">Jugadores</div>
                        <div className="text-xl font-bold text-green-400">
                            {players.length}
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-xs text-slate-400">Bolas</div>
                        <div className="text-xl font-bold text-blue-400">
                            {drawnNumbers.length}/75
                        </div>
                    </div>
                </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-auto lg:h-full overflow-visible lg:overflow-hidden shrink-0 pb-10 lg:pb-0">
                <div className="flex flex-col gap-6 lg:col-span-1 lg:overflow-y-auto pr-1">
                    <div className="bg-slate-800 rounded-2xl p-8 flex flex-col items-center justify-center shadow-2xl border border-slate-700 relative overflow-hidden shrink-0">
                        {lastBall ? (
                            <Ball
                                key={`${lastBall.value}-${lastBall.letter}`}
                                number={lastBall}
                                size="xl"
                                animate={true}
                            />
                        ) : (
                            <div className="w-32 h-32 rounded-full bg-slate-700 border-4 border-slate-600 flex items-center justify-center text-slate-500 font-bold">
                                READY
                            </div>
                        )}
                        <div className="mt-4 text-xl font-bold text-slate-300">
                            {status === GameStatus.PLAYING
                                ? 'Sorteando...'
                                : status}
                        </div>

                        {status === GameStatus.PLAYING && (
                            <div className="w-48 h-2 bg-slate-700 rounded-full mt-3 overflow-hidden relative">
                                <div
                                    className="absolute top-0 left-0 h-full bg-blue-500 transition-all duration-100 linear"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                        )}
                        {winner && (
                            <div className="mt-2 text-green-400 font-bold animate-bounce flex items-center gap-2">
                                <Trophy /> Ganador: {winner}
                            </div>
                        )}
                    </div>

                    <div className="bg-slate-800 rounded-2xl p-6 border border-slate-700 shrink-0">
                        <h3 className="text-sm font-bold text-slate-400 uppercase mb-4">
                            Configuración
                        </h3>
                        <div className="mb-4">
                            <label className="text-xs text-slate-400 mb-1 block">
                                Modo de Juego
                            </label>
                            <select
                                value={winningPattern}
                                onChange={(e) =>
                                    changePattern(
                                        e.target.value as WinningPattern
                                    )
                                }
                                disabled={status !== GameStatus.IDLE}
                                className="w-full bg-slate-900 text-white p-3 rounded-lg border border-slate-600 focus:border-blue-500 outline-none disabled:opacity-50"
                            >
                                <option value="ANY_LINE">
                                    Línea Normal (Cualquiera)
                                </option>
                                <option value="HORIZONTAL">
                                    Solo Horizontal
                                </option>
                                <option value="VERTICAL">Solo Vertical</option>
                                <option value="DIAGONAL">Solo Diagonal</option>
                                <option value="BLACKOUT">
                                    Apagón (Cartón Lleno)
                                </option>
                            </select>
                        </div>
                        <div className="mb-4">
                            <label className="text-xs text-slate-400 mb-1 block">
                                Máx. Cartones por Jugador
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="number"
                                    min="1"
                                    max="50"
                                    value={maxCards}
                                    onChange={(e) =>
                                        changeMaxCards(Number(e.target.value))
                                    }
                                    disabled={status !== GameStatus.IDLE}
                                    className="w-full bg-slate-900 text-white p-3 rounded-lg border border-slate-600 focus:border-blue-500 outline-none disabled:opacity-50 text-center font-bold"
                                />
                                <span className="text-xs text-slate-500">
                                    Cartones
                                </span>
                            </div>
                        </div>
                        <div className="flex gap-4 mb-6">
                            {status === GameStatus.PLAYING ? (
                                <button
                                    onClick={stopGame}
                                    className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition"
                                >
                                    <Pause size={20} /> Pausar
                                </button>
                            ) : (
                                <button
                                    onClick={startGame}
                                    disabled={status === GameStatus.FINISHED}
                                    className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition"
                                >
                                    <Play size={20} />{' '}
                                    {status === GameStatus.IDLE
                                        ? 'Iniciar'
                                        : 'Reanudar'}
                                </button>
                            )}
                            <button
                                onClick={resetGame}
                                className="bg-red-900/50 hover:bg-red-900 text-red-200 py-3 px-4 rounded-lg font-bold flex items-center justify-center transition"
                            >
                                <RotateCcw size={20} />
                            </button>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs text-slate-400">
                                Velocidad: {autoPlayInterval / 1000}s
                            </label>
                            <input
                                type="range"
                                min="1000"
                                max="10000"
                                step="500"
                                value={autoPlayInterval}
                                onChange={(e) =>
                                    setAutoPlayInterval(Number(e.target.value))
                                }
                                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                            />
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-2 bg-slate-800 rounded-2xl p-6 border border-slate-700 overflow-y-auto  h-[300px] lg:h-full scrollbar-minimal pr-2">
                    <h3 className="text-sm font-bold text-slate-400 uppercase mb-4 flex justify-between items-center sticky top-0 bg-slate-800 z-20 py-2">
                        <span>Tablero Maestro</span>
                        <span className="text-xs bg-slate-900 px-2 py-1 rounded text-slate-500">
                            Historial
                        </span>
                    </h3>
                    <div className="grid grid-cols-5 gap-2 md:gap-4 h-max">
                        {['B', 'I', 'N', 'G', 'O'].map((letter, colIndex) => (
                            <div key={letter} className="flex flex-col gap-2">
                                <div
                                    className={`font-black text-center py-2 rounded-full text-white text-lg shadow-lg ${BALL_COLORS[letter]}`}
                                >
                                    {letter}
                                </div>
                                <div className="flex flex-col gap-2 bg-slate-700/30 p-2 rounded-3xl h-full border border-slate-700/50">
                                    {Array.from({ length: 15 }, (_, i) => {
                                        const num = colIndex * 15 + i + 1;
                                        const isDrawn =
                                            drawnNumbers.includes(num);
                                        const isLast = lastBall?.value === num;
                                        const colorClass = BALL_COLORS[letter];
                                        return (
                                            <div
                                                key={num}
                                                className={`w-16 md:w-20 md:mx-auto aspect-square flex items-center justify-center rounded-full font-bold transition-all duration-500 border-2 w-full md:w-10 mx-auto text-xs md:text-base ${
                                                    isDrawn
                                                        ? isLast
                                                            ? `bg-white text-slate-900 scale-110 z-10 shadow-xl border-${colorClass.replace(
                                                                  'bg-',
                                                                  ''
                                                              )} font-black animate-bounce`
                                                            : `${colorClass} border-transparent text-white opacity-100 shadow-md`
                                                        : 'bg-slate-800 border-slate-700 text-slate-600 opacity-40'
                                                }`}
                                            >
                                                {num}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="lg:col-span-1 bg-slate-800 rounded-2xl p-6 border border-slate-700 overflow-y-auto min-h-[300px] lg:min-h-0">
                    <h3 className="text-sm font-bold text-slate-400 uppercase mb-4 sticky top-0 bg-slate-800 z-20 py-2">
                        Jugadores Activos
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                        {players.length === 0 ? (
                            <div className="text-center text-slate-500 py-10 italic">
                                Esperando jugadores...
                            </div>
                        ) : (
                            players.map((p) => (
                                <div
                                    key={p.id}
                                    className={`p-3 rounded-lg bg-slate-700 flex justify-between items-center transition-all group hover:bg-slate-600`}
                                >
                                    <div className="truncate pr-2">
                                        <div
                                            className="font-bold text-sm truncate"
                                            title={p.name}
                                        >
                                            {p.name}
                                        </div>
                                        <div className="text-xs text-slate-400">
                                            {p.cards ? p.cards.length : 0}{' '}
                                            Cartones
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {p.cards &&
                                            p.cards.some(
                                                (c) =>
                                                    c.isNearWin && !c.isWinner
                                            ) && (
                                                <span className="bg-yellow-500 text-black text-[10px] px-2 py-1 rounded-full font-bold animate-pulse">
                                                    Cerca
                                                </span>
                                            )}
                                        {p.cards &&
                                            p.cards.some((c) => c.isWinner) && (
                                                <span className="bg-green-500 text-white text-[10px] px-2 py-1 rounded-full font-bold">
                                                    WIN!
                                                </span>
                                            )}

                                        <button
                                            onClick={() =>
                                                kickPlayer(p.id, p.name)
                                            }
                                            className="p-1 text-red-400 hover:bg-red-900/50 rounded opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity"
                                            title="Expulsar jugador"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminPanel;
