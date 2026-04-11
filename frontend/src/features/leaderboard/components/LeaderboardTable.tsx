import { GlassPanel } from "@shared/components/GlassPanel";
import { cx } from "@shared/utils/cx";
import type { LeaderboardRow } from "@shared/types/game";

interface LeaderboardTableProps {
  rows: LeaderboardRow[];
  currentUserId?: string;
  isLoading?: boolean;
}

export function LeaderboardTable({ rows, currentUserId, isLoading = false }: LeaderboardTableProps) {
  return (
    <GlassPanel className="overflow-hidden p-0">
      <div className="border-b border-white/10 px-6 py-5">
        <p className="text-sm uppercase tracking-[0.35em] text-teal-300/70">Leaderboard</p>
        <h2 className="mt-2 text-3xl font-semibold text-white">Top Players</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-white/5 text-slate-300">
            <tr>
              {["Rank", "Username", "Wins", "Losses", "Draws", "Score"].map((label) => (
                <th key={label} className="px-6 py-4 font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(isLoading ? Array.from({ length: 6 }, (_, index) => index) : rows).map((row) => (
              <tr
                key={typeof row === "number" ? row : row.ownerId}
                className={cx(
                  "border-t border-white/6 text-slate-200",
                  typeof row !== "number" && row.ownerId === currentUserId && "bg-teal-300/10 text-white",
                )}
              >
                {typeof row === "number" ? (
                  <td colSpan={6} className="px-6 py-4">
                    <div className="grid grid-cols-6 gap-4">
                      {Array.from({ length: 6 }, (_, index) => (
                        <div key={index} className="h-5 animate-pulse rounded-full bg-white/8" />
                      ))}
                    </div>
                  </td>
                ) : (
                  <>
                    <td className="px-6 py-4">#{row.rank}</td>
                    <td className="px-6 py-4 font-medium">{row.username}</td>
                    <td className="px-6 py-4">{row.wins}</td>
                    <td className="px-6 py-4">{row.losses}</td>
                    <td className="px-6 py-4">{row.draws}</td>
                    <td className="px-6 py-4 text-teal-300">{row.score}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassPanel>
  );
}
