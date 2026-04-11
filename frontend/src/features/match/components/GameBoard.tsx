import { memo } from "react";
import { motion } from "framer-motion";
import { cx } from "@shared/utils/cx";
import type { CellValue } from "@shared/types/game";

interface GameBoardProps {
  board: CellValue[];
  disabled: boolean;
  winningLine: number[] | null;
  pendingCell: number | null;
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

export const GameBoard = memo(function GameBoard({
  board,
  disabled,
  winningLine,
  pendingCell,
  onSelect,
}: GameBoardProps) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4">
      {board.map((cell, index) => {
        const isWinning = winningLine?.includes(index) ?? false;
        const isPending = pendingCell === index && !cell;

        return (
          <button
            key={index}
            type="button"
            disabled={disabled || Boolean(cell)}
            onClick={() => onSelect(index)}
            aria-label={`Play cell ${index + 1}`}
            className={cx(
              "group relative flex aspect-square items-center justify-center overflow-hidden rounded-[26px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))] transition duration-200",
              "enabled:hover:-translate-y-1 enabled:hover:border-teal-300/60 enabled:hover:shadow-[0_18px_36px_rgba(34,211,238,0.16)]",
              "disabled:cursor-not-allowed disabled:opacity-90",
              isWinning && "border-teal-300/70 bg-teal-300/10 shadow-[0_0_32px_rgba(45,212,191,0.25)]",
              isPending && "border-cyan-300/60 shadow-[0_0_24px_rgba(34,211,238,0.18)]",
            )}
          >
            <span className="absolute inset-x-4 top-0 h-px bg-white/10" />
            {cell ? (
              <Piece value={cell} />
            ) : isPending ? (
              <motion.span
                initial={{ opacity: 0.35, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="h-10 w-10 rounded-full border border-cyan-300/50"
              />
            ) : (
              <span className="h-3 w-3 rounded-full bg-white/8 transition group-hover:bg-white/14" />
            )}
          </button>
        );
      })}
    </div>
  );
});
