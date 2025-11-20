import React from 'react';
import { BingoCard } from '../types';
import { CheckCircle, AlertCircle, Trophy, Crown } from 'lucide-react';

interface Props {
    card: BingoCard;
}

const BingoCardDisplay: React.FC<Props> = ({ card }) => {
    const isBlackout = card.winType === 'blackout';
    const isLineWin = card.winType === 'line' || (card.isWinner && !isBlackout);

    return (
        <div
            className={`
      relative bg-slate-800 rounded-xl p-4 shadow-xl border-4 transition-all duration-500
      ${
          isBlackout
              ? 'border-purple-500 scale-105 shadow-purple-500/50'
              : isLineWin
              ? 'border-green-500 scale-105 shadow-green-500/50'
              : card.isNearWin
              ? 'border-yellow-400 shadow-yellow-400/20'
              : 'border-slate-700'
      }
    `}
        >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex space-x-2 w-max">
                {isBlackout && (
                    <span className="bg-purple-600 text-white px-3 py-1 rounded-full text-sm font-bold flex items-center animate-bounce shadow-lg border border-purple-400">
                        <Crown className="w-4 h-4 mr-1" /> BLACKOUT!
                    </span>
                )}
                {!isBlackout && isLineWin && (
                    <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-bold flex items-center animate-bounce">
                        <Trophy className="w-4 h-4 mr-1" /> BINGO!
                    </span>
                )}
                {!card.isWinner && card.isNearWin && (
                    <span className="bg-yellow-500 text-slate-900 px-3 py-1 rounded-full text-sm font-bold flex items-center animate-pulse">
                        <AlertCircle className="w-4 h-4 mr-1" /> 1 TO GO!
                    </span>
                )}
            </div>

            <div className="grid grid-cols-5 gap-2 mb-2 text-center font-bold text-slate-400">
                <div>B</div>
                <div>I</div>
                <div>N</div>
                <div>G</div>
                <div>O</div>
            </div>

            <div className="grid grid-cols-5 gap-2">
                {card.cells.map((row, rIdx) => (
                    <React.Fragment key={rIdx}>
                        {row.map((cell, cIdx) => {
                            const isMarked = cell.marked;
                            const isFree = cell.value === 'FREE';

                            return (
                                <div
                                    key={`${rIdx}-${cIdx}`}
                                    className={`
                    aspect-square flex items-center justify-center rounded-lg text-lg font-bold transition-all duration-300
                    ${
                        isFree
                            ? 'bg-slate-600 text-slate-400'
                            : isMarked
                            ? isBlackout
                                ? 'bg-purple-600 text-white scale-105'
                                : isLineWin
                                ? 'bg-green-500 text-white scale-105'
                                : 'bg-blue-600 text-white'
                            : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                    }
                  `}
                                >
                                    {isFree ? (
                                        <CheckCircle className="w-6 h-6 opacity-50" />
                                    ) : (
                                        cell.value
                                    )}
                                </div>
                            );
                        })}
                    </React.Fragment>
                ))}
            </div>

            <div className="mt-2 text-center text-xs text-slate-500 font-mono">
                ID: {card.id}
            </div>
        </div>
    );
};

export default BingoCardDisplay;
