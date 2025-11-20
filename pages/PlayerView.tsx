import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { INITIAL_CREDITS, CARD_PRICE } from '../constants';
import {
    GameStatus,
    Player,
    BingoNumber,
    BingoCard,
    WinningPattern,
} from '../types';
import { generateCard, checkCardStatus } from '../services/bingoLogic';
import Ball from '../components/Ball';
import BingoCardDisplay from '../components/BingoCardDisplay';
import {
    Trophy,
    ShoppingCart,
    Coins,
    Volume2,
    VolumeX,
    RefreshCcw,
    Trash2,
    Layers,
    ArrowLeft,
    Activity,
    Ban,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
    db,
    ref,
    onValue,
    update,
    get,
    set,
    loginAnonymously,
} from '../services/firebase';
import confetti from 'canvas-confetti';

// Vista principal del jugador, gestiona estado y lógica de la sala.
const PlayerView: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [maxCards, setMaxCards] = useState<number>(5);
    const roomCode = searchParams.get('room');
    const playerNameParam = searchParams.get('name');
    const [userId, setUserId] = useState<string | null>(null);
    const [player, setPlayer] = useState<Player>({
        id: 'temp',
        name: playerNameParam || 'Jugador',
        credits: INITIAL_CREDITS,
        cards: [],
    });
    const [gameStatus, setGameStatus] = useState<GameStatus>(GameStatus.IDLE);
    const [lastBall, setLastBall] = useState<BingoNumber | null>(null);
    const [drawnNumbers, setDrawnNumbers] = useState<Set<number>>(new Set());
    const [targetPattern, setTargetPattern] =
        useState<WinningPattern>('ANY_LINE');
    const [winnerName, setWinnerName] = useState<string | null>(null);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [showResetModal, setShowResetModal] = useState(false);
    const [isKicked, setIsKicked] = useState(false);
    const [hasJoinedOnce, setHasJoinedOnce] = useState(false);
    const prevStatusRef = useRef<GameStatus>(GameStatus.IDLE);

    // Inicializa y autentica al jugador al entrar a la sala.
    useEffect(() => {
        if (!roomCode || !playerNameParam) {
            toast.error('Falta información de la sala');
            return;
        }
        // Login anónimo y registro/recuperación del jugador en Firebase.
        const initPlayer = async () => {
            try {
                const user = await loginAnonymously();
                if (!user) throw new Error('Usuario nulo');
                setUserId(user.uid);
                const playerRef = ref(
                    db,
                    `partidas/${roomCode}/players/${user.uid}`
                );
                const snapshot = await get(playerRef);
                if (!snapshot.exists()) {
                    const newPlayer: Player = {
                        id: user.uid,
                        name: playerNameParam,
                        credits: INITIAL_CREDITS,
                        cards: [],
                    };
                    await set(playerRef, newPlayer);
                    setPlayer(newPlayer);
                    setHasJoinedOnce(true);
                    toast.success(`¡Hola ${playerNameParam}!`);
                } else {
                    setPlayer(snapshot.val());
                    setHasJoinedOnce(true);
                    toast.success(`¡Regresaste ${snapshot.val().name}!`);
                }
            } catch (e) {
                console.error(e);
                toast.error('Error de autenticación');
            }
        };
        initPlayer();
    }, [roomCode, playerNameParam]);

    // Sincroniza el estado global de la sala y escucha cambios en Firebase.
    useEffect(() => {
        if (!roomCode || !userId || isKicked) return;
        const roomRef = ref(db, `partidas/${roomCode}`);
        const unsubscribe = onValue(
            roomRef,
            (snapshot) => {
                const data = snapshot.val();
                if (!data) {
                    toast('🟡 Sala vacía o incorrecta', { id: 'status-check' });
                    return;
                }
                if (data.status === 'PLAYING' && gameStatus === 'IDLE') {
                    toast.success('¡Juego iniciado!', { id: 'game-start' });
                }
                try {
                    setGameStatus(data.status || GameStatus.IDLE);
                    const numbers = data.drawnNumbers
                        ? Array.isArray(data.drawnNumbers)
                            ? data.drawnNumbers
                            : Object.values(data.drawnNumbers)
                        : [];
                    setDrawnNumbers(new Set(numbers as number[]));
                    if (data.lastBall?.value !== lastBall?.value) {
                        playSound('ball');
                    }
                    setLastBall(data.lastBall || null);
                    if (data.currentPattern)
                        setTargetPattern(data.currentPattern);
                    if (data.winner) setWinnerName(data.winner);
                    else setWinnerName(null);
                    if (data.maxCards) setMaxCards(data.maxCards);
                    if (
                        prevStatusRef.current !== GameStatus.IDLE &&
                        data.status === GameStatus.IDLE
                    ) {
                        toast(
                            '🔄 ¡Nueva partida iniciada! Tus cartones se han limpiado.',
                            {
                                duration: 5000,
                                style: { background: '#3b82f6', color: '#fff' },
                            }
                        );
                    }
                    prevStatusRef.current = data.status;
                } catch (err) {
                    console.error('Error procesando datos:', err);
                }
            },
            (error) => {
                console.error('Error Firebase:', error);
                toast.error(`🔴 Error: ${error.message}`);
            }
        );
        return () => unsubscribe();
    }, [roomCode, userId, isKicked]);

    // Sincroniza los datos del propio jugador y detecta si fue expulsado.
    useEffect(() => {
        if (!roomCode || !userId) return;
        const myPlayerRef = ref(db, `partidas/${roomCode}/players/${userId}`);
        return onValue(myPlayerRef, (snapshot) => {
            const data = snapshot.val();
            if (data) {
                setPlayer((prev) => ({ ...prev, ...data }));
                setHasJoinedOnce(true);
            } else {
                if (hasJoinedOnce) {
                    setIsKicked(true);
                }
            }
        });
    }, [roomCode, userId, hasJoinedOnce]);

    // Verifica automáticamente el estado de los cartones y actualiza si hay cambios.
    useEffect(() => {
        if (
            !userId ||
            !roomCode ||
            !player.cards ||
            player.cards.length === 0 ||
            isKicked
        )
            return;
        let needsUpdate = false;
        let hasWinLocal = false;
        let hasNearWinLocal = false;
        const updatedCards = player.cards.map((card) => {
            const { isWinner, isNearWin, winType, updatedCells } =
                checkCardStatus(card, drawnNumbers, targetPattern);
            const hasChanged =
                card.isWinner !== isWinner ||
                card.isNearWin !== isNearWin ||
                card.winType !== winType ||
                JSON.stringify(card.cells) !== JSON.stringify(updatedCells);
            if (isWinner && !card.isWinner) hasWinLocal = true;
            if (isNearWin && !card.isNearWin) hasNearWinLocal = true;
            if (hasChanged) {
                needsUpdate = true;
                return {
                    ...card,
                    cells: updatedCells,
                    isWinner,
                    isNearWin,
                    winType: winType || (null as any),
                };
            }
            return card;
        });
        if (needsUpdate) {
            update(ref(db, `partidas/${roomCode}/players/${userId}`), {
                cards: updatedCards,
            }).catch((err) => console.error('Error guardando cartones:', err));
            if (hasWinLocal) {
                playSound('win');
                confetti({
                    particleCount: 150,
                    spread: 70,
                    origin: { y: 0.6 },
                });
                toast('🦄 ¡BINGO! ¡GANASTE!', { icon: '👑', duration: 5000 });
            } else if (hasNearWinLocal) {
                playSound('close');
            }
        }
    }, [drawnNumbers, targetPattern, player.cards, userId, roomCode, isKicked]);

    // Reproduce sonidos según el tipo de evento si el sonido está habilitado.
    const playSound = (type: 'ball' | 'win' | 'close' | 'buy') => {
        if (!soundEnabled) return;
        if (type === 'buy') {
        }
    };

    // Permite al jugador comprar un nuevo cartón si cumple las condiciones.
    const buyCard = async () => {
        if (isKicked) return;
        if (player.cards.length >= maxCards) {
            toast.error(`¡Límite alcanzado! Máximo ${maxCards} cartones.`);
            return;
        }
        if (player.credits < CARD_PRICE) {
            toast.error('Créditos insuficientes');
            return;
        }
        if (gameStatus !== GameStatus.IDLE) {
            toast.error('Espera a la siguiente ronda');
            return;
        }
        if (!userId || !roomCode) return;
        const currentCards = player.cards || [];
        if (currentCards.length >= maxCards) {
            toast.error(`¡Límite alcanzado! Máximo ${maxCards} cartones.`);
            return;
        }
        const newCard = generateCard();
        const newCredits = player.credits - CARD_PRICE;
        const newCards = [...(player.cards || []), newCard];
        await update(ref(db, `partidas/${roomCode}/players/${userId}`), {
            credits: newCredits,
            cards: newCards,
        });
        toast.success('¡Cartón comprado!');
    };

    // Elimina todos los cartones del jugador y muestra notificación.
    const handleClearCards = async () => {
        if (!userId || !roomCode || isKicked) return;
        await update(ref(db, `partidas/${roomCode}/players/${userId}`), {
            cards: [],
        });
        setShowResetModal(false);
        toast('Cartones borrados');
    };

    // Conserva solo el primer cartón del jugador y lo reinicia.
    const handleKeepOneCard = async () => {
        if (!userId || !roomCode || player.cards.length === 0 || isKicked) {
            setShowResetModal(false);
            return;
        }
        const cardToKeep = player.cards[0];
        const resetCells = cardToKeep.cells.map((row) =>
            row.map((cell) => ({ ...cell, marked: cell.value === 'FREE' }))
        );
        const resetCard: BingoCard = {
            ...cardToKeep,
            cells: resetCells,
            isWinner: false,
            isNearWin: false,
            winType: null as any,
        };
        await update(ref(db, `partidas/${roomCode}/players/${userId}`), {
            cards: [resetCard],
        });
        setShowResetModal(false);
        toast.success('¡Cartón guardado!');
    };

    if (isKicked) {
        return (
            <div className="h-full w-full flex flex-col items-center justify-center bg-slate-900 p-8 text-center animate-fade-in">
                <div className="bg-red-900/20 p-6 rounded-full mb-6 animate-bounce">
                    <Ban className="w-24 h-24 text-red-500" />
                </div>
                <h1 className="text-4xl font-black text-white mb-4">
                    ¡Has sido expulsado!
                </h1>
                <p className="text-slate-400 text-lg mb-8 max-w-md">
                    El administrador te ha eliminado de la sala. Ya no puedes
                    participar en esta partida.
                </p>
                <button
                    onClick={() => navigate('/')}
                    className="bg-slate-700 hover:bg-slate-600 text-white px-8 py-4 rounded-xl font-bold flex items-center gap-2 transition-all hover:scale-105"
                >
                    <ArrowLeft size={20} /> Regresar al Inicio
                </button>
            </div>
        );
    }
    return (
        <div className="h-full flex flex-col bg-slate-900 overflow-hidden relative">
            <div className="bg-slate-800 p-4 flex justify-between items-center shadow-lg z-10">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate('/')}
                        className="text-slate-400 hover:text-white"
                    >
                        <ArrowLeft />
                    </button>
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-400 to-blue-600 flex items-center justify-center font-bold text-lg">
                        {player.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex flex-col">
                        <span className="font-bold text-white">
                            {player.name}
                        </span>
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                            <Coins className="w-3 h-3 text-yellow-400" />{' '}
                            {player.credits}
                        </span>
                    </div>
                </div>
                <div className="absolute left-1/2 -translate-x-1/2 top-4 pointer-events-none">
                    {lastBall && (
                        <div className="animate-bounce">
                            <Ball number={lastBall} size="md" />
                        </div>
                    )}
                </div>
                <div className="flex gap-2">
                    <div
                        className={`p-2 rounded-full ${
                            userId
                                ? 'bg-green-900/50 text-green-400'
                                : 'bg-red-900/50 text-red-400'
                        }`}
                    >
                        <Activity
                            size={20}
                            className={userId ? 'animate-pulse' : ''}
                        />
                    </div>
                    <button
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className="p-2 bg-slate-700 rounded-full hover:bg-slate-600 transition"
                    >
                        {soundEnabled ? (
                            <Volume2 className="w-5 h-5 text-green-400" />
                        ) : (
                            <VolumeX className="w-5 h-5 text-red-400" />
                        )}
                    </button>
                </div>
            </div>

            <div className="bg-slate-900/95 border-b border-slate-800 p-2 flex justify-between items-center px-4 text-xs md:text-sm">
                <div>
                    {gameStatus === GameStatus.IDLE && (
                        <span className="text-yellow-400 font-bold animate-pulse">
                            ¡Esperando inicio! Compra cartones
                        </span>
                    )}
                    {gameStatus === GameStatus.PLAYING && (
                        <span className="text-green-400 font-bold">
                            ¡Juego en curso! ({drawnNumbers.size} bolas)
                        </span>
                    )}
                    {gameStatus === GameStatus.FINISHED && (
                        <span className="text-blue-400 font-bold">
                            Juego Terminado
                        </span>
                    )}
                    {gameStatus === GameStatus.PAUSED && (
                        <span className="text-orange-400 font-bold">
                            Pausado
                        </span>
                    )}
                </div>
                <div className="flex gap-2">
                    <div className="font-mono bg-slate-800 px-2 py-1 rounded border border-slate-700 text-slate-300">
                        MODO:{' '}
                        <span className="text-yellow-400 font-bold">
                            {targetPattern}
                        </span>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
                {!player.cards || player.cards.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500 animate-fade-in">
                        <ShoppingCart className="w-16 h-16 mb-4 opacity-20" />
                        <p className="text-lg mb-4">No tienes cartones.</p>
                        <button
                            onClick={buyCard}
                            disabled={
                                gameStatus !== GameStatus.IDLE ||
                                player.cards.length >= maxCards
                            }
                            className="bg-green-600 hover:bg-green-700 disabled:bg-slate-700 disabled:text-slate-500 text-white px-8 py-3 rounded-full font-bold shadow-lg transition-all flex items-center gap-2 active:scale-95"
                        >
                            Comprar Cartón ({CARD_PRICE})
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 justify-items-center pb-20">
                        {player.cards.map((card) => (
                            <div
                                key={card.id}
                                className="transform transition hover:scale-[1.02]"
                            >
                                <BingoCardDisplay card={card} />
                            </div>
                        ))}
                        {gameStatus === GameStatus.IDLE && (
                            <div className="col-span-full flex flex-col items-center w-full">
                                {/* 👇 BOTÓN COMPRA CONTROLADO */}
                                <button
                                    onClick={buyCard}
                                    // Se deshabilita visualmente si llegó al límite
                                    disabled={player.cards.length >= maxCards}
                                    className={`
                        aspect-[4/5] w-full max-w-[300px] border-2 border-dashed rounded-xl flex flex-col items-center justify-center transition-all group mb-4
                        ${
                            player.cards.length >= maxCards
                                ? 'bg-slate-900 border-slate-800 opacity-50 cursor-not-allowed'
                                : 'bg-slate-800/50 border-slate-700 hover:bg-slate-800 hover:border-green-500'
                        }
                     `}
                                >
                                    {player.cards.length >= maxCards ? (
                                        <>
                                            <div className="w-12 h-12 rounded-full bg-red-900/50 flex items-center justify-center mb-2 text-red-500">
                                                <span className="text-2xl font-bold">
                                                    X
                                                </span>
                                            </div>
                                            <span className="font-bold text-red-500">
                                                Máximo Alcanzado
                                            </span>
                                            <span className="text-xs text-slate-500 mt-1">
                                                {maxCards} / {maxCards}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <div className="w-12 h-12 rounded-full bg-slate-700 flex items-center justify-center mb-2 group-hover:bg-green-500 group-hover:text-white transition-colors">
                                                <span className="text-2xl font-bold">
                                                    +
                                                </span>
                                            </div>
                                            <span className="font-bold text-slate-400 group-hover:text-green-400">
                                                Comprar Otro
                                            </span>
                                            <span className="text-xs text-slate-500 mt-1">
                                                {CARD_PRICE} créditos
                                            </span>
                                            <span className="text-[10px] text-slate-600 mt-2">
                                                Límite: {player.cards.length}/
                                                {maxCards}
                                            </span>
                                        </>
                                    )}
                                </button>

                                {/* Botón Descartar */}
                                {player.cards.length > 0 && (
                                    <button
                                        onClick={() => {
                                            if (
                                                confirm(
                                                    '¿Borrar tus cartones actuales?'
                                                )
                                            )
                                                handleClearCards();
                                        }}
                                        className="px-4 py-2 bg-red-900/30 text-red-400 border border-red-900/50 rounded-lg hover:bg-red-900/50 transition flex items-center gap-2"
                                    >
                                        <Trash2 size={16} /> Descartar mis
                                        cartones
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {winnerName && (
                <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-50 animate-fade-in backdrop-blur-sm">
                    <Trophy className="w-32 h-32 text-yellow-400 mb-6 animate-bounce" />
                    <h2 className="text-4xl font-bold text-white mb-2">
                        ¡BINGO!
                    </h2>
                    <p className="text-2xl text-slate-300">
                        Ganador:{' '}
                        <span className="text-yellow-400 font-bold">
                            {winnerName}
                        </span>
                    </p>
                    <button
                        onClick={() => setWinnerName(null)}
                        className="mt-8 px-8 py-3 bg-white text-slate-900 rounded-full font-bold hover:bg-slate-200 transition"
                    >
                        Cerrar
                    </button>
                </div>
            )}

            {showResetModal && (
                <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-50 p-4 animate-fade-in backdrop-blur-sm">
                    <div className="bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-600 max-w-md w-full text-center">
                        <RefreshCcw className="w-16 h-16 text-blue-400 mx-auto mb-4" />
                        <h2 className="text-2xl font-bold text-white mb-2">
                            ¡Nueva Partida!
                        </h2>
                        <div className="flex flex-col gap-4 mt-6">
                            <button
                                onClick={handleKeepOneCard}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-xl font-bold flex items-center justify-center gap-3"
                            >
                                <Layers className="w-5 h-5" /> Mantener un
                                cartón
                            </button>
                            <button
                                onClick={handleClearCards}
                                className="w-full bg-slate-700 hover:bg-slate-600 text-slate-200 p-4 rounded-xl font-bold flex items-center justify-center gap-3"
                            >
                                <Trash2 className="w-5 h-5" /> Limpiar todo
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlayerView;
