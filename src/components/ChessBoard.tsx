import { useEffect, useMemo, useState } from "react";
import {
  applyMove,
  createInitialState,
  squareName,
  type Color,
  type GameState,
  type PieceType,
} from "../engine/chessRules";
import { chooseBestMove } from "../engine/aiEngine";
import { evaluateBoard } from "../engine/evaluator";
import {
  generateLegalMoves,
  getGameStatus,
  type GameStatus,
} from "../engine/moveGenerator";

const PIECE_SYMBOLS: Record<Color, Record<PieceType, string>> = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" },
};

const STATUS_LABELS: Record<GameStatus, string> = {
  playing: "جارية",
  check: "كش!",
  checkmate: "كش مات",
  stalemate: "جمود (تعادل)",
  draw: "تعادل",
};

interface ChessBoardProps {
  playerColor?: Color;
  aiDepth?: number;
}

export function ChessBoard({ playerColor = "w", aiDepth = 3 }: ChessBoardProps) {
  const [gameState, setGameState] = useState<GameState>(() => createInitialState());
  const [selectedSquare, setSelectedSquare] = useState<number | null>(null);

  const legalMoves = useMemo(() => generateLegalMoves(gameState), [gameState]);
  const gameStatus = useMemo(() => getGameStatus(gameState), [gameState]);
  // التقييم من منظور الأبيض بوحدة البيدق: موجب = أفضلية للأبيض، سالب = أفضلية للأسود.
  const score = useMemo(() => evaluateBoard(gameState.board) / 100, [gameState]);

  // "check" حالة لعبة جارية، وليست نهاية.
  const isOver =
    gameStatus === "checkmate" || gameStatus === "stalemate" || gameStatus === "draw";
  const isAiTurn = !isOver && gameState.turn !== playerColor;

  // حركة الخصم الآلي: تُلغى تلقائيًا عند بدء مباراة جديدة أو إغلاق الصفحة.
  useEffect(() => {
    if (!isAiTurn) return;
    const timer = setTimeout(() => {
      const aiMove = chooseBestMove(gameState, aiDepth);
      if (aiMove) setGameState((prev) => applyMove(prev, aiMove));
    }, 150);
    return () => clearTimeout(timer);
  }, [isAiTurn, gameState, aiDepth]);

  const movesFromSelected = useMemo(() => {
    if (selectedSquare === null) return [];
    return legalMoves.filter((move) => move.from === selectedSquare);
  }, [legalMoves, selectedSquare]);

  const legalTargetSquares = useMemo(
    () => new Set(movesFromSelected.map((move) => move.to)),
    [movesFromSelected],
  );

  const handleSquareClick = (squareIndex: number) => {
    if (isAiTurn || isOver || gameState.turn !== playerColor) return;

    if (selectedSquare !== null && legalTargetSquares.has(squareIndex)) {
      // عند الترقية نختار الوزير تلقائيًا.
      const chosenMove =
        movesFromSelected.find(
          (move) => move.to === squareIndex && (!move.promotion || move.promotion === "q"),
        ) ?? movesFromSelected.find((move) => move.to === squareIndex);

      if (chosenMove) {
        setGameState(applyMove(gameState, chosenMove));
        setSelectedSquare(null);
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
    setSelectedSquare(null);
    setGameState(createInitialState());
  };

  const displayIndices = useMemo(() => {
    const indices = Array.from({ length: 64 }, (_, i) => i);
    return playerColor === "w" ? indices : indices.reverse();
  }, [playerColor]);

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3 p-2">
      <div className="flex items-center justify-between rounded-xl bg-slate-800 text-slate-100 px-4 py-2.5 text-sm">
        <span>
          الحالة: <strong>{STATUS_LABELS[gameStatus]}</strong>
        </span>
        <span>
          التقييم: <strong dir="ltr">{score > 0 ? "+" : ""}{score.toFixed(2)}</strong>
        </span>
        <button
          type="button"
          onClick={handleReset}
          className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-semibold text-white"
        >
          مباراة جديدة
        </button>
      </div>

      {/* dir="ltr" ضروري: الصفحة عربية (RTL) ولوحة الشطرنج يجب أن تبقى من a إلى h */}
      <div
        dir="ltr"
        className="grid grid-cols-8 grid-rows-8 aspect-square w-full rounded-xl overflow-hidden border-2 border-slate-700 shadow-lg"
      >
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
              className={`relative flex min-h-0 min-w-0 items-center justify-center select-none text-3xl sm:text-4xl leading-none transition-colors ${bgClass}`}
              aria-label={squareName(squareIndex)}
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
        {isOver
          ? "انتهت المباراة"
          : isAiTurn
            ? "الخصم الآلي يفكر..."
            : "دورك: اختر قطعة ثم اختر خانة الهدف"}
      </div>
    </div>
  );
}
