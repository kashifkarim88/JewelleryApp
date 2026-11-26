export default function Pagination({
    page,
    totalPages,
    loading,
    onChange,
}: {
    page: number;
    totalPages: number;
    loading: boolean;
    onChange: (page: number) => void;
}) {
    return (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <p className="text-xs text-slate-500">
                Page <span className="font-semibold text-slate-800">{page}</span> of{" "}
                <span className="font-semibold text-slate-800">
                    {Math.max(totalPages, 1)}
                </span>
            </p>

            <div className="flex gap-2">
                <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => onChange(Math.max(1, page - 1))}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    Previous
                </button>

                <button
                    type="button"
                    disabled={page >= totalPages || loading}
                    onClick={() => onChange(page + 1)}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    Next
                </button>
            </div>
        </div>
    );
}
