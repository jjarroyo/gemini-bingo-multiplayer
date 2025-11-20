import { BingoNumber } from "./types";

export const CHANNEL_NAME = 'gemini_bingo_channel';

export const BALL_COLORS: Record<string, string> = {
  B: 'bg-red-500',
  I: 'bg-blue-500',
  N: 'bg-green-500',
  G: 'bg-yellow-500',
  O: 'bg-purple-500',
};

export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'];

export const RANGES = {
  B: { min: 1, max: 15 },
  I: { min: 16, max: 30 },
  N: { min: 31, max: 45 },
  G: { min: 46, max: 60 },
  O: { min: 61, max: 75 },
};

export const getLetterForNumber = (num: number): string => {
  if (num <= 15) return 'B';
  if (num <= 30) return 'I';
  if (num <= 45) return 'N';
  if (num <= 60) return 'G';
  return 'O';
};

export const INITIAL_CREDITS = 500;
export const CARD_PRICE = 50;
