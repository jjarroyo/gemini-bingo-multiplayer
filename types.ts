export enum GameStatus {
    IDLE = 'IDLE',
    PLAYING = 'PLAYING',
    PAUSED = 'PAUSED',
    FINISHED = 'FINISHED',
}

export interface BingoNumber {
    value: number;
    letter: string; // B, I, N, G, O
}

export interface Cell {
    value: number | 'FREE';
    marked: boolean;
    row: number;
    col: number;
}

export interface BingoCard {
    id: string;
    cells: Cell[][]; // 5x5 grid
    isWinner: boolean;
    isNearWin: boolean; // 1 away from winning
    winType?: 'line' | 'blackout';
}

export interface Player {
    id: string;
    name: string;
    credits: number;
    cards: BingoCard[];
}

export type WinningPattern =
    | 'ANY_LINE'
    | 'HORIZONTAL'
    | 'VERTICAL'
    | 'DIAGONAL'
    | 'BLACKOUT';

// Events for our BroadcastChannel "Socket"
export type ChannelMessage =
    | { type: 'JOIN'; payload: { id: string; name: string } }
    | {
          type: 'SYNC_STATE';
          payload: {
              status: GameStatus;
              drawnNumbers: number[];
              players: Player[];
              lastBall: BingoNumber | null;
              currentPattern: WinningPattern;
          };
      }
    | { type: 'BALL_DRAWN'; payload: BingoNumber }
    | { type: 'CARD_PURCHASED'; payload: { playerId: string; card: BingoCard } }
    | {
          type: 'PLAYER_UPDATE';
          payload: { playerId: string; cards: BingoCard[] };
      } // Includes marked updates
    | { type: 'GAME_OVER'; payload: { winnerName: string } }
    | { type: 'ADMIN_RESET'; payload: null };
