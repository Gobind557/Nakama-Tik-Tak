import { motion } from "framer-motion";
import { cx } from "@shared/utils/cx";
import type { CellValue } from "@shared/types/game";

interface GameBoardProps {
  board: CellValue[];
  disabled: boolean;
  winningLine: number[] | null;
  onSelect: (index: number) => void;
}

function Piece({ value }: { value: Exclude<CellValue, null> }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18 }}
      className={cx("text-5xl font-semibold sm:text-6xl", value === "X" ? "text-cyan-300" : "text-teal-300")}
    >
      {value}
    </motion.span>
  );
}

export function GameBoard({ board, disabled, winningLine, onSelect }: GameBoardProps) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {board.map((cell, index) => {
        const isWinning = winningLine?.includes(index) ?? false;
        return (
          <button
            key={index}
            type="button"
            disabled={disabled || Boolean(cell)}
            onClick={() => onSelect(index)}
            className={cx(
              "flex aspect-square items-center justify-center rounded-[26px] border border-white/10 bg-white/6 transition",
              "enabled:hover:-translate-y-0.5 enabled:hover:border-teal-300/60 enabled:hover:shadow-[0_0_25px_rgba(34,211,238,0.15)]",
              "disabled:cursor-not-allowed",
              isWinning && "border-teal-300/70 bg-teal-300/10 shadow-[0_0_32px_rgba(45,212,191,0.25)]",
            )}
          >
            {cell ? <Piece value={cell} /> : <span className="text-3xl text-slate-700">·</span>}
          </button>
        );
      })}
    </div>
  );
}

