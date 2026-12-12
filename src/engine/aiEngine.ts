import {
  applyMove,
  isInCheck,
  isInsufficientMaterial,
  type GameState,
  type Move,
  type PieceType,
} from "./chessRules";
import { evaluateState } from "./evaluator";
import { generateLegalMoves } from "./moveGenerator";

const MATE_SCORE = 100000;
const INFINITY = 1000000;
// أقصى عمق إضافي للبحث في الأسر فقط (يمنع الخطأ عند آخر العمق).
const QUIESCENCE_DEPTH = 4;

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

/** ترتيب الحركات: الأسر الرابح أولًا (ضحية كبيرة بقطعة صغيرة)، ثم الترقية. */
function orderMoves(moves: Move[]): Move[] {
  const scored = moves.map((move) => {
    let score = 0;
    if (move.captured) score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
    if (move.promotion) score += PIECE_VALUES[move.promotion];
    return { move, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.move);
}

/**
 * بحث الأسر فقط: يكمل تبادلات الأسر حتى تهدأ اللوحة،
 * فلا يظن الخصم أن أسر بيدق مجاني وهو يخسر الوزير في الحركة التالية.
 */
function quiescence(state: GameState, alpha: number, beta: number, depthLeft: number): number {
  const standPat = evaluateState(state);
  if (depthLeft === 0) return standPat;
  if (standPat >= beta) return standPat;

  let best = standPat;
  if (best > alpha) alpha = best;

  const tactical = generateLegalMoves(state).filter(
    (move) => move.captured !== undefined || move.promotion !== undefined,
  );

  for (const move of orderMoves(tactical)) {
    const score = -quiescence(applyMove(state, move), -beta, -alpha, depthLeft - 1);
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

/**
 * Negamax مع alpha-beta: القيمة المرجعة دائمًا من منظور اللاعب صاحب الدور في `state`،
 * وهذا يطابق evaluateState. نفي النتيجة عند الانتقال للخصم.
 */
function negamax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
): number {
  if (depth <= 0) return quiescence(state, alpha, beta, QUIESCENCE_DEPTH);

  if (state.halfmoveClock >= 100 || isInsufficientMaterial(state.board)) return 0;

  const moves = generateLegalMoves(state);
  if (moves.length === 0) {
    // كش مات: خسارة، وكلما كان أبكر كانت أسوأ. وإلا جمود: تعادل.
    return isInCheck(state.board, state.turn) ? -(MATE_SCORE - ply) : 0;
  }

  let best = -INFINITY;
  for (const move of orderMoves(moves)) {
    const score = -negamax(applyMove(state, move), depth - 1, -beta, -alpha, ply + 1);
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

/** يختار أفضل حركة. عند تساوي عدة حركات في القيمة يختار واحدة منها عشوائيًا لتنويع اللعب. */
export function chooseBestMove(state: GameState, depth = 3): Move | null {
  const moves = generateLegalMoves(state);
  if (moves.length === 0) return null;

  // العمق المطلوب (1 إلى 3 في الواجهة) يُحسب بنصف حركات + 1، حتى يرى المستوى الأول كش المات من حركة واحدة.
  const searchDepth = Math.max(1, depth) + 1;
  let bestScore = -INFINITY;
  let candidates: Move[] = [];

  for (const move of orderMoves(moves)) {
    // النافذة تبدأ من bestScore - 1 كي لا تُقطع الحركات المتساوية في القيمة.
    const alpha = bestScore === -INFINITY ? -INFINITY : bestScore - 1;
    const score = -negamax(applyMove(state, move), searchDepth - 1, -INFINITY, -alpha, 1);

    if (score > bestScore) {
      bestScore = score;
      candidates = [move];
    } else if (score === bestScore) {
      candidates.push(move);
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}
