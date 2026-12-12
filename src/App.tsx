import React, { useState } from "react";
import type { Color } from "./moteur/chessRules";
import { ChessBoard } from "./composants/ChessBoard";

export function App() {
  const [playerColor, setPlayerColor] = useState<Color>("w");
  const [aiDepth, setAiDepth] = useState<number>(3);

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 gap-4"
    >
      <header className="w-full max-w-md text-center space-y-1">
        <h1 className="text-2xl font-bold text-amber-300">
          مدرب ومحلل الشطرنج التكتيكي
        </h1>
        <p className="text-xs text-slate-400">
          اختر لونك ومستوى الخصم الآلي وابدأ اللعب والتدريب
        </p>
      </header>

      <section className="w-full max-w-md flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400">لونك:</span>
          <button
            type="button"
            onClick={() => setPlayerColor("w")}
            className={`px-2.5 py-1 rounded-lg font-medium ${
              playerColor === "w"
                ? "bg-amber-400 text-slate-950"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            الأبيض
          </button>
          <button
            type="button"
            onClick={() => setPlayerColor("b")}
            className={`px-2.5 py-1 rounded-lg font-medium ${
              playerColor === "b"
                ? "bg-amber-400 text-slate-950"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            الأسود
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="ai-depth" className="text-slate-400">
            العمق:
          </label>
          <select
            id="ai-depth"
            value={aiDepth}
            onChange={(e) => setAiDepth(Number(e.target.value))}
            className="rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-slate-100"
          >
            <option value={1}>1 (سريع)</option>
            <option value={2}>2 (متوسط)</option>
            <option value={3}>3 (أقوى)</option>
          </select>
        </div>
      </section>

      <ChessBoard
        key={`${playerColor}-${aiDepth}`}
        playerColor={playerColor}
        aiDepth={aiDepth}
      />
    </main>
  );
}

export default App;
