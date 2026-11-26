import { Package } from "lucide-react";

export function ErrorState({
    message,
    onRetry,
}: {
    message: string;
    onRetry: () => void;
}) {
    return (
        <div className="rounded-2xl border border-red-200 bg-white p-10 text-center shadow-sm">
            <p className="font-semibold text-red-600">{message}</p>
            <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
            >
                Try again
            </button>
        </div>
    );
}

export function EmptyState({
    hasFilters,
    onClear,
}: {
    hasFilters: boolean;
    onClear: () => void;
}) {
    return (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Package size={25} />
            </div>
            <h3 className="mt-4 font-bold text-slate-800">No sales found</h3>
            <p className="mt-1 text-sm text-slate-500">
                No invoices match these search or date filters.
            </p>
            {hasFilters && (
                <button
                    type="button"
                    onClick={onClear}
                    className="mt-4 text-sm font-semibold text-slate-800 underline underline-offset-4"
                >
                    Clear filters
                </button>
            )}
        </div>
    );
}
