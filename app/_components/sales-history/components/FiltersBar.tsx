import { Search, X } from "lucide-react";
import DateFilter from "./DateFilter";

export default function FiltersBar({
    search,
    from,
    to,
    hasFilters,
    onSearch,
    onFrom,
    onTo,
    onClear,
}: {
    search: string;
    from: string;
    to: string;
    hasFilters: boolean;
    onSearch: (v: string) => void;
    onFrom: (v: string) => void;
    onTo: (v: string) => void;
    onClear: () => void;
}) {
    return (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_180px_180px_auto]">
                <div className="relative md:col-span-2 xl:col-span-1">
                    <Search
                        size={17}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                        value={search}
                        onChange={(e) => onSearch(e.target.value)}
                        placeholder="Search bill number, customer, phone or item code"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:ring-4 focus:ring-slate-100"
                    />
                </div>

                <DateFilter label="From date" value={from} max={to || undefined} onChange={onFrom} />
                <DateFilter label="To date" value={to} min={from || undefined} onChange={onTo} />

                <button
                    type="button"
                    onClick={onClear}
                    disabled={!hasFilters}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 md:col-span-2 xl:col-span-1"
                >
                    <X size={15} />
                    Clear
                </button>
            </div>
        </section>
    );
}
