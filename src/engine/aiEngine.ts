import { applyMove, type GameState, type Move } from "./chessRules";
import { evaluateState } from "./evaluator";
import { generateLegalMoves, getGameStatus } from "./moveGenerator";

const MATE_SCORE = 100000;

function orderMoves(moves: Move[], state: GameState): Move[] {
  return [...moves].sort((a, b) => {
    const captureA = state.board[a.to] ? 10 : 0;
    const captureB = state.board[b.to] ? 10 : 0;
    const promoA = a.promotion ? 8 : 0;
    const promoB = b.promotion ? 8 : 0;
    return captureB + promoB - (captureA + promoA);
  });
}

function alphaBeta(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingPlayer: boolean
): number {
  const status = getGameStatus(state);
  if (status === "checkmate") {
    return maximizingPlayer ? -MATE_SCORE - depth : MATE_SCORE + depth;
  }
  if (status === "stalemate" || status === "draw") {
    return 0;
  }
  if (depth === 0) {
    return evaluateState(state);
  }

  const legalMoves = orderMoves(generateLegalMoves(state), state);

  if (maximizingPlayer) {
    let maxEval = -Infinity;
    for (const move of legalMoves) {
      const nextState = applyMove(state, move);
      const evaluation = alphaBeta(nextState, depth - 1, alpha, beta, false);
      if (evaluation > maxEval) maxEval = evaluation;
      if (evaluation > alpha) alpha = evaluation;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of legalMoves) {
      const nextState = applyMove(state, move);
      const evaluation = alphaBeta(nextState, depth - 1, alpha, beta, true);
      if (evaluation < minEval) minEval = evaluation;
      if (evaluation < beta) beta = evaluation;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function chooseBestMove(state: GameState, depth = 3): Move | null {
  const legalMoves = orderMoves(generateLegalMoves(state), state);
  if (legalMoves.length === 0) return null;

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;

  for (const move of legalMoves) {
    const nextState = applyMove(state, move);
    const score = -alphaBeta(nextState, depth - 1, -Infinity, Infinity, false);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}
