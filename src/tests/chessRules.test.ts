import { describe, expect, it } from "vitest";
import {
  START_FEN,
  applyMove,
  createInitialState,
  isInCheck,
  parseFen,
  parseSquare,
  toFen,
} from "../engine/chessRules";
import {
  findMove,
  generateLegalMoves,
  getGameStatus,
  moveToUci,
  perft,
} from "../engine/moveGenerator";

const sq = (name: string): number => {
  const s = parseSquare(name);
  if (s === null) throw new Error("خانة غير صالحة: " + name);
  return s;
};

describe("FEN", () => {
  it("يقرأ ويكتب الموضع الابتدائي", () => {
    expect(toFen(createInitialState())).toBe(START_FEN);
  });
});

describe("عدّ الحركات (perft)", () => {
  const cases: Array<[string, string, number[]]> = [
    ["الموضع الابتدائي", START_FEN, [20, 400, 8902]],
    [
      "Kiwipete (تبييت وأسر)",
      "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
      [48, 2039],
    ],
    ["نهاية لعبة (أسر بالمرور)", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812]],
    [
      "ترقية وتبييت",
      "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
      [6, 264, 9467],
    ],
    [
      "ترقية مع كش",
      "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
      [44, 1486],
    ],
  ];
  for (const [name, fen, expected] of cases) {
    it(name, () => {
      const state = parseFen(fen);
      expected.forEach((count, i) => {
        expect(perft(state, i + 1)).toBe(count);
      });
    });
  }
});

describe("قواعد خاصة", () => {
  it("التبييت القصير للأبيض ينقل الملك والبرج", () => {
    const s = parseFen("4k3/8/8/8/8/8/8/4K2R w K - 0 1");
    const m = findMove(s, sq("e1"), sq("g1"));
    expect(m?.flag).toBe("castle-k");
    const after = applyMove(s, m!);
    expect(after.board[sq("g1")]?.type).toBe("k");
    expect(after.board[sq("f1")]?.type).toBe("r");
    expect(after.castling.wK).toBe(false);
  });

  it("لا تبييت عبر خانة مهدّدة", () => {
    const s = parseFen("4k3/8/8/8/8/8/5r2/4K2R w K - 0 1");
    expect(findMove(s, sq("e1"), sq("g1"))).toBeUndefined();
  });

  it("الأسر بالمرور يزيل البيدق المأسور", () => {
    const s = parseFen("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
    const m = findMove(s, sq("e5"), sq("d6"));
    expect(m?.flag).toBe("en-passant");
    const after = applyMove(s, m!);
    expect(after.board[sq("d5")]).toBeNull();
    expect(after.board[sq("d6")]?.type).toBe("p");
  });

  it("الترقية تُنتج الوزير افتراضيًا", () => {
    const s = parseFen("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
    const m = findMove(s, sq("a7"), sq("a8"));
    expect(m && moveToUci(m)).toBe("a7a8q");
    expect(applyMove(s, m!).board[sq("a8")]?.type).toBe("q");
  });

  it("يمنع حركة تترك الملك في كش", () => {
    const s = parseFen("4r1k1/8/8/8/8/8/4B3/4K3 w - - 0 1");
    const moves = generateLegalMoves(s).filter((m) => m.from === sq("e2"));
    expect(moves.length).toBe(0);
  });
});

describe("حالة اللعبة", () => {
  it("مات الحلاق", () => {
    const s = parseFen("r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4");
    expect(isInCheck(s.board, "b")).toBe(true);
    expect(getGameStatus(s)).toBe("checkmate");
  });

  it("تعادل بالجمود (stalemate)", () => {
    const s = parseFen("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
    expect(getGameStatus(s)).toBe("stalemate");
  });

  it("تعادل بنقص المادة", () => {
    const s = parseFen("4k3/8/8/8/8/8/8/4KB2 w - - 0 1");
    expect(getGameStatus(s)).toBe("draw");
  });
});
