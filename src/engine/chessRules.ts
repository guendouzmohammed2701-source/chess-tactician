// قواعد الشطرنج الأساسية: الأنواع، الموضع، الهجوم، وتنفيذ الحركة.
// الخانات أرقام من 0 إلى 63: الخانة 0 = a8، والخانة 63 = h1.
// الصف = Math.floor(sq / 8) (0 هو الصف الثامن)، والعمود = sq % 8 (0 هو العمود a).

export type Color = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type PromotionType = "q" | "r" | "b" | "n";

export interface Piece {
  color: Color;
  type: PieceType;
}

export type Square = number;
export type Board = (Piece | null)[];

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface GameState {
  board: Board;
  turn: Color;
  castling: CastlingRights;
  enPassant: Square | null;
  halfmoveClock: number;
  fullmoveNumber: number;
}

export type MoveFlag = "double-push" | "en-passant" | "castle-k" | "castle-q";

export interface Move {
  from: Square;
  to: Square;
  piece: PieceType;
  captured?: PieceType;
  promotion?: PromotionType;
  flag?: MoveFlag;
}

export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const fileOf = (sq: Square): number => sq % 8;
export const rankOf = (sq: Square): number => Math.floor(sq / 8);
export const toSquare = (file: number, rank: number): Square => rank * 8 + file;
export const inBounds = (file: number, rank: number): boolean =>
  file >= 0 && file < 8 && rank >= 0 && rank < 8;

export const opposite = (c: Color): Color => (c === "w" ? "b" : "w");

export function squareName(sq: Square): string {
  return "abcdefgh"[fileOf(sq)] + String(8 - rankOf(sq));
}

export function parseSquare(name: string): Square | null {
  if (!/^[a-h][1-8]$/.test(name)) return null;
  return toSquare(name.charCodeAt(0) - 97, 8 - Number(name[1]));
}

export function parseFen(fen: string): GameState {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) throw new Error("FEN غير صالح: " + fen);
  const [placement, turn, castlingStr, epStr] = parts;

  const board: Board = new Array<Piece | null>(64).fill(null);
  const rows = placement.split("/");
  if (rows.length !== 8) throw new Error("FEN غير صالح: عدد الصفوف");
  rows.forEach((row, rank) => {
    let file = 0;
    for (const ch of row) {
      if (/[1-8]/.test(ch)) {
        file += Number(ch);
      } else {
        const color: Color = ch === ch.toUpperCase() ? "w" : "b";
        board[toSquare(file, rank)] = {
          color,
          type: ch.toLowerCase() as PieceType,
        };
        file += 1;
      }
    }
  });

  return {
    board,
    turn: turn === "b" ? "b" : "w",
    castling: {
      wK: castlingStr.includes("K"),
      wQ: castlingStr.includes("Q"),
      bK: castlingStr.includes("k"),
      bQ: castlingStr.includes("q"),
    },
    enPassant: epStr === "-" ? null : parseSquare(epStr),
    halfmoveClock: parts[4] ? Number(parts[4]) : 0,
    fullmoveNumber: parts[5] ? Number(parts[5]) : 1,
  };
}

export function toFen(state: GameState): string {
  const rows: string[] = [];
  for (let rank = 0; rank < 8; rank++) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const p = state.board[toSquare(file, rank)];
      if (!p) {
        empty += 1;
      } else {
        if (empty > 0) {
          row += String(empty);
          empty = 0;
        }
        row += p.color === "w" ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) row += String(empty);
    rows.push(row);
  }
  const c = state.castling;
  const castling =
    (c.wK ? "K" : "") + (c.wQ ? "Q" : "") + (c.bK ? "k" : "") + (c.bQ ? "q" : "");
  const ep = state.enPassant === null ? "-" : squareName(state.enPassant);
  return [
    rows.join("/"),
    state.turn,
    castling || "-",
    ep,
    String(state.halfmoveClock),
    String(state.fullmoveNumber),
  ].join(" ");
}

export function createInitialState(): GameState {
  return parseFen(START_FEN);
}

const KNIGHT_STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2],
];
const KING_STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const DIAGONALS: ReadonlyArray<readonly [number, number]> = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const STRAIGHTS: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

export { KNIGHT_STEPS, KING_STEPS, DIAGONALS, STRAIGHTS };

