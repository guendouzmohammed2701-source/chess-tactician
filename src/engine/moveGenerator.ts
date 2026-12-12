// توليد الحركات القانونية وتحديد حالة اللعبة.

import {
  DIAGONALS,
  KING_STEPS,
  KNIGHT_STEPS,
  STRAIGHTS,
  applyMove,
  fileOf,
  inBounds,
  isInCheck,
  isInsufficientMaterial,
  isSquareAttacked,
  opposite,
  rankOf,
  squareName,
  toSquare,
} from "./chessRules";
import type { GameState, Move, PieceType, PromotionType, Square } from "./chessRules";

const PROMOTIONS: PromotionType[] = ["q", "r", "b", "n"];

function generatePseudoLegalMoves(state: GameState): Move[] {
  const { board, turn } = state;
  const moves: Move[] = [];

  const add = (from: Square, to: Square, piece: PieceType): void => {
    const target = board[to];
    moves.push({ from, to, piece, captured: target ? target.type : undefined });
  };

  for (let from = 0; from < 64; from++) {
    const p = board[from];
    if (!p || p.color !== turn) continue;
    const f = fileOf(from);
    const r = rankOf(from);

    if (p.type === "p") {
      const dir = turn === "w" ? -1 : 1;
      const startRank = turn === "w" ? 6 : 1;
      const lastRank = turn === "w" ? 0 : 7;

      const pushPawn = (to: Square, captured: PieceType | undefined, flag?: Move["flag"]): void => {
        if (rankOf(to) === lastRank) {
          for (const promotion of PROMOTIONS) {
            moves.push({ from, to, piece: "p", captured, promotion });
          }
        } else {
          moves.push({ from, to, piece: "p", captured, flag });
        }
      };

      // تقدم خطوة وخطوتين
      if (inBounds(f, r + dir) && !board[toSquare(f, r + dir)]) {
        pushPawn(toSquare(f, r + dir), undefined);
        if (r === startRank && !board[toSquare(f, r + 2 * dir)]) {
          moves.push({
            from,
            to: toSquare(f, r + 2 * dir),
            piece: "p",
            flag: "double-push",
          });
        }
      }

      // الأسر والأسر بالمرور
      for (const df of [-1, 1]) {
        if (!inBounds(f + df, r + dir)) continue;
        const to = toSquare(f + df, r + dir);
        const target = board[to];
        if (target && target.color !== turn) {
          pushPawn(to, target.type);
        } else if (!target && state.enPassant === to) {
          moves.push({ from, to, piece: "p", captured: "p", flag: "en-passant" });
        }
      }
      continue;
    }

    if (p.type === "n" || p.type === "k") {
      const steps = p.type === "n" ? KNIGHT_STEPS : KING_STEPS;
      for (const [df, dr] of steps) {
        if (!inBounds(f + df, r + dr)) continue;
        const to = toSquare(f + df, r + dr);
        const target = board[to];
        if (!target || target.color !== turn) add(from, to, p.type);
      }
      continue;
    }

    const dirs =
      p.type === "b" ? DIAGONALS : p.type === "r" ? STRAIGHTS : [...DIAGONALS, ...STRAIGHTS];
    for (const [df, dr] of dirs) {
      let cf = f + df;
      let cr = r + dr;
      while (inBounds(cf, cr)) {
        const to = toSquare(cf, cr);
        const target = board[to];
        if (!target) {
          add(from, to, p.type);
        } else {
          if (target.color !== turn) add(from, to, p.type);
          break;
        }
        cf += df;
        cr += dr;
      }
    }
  }

  // التبييت
  const enemy = opposite(turn);
  const home = turn === "w" ? 60 : 4;
  const king = board[home];
  if (king && king.type === "k" && king.color === turn && !isSquareAttacked(board, home, enemy)) {
    const canK = turn === "w" ? state.castling.wK : state.castling.bK;
    const canQ = turn === "w" ? state.castling.wQ : state.castling.bQ;
    const rookK = board[home + 3];
    const rookQ = board[home - 4];

    if (
      canK &&
      rookK && rookK.type === "r" && rookK.color === turn &&
      !board[home + 1] && !board[home + 2] &&
      !isSquareAttacked(board, home + 1, enemy) &&
      !isSquareAttacked(board, home + 2, enemy)
    ) {
      moves.push({ from: home, to: home + 2, piece: "k", flag: "castle-k" });
    }
    if (
      canQ &&
      rookQ && rookQ.type === "r" && rookQ.color === turn &&
      !board[home - 1] && !board[home - 2] && !board[home - 3] &&
      !isSquareAttacked(board, home - 1, enemy) &&
      !isSquareAttacked(board, home - 2, enemy)
    ) {
      moves.push({ from: home, to: home - 2, piece: "k", flag: "castle-q" });
    }
  }

  return moves;
}

/** كل الحركات القانونية للاعب صاحب الدور. */
export function generateLegalMoves(state: GameState): Move[] {
  return generatePseudoLegalMoves(state).filter(
    (m) => !isInCheck(applyMove(state, m).board, state.turn),
  );
}

/** الحركات القانونية لقطعة واحدة (لتلوين الخانات عند اختيارها). */
export function legalMovesFrom(state: GameState, from: Square): Move[] {
  return generateLegalMoves(state).filter((m) => m.from === from);
}

/** يبحث عن حركة قانونية من `from` إلى `to` (والترقية إن وُجدت). */
export function findMove(
  state: GameState,
  from: Square,
  to: Square,
  promotion: PromotionType = "q",
): Move | undefined {
  return generateLegalMoves(state).find(
    (m) => m.from === from && m.to === to && (!m.promotion || m.promotion === promotion),
  );
}

export type GameStatus = "playing" | "check" | "checkmate" | "stalemate" | "draw";

export function getGameStatus(state: GameState): GameStatus {
  const inCheck = isInCheck(state.board, state.turn);
  const hasMoves = generateLegalMoves(state).length > 0;
  if (!hasMoves) return inCheck ? "checkmate" : "stalemate";
  if (state.halfmoveClock >= 100 || isInsufficientMaterial(state.board)) return "draw";
  return inCheck ? "check" : "playing";
}

/** كتابة الحركة بصيغة UCI، مثل e2e4 أو e7e8q. */
export function moveToUci(move: Move): string {
  return squareName(move.from) + squareName(move.to) + (move.promotion ?? "");
}

/** عدّ الحركات حتى عمق معين، للتحقق من صحة المولّد (perft). */
export function perft(state: GameState, depth: number): number {
  if (depth === 0) return 1;
  const moves = generateLegalMoves(state);
  if (depth === 1) return moves.length;
  let total = 0;
  for (const m of moves) total += perft(applyMove(state, m), depth - 1);
  return total;
      }
