import React from 'react';
import { BingoNumber } from '../types';
import { BALL_COLORS } from '../constants';

interface BallProps {
  number: BingoNumber;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  animate?: boolean;
}

const Ball: React.FC<BallProps> = ({ number, size = 'md', animate = false }) => {
  const colorClass = BALL_COLORS[number.letter] || 'bg-gray-500';
  
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-12 h-12 text-base',
    lg: 'w-16 h-16 text-xl',
    xl: 'w-32 h-32 text-5xl font-bold shadow-2xl'
  };

  return (
    <div className={`
      rounded-full flex flex-col items-center justify-center text-white font-bold shadow-lg border-2 border-white/20
      ${colorClass} ${sizeClasses[size]}
      ${animate ? 'ball-animation' : ''}
    `}>
      <span className="opacity-80 text-[0.6em] leading-none">{number.letter}</span>
      <span className="leading-none">{number.value}</span>
    </div>
  );
};

export default Ball;