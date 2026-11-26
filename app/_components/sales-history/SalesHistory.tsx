import React, { useCallback, useState } from "react";
import { Loader2 } from "lucide-react";
import { useSalesHistory } from "./useSalesHistory";
import PageHeader from "./components/PageHeader";
import FiltersBar from "./components/FiltersBar";
import InvoiceCard from "./components/InvoiceCard";
import { EmptyState, ErrorState } from "./components/States";
import Pagination from "./components/Pagination";

export default function SalesHistory() {
    const {
        sales, loading, error,
        search, from, to, page, totalPages, totalBills,
        setSearch, setFrom, setTo, setPage,
        clearFilters, reload, hasFilters,
    } = useSalesHistory();

    // Only one invoice expanded at a time.
    const [expanded, setExpanded] = useState<string | null>(null);
    const toggle = useCallback(
        (id: string) => setExpanded((prev) => (prev === id ? null : id)),
        []
    );

    return (
        <main className="min-h-screen bg-[#F5F7FB] px-4 py-5 text-slate-800 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1500px] space-y-5">
                <PageHeader loading={loading} onRefresh={reload} />

                <FiltersBar
                    search={search}
                    from={from}
                    to={to}
                    hasFilters={hasFilters}
                    onSearch={setSearch}
                    onFrom={setFrom}
                    onTo={setTo}
                    onClear={clearFilters}
                />

                <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                        <div className="flex items-center gap-2">
                            <h2 className="text-base font-bold text-slate-950 sm:text-lg">
                                Invoices
                            </h2>
                            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                                {totalBills.toLocaleString("en-PK")}
                            </span>
                            {loading && (
                                <Loader2 size={14} className="animate-spin text-slate-400" />
                            )}
                        </div>

                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                            Page {page} / {Math.max(totalPages, 1)}
                        </span>
                    </div>

                    {error ? (
                        <ErrorState message={error} onRetry={reload} />
                    ) : !loading && sales.length === 0 ? (
                        <EmptyState hasFilters={hasFilters} onClear={clearFilters} />
                    ) : (
                        <div className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`}>
                            {sales.map((sale) => (
                                <InvoiceCard
                                    key={sale.billSerialNumber}
                                    sale={sale}
                                    isOpen={expanded === sale.billSerialNumber}
                                    onToggle={toggle}
                                />
                            ))}
                        </div>
                    )}

                    <Pagination
                        page={page}
                        totalPages={totalPages}
                        loading={loading}
                        onChange={setPage}
                    />
                </section>
            </div>
        </main>
    );
}