/** هل الخانة `sq` مهدَّدة بقطعة من اللون `by`؟ */
export function isSquareAttacked(board: Board, sq: Square, by: Color): boolean {
  const f = fileOf(sq);
  const r = rankOf(sq);

  // البيادق: بيدق أبيض يهاجم نحو الأعلى (الصفوف الأصغر)، فيقف تحت الهدف.
  const pawnRank = by === "w" ? r + 1 : r - 1;
  for (const df of [-1, 1]) {
    if (inBounds(f + df, pawnRank)) {
      const p = board[toSquare(f + df, pawnRank)];
      if (p && p.color === by && p.type === "p") return true;
    }
  }

  for (const [df, dr] of KNIGHT_STEPS) {
    if (inBounds(f + df, r + dr)) {
      const p = board[toSquare(f + df, r + dr)];
      if (p && p.color === by && p.type === "n") return true;
    }
  }

  for (const [df, dr] of KING_STEPS) {
    if (inBounds(f + df, r + dr)) {
      const p = board[toSquare(f + df, r + dr)];
      if (p && p.color === by && p.type === "k") return true;
    }
  }

  const slide = (
    dirs: ReadonlyArray<readonly [number, number]>,
    types: PieceType[],
  ): boolean => {
    for (const [df, dr] of dirs) {
      let cf = f + df;
      let cr = r + dr;
      while (inBounds(cf, cr)) {
        const p = board[toSquare(cf, cr)];
        if (p) {
          if (p.color === by && types.includes(p.type)) return true;
          break;
        }
        cf += df;
        cr += dr;
      }
    }
    return false;
  };

  return slide(DIAGONALS, ["b", "q"]) || slide(STRAIGHTS, ["r", "q"]);
}

export function findKing(board: Board, color: Color): Square {
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p && p.color === color && p.type === "k") return sq;
  }
  return -1;
}

/** هل ملك اللون `color` في حالة كش؟ */
export function isInCheck(board: Board, color: Color): boolean {
  const king = findKing(board, color);
  if (king < 0) return false;
  return isSquareAttacked(board, king, opposite(color));
}

// خانات الأبراج الأصلية (تُستخدم لحقوق التبييت).
const A1 = 56, H1 = 63, A8 = 0, H8 = 7;

/** تنفّذ حركة (يُفترض أنها شبه قانونية) وتعيد موضعًا جديدًا دون تعديل القديم. */
export function applyMove(state: GameState, move: Move): GameState {
  const board = state.board.slice();
  const color = state.turn;
  const castling = { ...state.castling };

  board[move.from] = null;

  if (move.flag === "en-passant") {
    board[move.to + (color === "w" ? 8 : -8)] = null;
  }

  board[move.to] = move.promotion
    ? { color, type: move.promotion }
    : { color, type: move.piece };

  if (move.flag === "castle-k") {
    const rookFrom = color === "w" ? H1 : H8;
    board[rookFrom - 2] = board[rookFrom];
    board[rookFrom] = null;
  } else if (move.flag === "castle-q") {
    const rookFrom = color === "w" ? A1 : A8;
    board[rookFrom + 3] = board[rookFrom];
    board[rookFrom] = null;
  }

  // حقوق التبييت: تسقط عند تحرك الملك أو البرج، أو عند أسر البرج في زاويته.
  if (move.piece === "k") {
    if (color === "w") {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  for (const sq of [move.from, move.to]) {
    if (sq === H1) castling.wK = false;
    if (sq === A1) castling.wQ = false;
    if (sq === H8) castling.bK = false;
    if (sq === A8) castling.bQ = false;
  }

  return {
    board,
    turn: opposite(color),
    castling,
    enPassant:
      move.flag === "double-push" ? (move.from + move.to) / 2 : null,
    halfmoveClock:
      move.piece === "p" || move.captured !== undefined
        ? 0
        : state.halfmoveClock + 1,
    fullmoveNumber: state.fullmoveNumber + (color === "b" ? 1 : 0),
  };
}

/** تعادل بنقص المادة: ملك مقابل ملك، أو ملك وقطعة خفيفة واحدة مقابل ملك. */
export function isInsufficientMaterial(board: Board): boolean {
  const minors: PieceType[] = [];
  for (const p of board) {
    if (!p || p.type === "k") continue;
    if (p.type === "p" || p.type === "r" || p.type === "q") return false;
    minors.push(p.type);
  }
  return minors.length <= 1;
  }
