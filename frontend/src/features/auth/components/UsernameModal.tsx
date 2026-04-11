import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { GlassPanel } from "@shared/components/GlassPanel";

export function UsernameModal() {
  const [nickname, setNickname] = useState("");
  const { showUsernameModal, submitNickname, hideUsernameModal, session, isBootstrapping, authError } =
    useSessionStore();

  const disabled = nickname.trim().length === 0 || isBootstrapping;

  return (
    <AnimatePresence>
      {showUsernameModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 backdrop-blur-md"
        >
          <GlassPanel className="w-full max-w-md space-y-6 border-teal-400/20">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-teal-300/70">Player Setup</p>
                <h2 className="mt-2 text-3xl font-semibold text-white">Enter your nickname</h2>
              </div>
              <button
                type="button"
                onClick={hideUsernameModal}
                className="rounded-full border border-white/10 p-2 text-slate-300 transition hover:border-teal-300/40 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <label className="block space-y-2">
              <span className="text-sm text-slate-300">Nickname</span>
              <input
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-lg text-white outline-none transition focus:border-teal-300/70 focus:shadow-[0_0_0_4px_rgba(45,212,191,0.12)]"
                placeholder="NeonStrategist"
                maxLength={24}
              />
            </label>

            {authError ? (
              <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
                {authError}
              </div>
            ) : null}

            <button
              type="button"
              disabled={disabled}
              onClick={() => void submitNickname(nickname.trim())}
              className="w-full rounded-2xl bg-teal-300 px-4 py-3 text-base font-semibold text-slate-950 transition enabled:hover:shadow-[0_0_24px_rgba(45,212,191,0.45)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {session ? "Update Nickname" : "Continue"}
            </button>
          </GlassPanel>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
