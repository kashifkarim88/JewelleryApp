import { ReceiptText, RefreshCw } from "lucide-react";

export default function PageHeader({
    loading,
    onRefresh,
}: {
    loading: boolean;
    onRefresh: () => void;
}) {
    return (
        <header className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
                    <ReceiptText size={21} />
                </div>

                <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
                        Sales History
                    </h1>
                    <p className="text-xs text-slate-500 sm:text-sm">
                        Invoices, customers and jewellery items sold
                    </p>
                </div>
            </div>

            <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
            >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                <span className="hidden sm:inline">Refresh</span>
            </button>
        </header>
    );
}
