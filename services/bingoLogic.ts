import { BingoCard, Cell, WinningPattern } from '../types';
import { RANGES } from '../constants';

const generateRandomNumber = (
    min: number,
    max: number,
    exclude: number[]
): number => {
    let num = Math.floor(Math.random() * (max - min + 1)) + min;
    while (exclude.includes(num)) {
        num = Math.floor(Math.random() * (max - min + 1)) + min;
    }
    return num;
};

export const generateCard = (): BingoCard => {
    const card: Cell[][] = [];
    const id = Math.random().toString(36).substr(2, 9);

    const cols: number[][] = [[], [], [], [], []];

    (['B', 'I', 'N', 'G', 'O'] as const).forEach((letter, colIndex) => {
        const { min, max } = RANGES[letter];
        for (let i = 0; i < 5; i++) {
            const num = generateRandomNumber(min, max, cols[colIndex]);
            cols[colIndex].push(num);
        }
    });

    for (let r = 0; r < 5; r++) {
        const row: Cell[] = [];
        for (let c = 0; c < 5; c++) {
            let val: number | 'FREE' = cols[c][r];
            let marked = false;

            if (r === 2 && c === 2) {
                val = 'FREE';
                marked = true;
            }

            row.push({
                value: val,
                marked,
                row: r,
                col: c,
            });
        }
        card.push(row);
    }

    return { id, cells: card, isWinner: false, isNearWin: false };
};

export const checkCardStatus = (
    card: BingoCard,
    drawnNumbers: Set<number>,
    targetPattern: WinningPattern = 'ANY_LINE'
): {
    isWinner: boolean;
    isNearWin: boolean;
    winType?: 'line' | 'blackout';
    updatedCells: Cell[][];
} => {
    const newCells = card.cells.map((row) =>
        row.map((cell) => {
            if (cell.value === 'FREE') return { ...cell, marked: true };
            if (
                typeof cell.value === 'number' &&
                drawnNumbers.has(cell.value)
            ) {
                return { ...cell, marked: true };
            }
            return cell;
        })
    );

    let isWinner = false;
    let isNearWin = false;
    let winType: 'line' | 'blackout' | undefined = undefined;

    const checkLine = (cells: Cell[]) => {
        const markedCount = cells.filter((c) => c.marked).length;
        if (markedCount === 5) {
            isWinner = true;
            if (!winType) winType = 'line';
        }
        if (markedCount === 4) isNearWin = true;
    };

    const checkRows =
        targetPattern === 'ANY_LINE' || targetPattern === 'HORIZONTAL';
    const checkCols =
        targetPattern === 'ANY_LINE' || targetPattern === 'VERTICAL';
    const checkDiags =
        targetPattern === 'ANY_LINE' || targetPattern === 'DIAGONAL';
    const checkBlackout = targetPattern === 'BLACKOUT';

    if (checkRows) {
        for (let r = 0; r < 5; r++) checkLine(newCells[r]);
    }

    if (checkCols) {
        for (let c = 0; c < 5; c++) {
            const colCells = newCells.map((row) => row[c]);
            checkLine(colCells);
        }
    }

    if (checkDiags) {
        const d1 = [
            newCells[0][0],
            newCells[1][1],
            newCells[2][2],
            newCells[3][3],
            newCells[4][4],
        ];
        const d2 = [
            newCells[0][4],
            newCells[1][3],
            newCells[2][2],
            newCells[3][1],
            newCells[4][0],
        ];
        checkLine(d1);
        checkLine(d2);
    }

    const allCells = newCells.flat();
    const markedCount = allCells.filter((c) => c.marked).length;

    if (markedCount === 25) {
        isWinner = true;
        winType = 'blackout';
    } else if (checkBlackout && winType === 'line') {
        isWinner = false;
        winType = undefined;
    }

    return {
        isWinner,
        isNearWin: !isWinner && isNearWin,
        winType,
        updatedCells: newCells,
    };
};
