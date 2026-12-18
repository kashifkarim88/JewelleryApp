"use client";

import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { PrintInvoice } from "../../PrintInvoice";
import { TH } from "../constants/salesHistory.styles";
import { money, saleToPrintData } from "../utils/salesHistory.helpers";
import { useSalesHistoryPage } from "../hooks/useSalesHistoryPage";
import { PageHeader, SalesStatsBar, FiltersBar, Pagination, ErrorState, EmptyState, MemoInvoiceRow, MemoInvoiceCard, EditBillModal, ConfirmDeleteDialog, ConfirmActionDialog, BillViewDialog } from "../components/SalesHistoryComponents";

export default function SalesHistoryView() {
    const {
        sales, loading, refreshing, error, summary, search, from, to, page, totalPages, totalBills,
        setSearch, setFrom, setTo, setPage, clearFilters, reload, hasFilters,
        todayStats, todayError, reloadToday, refreshAll, expanded, toggle,
        editing, setEditing, deleting, setDeleting, printingSale, viewingSale, closeView, itemAction, setItemAction,
        openPrint, openReturnItem, openDeleteItem, openEdit, openView, openDelete,
        handleSave, handleDelete, handleItemAction, handlePageChange, showPagination,
    } = useSalesHistoryPage();

    return (
        <main className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/70 px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1400px] space-y-6">
                <PageHeader loading={loading || refreshing} onRefresh={refreshAll} />

                {!error && (
                    <SalesStatsBar
                        totalItemsSold={summary?.totalItems}
                        today={todayStats}
                        todayError={todayError}
                        onRetry={reloadToday}
                    />
                )}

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

                <section aria-labelledby="invoices-heading" className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <h2
                                id="invoices-heading"
                                className="text-lg font-semibold text-slate-900"
                            >
                                Invoices
                            </h2>
                            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                {totalBills.toLocaleString("en-PK")}
                            </span>
                            {(loading || refreshing) && (
                                <Loader2 size={16} className="animate-spin text-slate-400" aria-label="Loading" />
                            )}
                        </div>
                    </div>

                    {error ? (
                        <ErrorState message={error} onRetry={refreshAll} />
                    ) : !loading && sales.length === 0 ? (
                        <EmptyState hasFilters={hasFilters} onClear={clearFilters} />
                    ) : (
                        <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
                            {/* Desktop / laptop: table */}
                            <div className="hidden overflow-hidden rounded-2xl border border-white/80 bg-white shadow-lg shadow-slate-200/60 lg:block">
                                <table className="w-full border-collapse text-left">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50/70">
                                            <th className={TH}>Invoice</th>
                                            <th className={TH}>Customer</th>
                                            <th className={TH}>Seller</th>
                                            <th className={`${TH} text-center`}>Items</th>
                                            <th className={`${TH} text-right`}>Advance paid</th>
                                            <th className={`${TH} text-center`}>Bill view</th>
                                            <th className={`${TH} text-right`}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sales.map((sale) => (
                                            <MemoInvoiceRow
                                                key={sale.billSerialNumber}
                                                sale={sale}
                                                isOpen={expanded === sale.billSerialNumber}
                                                onToggle={toggle}
                                                onEdit={openEdit}
                                                onDelete={openDelete}
                                                onPrint={openPrint}
                                                onViewBill={openView}
                                                onReturnItem={openReturnItem}
                                                onDeleteItem={openDeleteItem}
                                            />
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Tablet / mobile: cards */}
                            <div className="space-y-3 lg:hidden">
                                {sales.map((sale) => (
                                    <MemoInvoiceCard
                                        key={sale.billSerialNumber}
                                        sale={sale}
                                        isOpen={expanded === sale.billSerialNumber}
                                        onToggle={toggle}
                                        onEdit={openEdit}
                                        onDelete={openDelete}
                                        onPrint={openPrint}
                                        onViewBill={openView}
                                        onReturnItem={openReturnItem}
                                        onDeleteItem={openDeleteItem}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {showPagination && (
                        <Pagination
                            page={page}
                            totalPages={totalPages}
                            loading={loading}
                            onChange={handlePageChange}
                        />
                    )}
                </section>
            </div>

            {editing && (
                <EditBillModal
                    key={editing.billSerialNumber}
                    sale={editing}
                    onCancel={() => setEditing(null)}
                    onSave={handleSave}
                />
            )}

            {deleting && (
                <ConfirmDeleteDialog
                    sale={deleting}
                    onCancel={() => setDeleting(null)}
                    onConfirm={handleDelete}
                />
            )}

            {itemAction && (
                <ConfirmActionDialog
                    title={itemAction.type === "return" ? "Return this item?" : "Delete this item?"}
                    icon={itemAction.type === "return" ? <RotateCcw size={22} /> : <Trash2 size={22} />}
                    confirmLabel={itemAction.type === "return" ? "Return item" : "Delete item"}
                    danger={itemAction.type === "delete"}
                    message={
                        itemAction.type === "return"
                            ? `${itemAction.item.categoryName || itemAction.item.description || "This item"} (${itemAction.item.itemCode || itemAction.item.productCode || "no code"}) will be marked as returned and taken off bill ${itemAction.sale.billSerialNumber}. ${money(itemAction.item.itemTotal)} will be deducted from the bill's remaining balance, and the item will not appear on printed invoices.`
                            : `${itemAction.item.categoryName || itemAction.item.description || "This item"} (${itemAction.item.itemCode || itemAction.item.productCode || "no code"}) will be permanently deleted from bill ${itemAction.sale.billSerialNumber}. This cannot be undone.`
                    }
                    onCancel={() => setItemAction(null)}
                    onConfirm={handleItemAction}
                />
            )}

            {viewingSale && <BillViewDialog sale={viewingSale} onClose={closeView} />}

            {printingSale && (() => {
                const printData = saleToPrintData(printingSale);
                return <PrintInvoice {...printData} />;
            })()}
        </main>
    );
}
