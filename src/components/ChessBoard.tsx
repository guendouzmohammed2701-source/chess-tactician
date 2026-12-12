import React, { useMemo, useState } from "react";
import {
  applyMove,
  createInitialState,
  type Color,
  type GameState,
  type Move,
  type PieceType,
} from "../moteur/chessRules";
import { chooseBestMove } from "../moteur/aiEngine";
import { evaluateState } from "../moteur/evaluator";
import { generateLegalMoves, getGameStatus } from "../moteur/moveGenerator";

const PIECE_SYMBOLS: Record<Color, Record<PieceType, string>> = {
  w: {
    k: "♔",
    q: "♕",
    r: "♖",
    b: "♗",
    n: "♘",
    p: "♙",
  },
  b: {
    k: "♚",
    q: "♛",
    r: "♜",
    b: "♝",
    n: "♞",
    p: "♟",
  },
};

interface ChessBoardProps {
  playerColor?: Color;
  aiDepth?: number;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  playerColor = "w",
  aiDepth = 3,
}) => {
  const [gameState, setGameState] = useState<GameState>(() => createInitialState());
  const [selectedSquare, setSelectedSquare] = useState<number | null>(null);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);

  const legalMoves = useMemo(() => generateLegalMoves(gameState), [gameState]);
  const gameStatus = useMemo(() => getGameStatus(gameState), [gameState]);
  const score = useMemo(() => evaluateState(gameState), [gameState]);

  const movesFromSelected = useMemo(() => {
    if (selectedSquare === null) return [];
    return legalMoves.filter((move) => move.from === selectedSquare);
  }, [legalMoves, selectedSquare]);

  const legalTargetSquares = useMemo(
    () => new Set(movesFromSelected.map((move) => move.to)),
    [movesFromSelected]
  );

  const triggerAiMoveIfNeeded = (nextState: GameState) => {
    const nextStatus = getGameStatus(nextState);
    if (nextStatus !== "playing" || nextState.turn === playerColor) {
      return;
    }

    setIsAiThinking(true);
    setTimeout(() => {
      const aiMove = chooseBestMove(nextState, aiDepth);
      if (aiMove) {
        setGameState((prev) => applyMove(prev, aiMove));
      }
      setIsAiThinking(false);
    }, 120);
  };

  const handleSquareClick = (squareIndex: number) => {
    if (isAiThinking || gameStatus !== "playing" || gameState.turn !== playerColor) {
      return;
    }

    if (selectedSquare !== null && legalTargetSquares.has(squareIndex)) {
      const chosenMove =
        movesFromSelected.find(
          (move) => move.to === squareIndex && (!move.promotion || move.promotion === "q")
        ) || movesFromSelected.find((move) => move.to === squareIndex);

      if (chosenMove) {
        const afterPlayerMove = applyMove(gameState, chosenMove);
        setGameState(afterPlayerMove);
        setSelectedSquare(null);
        triggerAiMoveIfNeeded(afterPlayerMove);
        return;
      }
    }

    const clickedPiece = gameState.board[squareIndex];
    if (clickedPiece && clickedPiece.color === playerColor) {
      setSelectedSquare(squareIndex === selectedSquare ? null : squareIndex);
    } else {
      setSelectedSquare(null);
    }
  };

  const handleReset = () => {
    setIsAiThinking(false);
    setSelectedSquare(null);
    setGameState(createInitialState());
  };

  const displayIndices = useMemo(() => {
    const indices = Array.from({ length: 64 }, (_, i) => i);
    return playerColor === "w" ? indices : [...indices].reverse();
  }, [playerColor]);

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3 p-2">
      <div className="flex items-center justify-between rounded-xl bg-slate-800 text-slate-100 px-4 py-2.5 text-sm">
        <span>
          الحالة: <strong>{gameStatus}</strong>
        </span>
        <span>
          التقييم: <strong>{score}</strong>
        </span>
        <button
          type="button"
          onClick={handleReset}
          className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-semibold text-white"
        >
          مباراة جديدة
        </button>
      </div>

      <div className="grid grid-cols-8 aspect-square w-full rounded-xl overflow-hidden border-2 border-slate-700 shadow-lg">
        {displayIndices.map((squareIndex) => {
          const row = Math.floor(squareIndex / 8);
          const col = squareIndex % 8;
          const isLight = (row + col) % 2 === 0;
          const piece = gameState.board[squareIndex];
          const isSelected = selectedSquare === squareIndex;
          const isLegalTarget = legalTargetSquares.has(squareIndex);

          let bgClass = isLight ? "bg-amber-100 text-slate-900" : "bg-emerald-700 text-slate-900";
          if (isSelected) {
            bgClass = "bg-amber-400 text-slate-950";
          } else if (isLegalTarget) {
            bgClass = isLight ? "bg-lime-200 text-slate-900" : "bg-lime-500/80 text-slate-950";
          }

          return (
            <button
              key={squareIndex}
              type="button"
              onClick={() => handleSquareClick(squareIndex)}
              className={`relative flex items-center justify-center select-none text-3xl sm:text-4xl transition-colors ${bgClass}`}
              aria-label={`square-${squareIndex}`}
            >
              {isLegalTarget && !piece && (
                <span className="h-3 w-3 rounded-full bg-slate-900/40" />
              )}
              {piece && (
                <span
                  className={
                    piece.color === "w"
                      ? "text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                      : "text-slate-950"
                  }
                >
                  {PIECE_SYMBOLS[piece.color][piece.type]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="text-center text-xs text-slate-400">
        {isAiThinking
          ? "الخصم الآلي يفكر..."
          : gameState.turn === playerColor
          ? "دورك: اختر قطعة ثم اختر خانة الهدف"
          : "بانتظار حركة الخصم"}
      </div>
    </div>
  );
};
