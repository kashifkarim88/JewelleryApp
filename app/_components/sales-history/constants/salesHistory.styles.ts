export const FOCUS =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2";

export const BTN_BASE = `inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
export const BTN_PRIMARY = `${BTN_BASE} bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/20 hover:from-indigo-700 hover:to-violet-700`;
export const BTN_SECONDARY = `${BTN_BASE} border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-indigo-200 hover:bg-indigo-50/70 hover:text-indigo-700`;
export const BTN_DANGER = `${BTN_BASE} bg-red-700 text-white shadow-sm hover:bg-red-800`;
export const BTN_SIZE = "h-10 px-4";
export const BTN_SIZE_LG = "h-11 px-4";

export const INPUT_CLS =
    "h-11 w-full rounded-xl border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 read-only:bg-slate-50 read-only:text-slate-500";

export const TH =
    "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500";

/* ------------------------------------------------------------------ */
