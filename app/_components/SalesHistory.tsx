import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import { PrintInvoice } from "./PrintInvoice";
import type { CartItem, ClientProfile } from "../utils/types";
import {
    Search, ChevronDown, ChevronUp, CalendarDays, Gem, RefreshCw, Loader2, X,
    Package, Phone, Wallet, ReceiptText, UserRound, Scale, Coins, Hammer,
    Layers3, Pencil, Printer, Trash2,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* TYPES                                                              */
/* ------------------------------------------------------------------ */

type MoneyValue = string | number | null | undefined;

interface Detail {
    id?: string;
    name?: string | null;
    weight?: MoneyValue;
    quantity?: number | null;
    price?: MoneyValue;
    rate?: MoneyValue;
    color?: string | null;
    clarity?: string | null;
    cut?: string | null;
}

interface SoldItem {
    id: string;
    productCode?: string | null;
    itemCode?: string | null;
    categoryName?: string | null;
    description?: string | null;
    metal?: string | null;
    carat?: string | null;
    purity?: number | null;
    netWeight?: MoneyValue;
    wastagePercent?: MoneyValue;
    wastageGram?: MoneyValue;
    making?: MoneyValue;
    stonesTotal?: MoneyValue;
    itemTotal: MoneyValue;
    workerName?: string | null;
    imageUrl?: string | null;
    advance?: MoneyValue;
    discount?: MoneyValue;
    diamondDetails: Detail[];
    stoneDetails: Detail[];
    beadDetails?: Detail | null;
}

interface Sale {
    billSerialNumber: string;
    orderNumber?: string | null;
    sellerName?: string | null;
    discount: MoneyValue;
    extraDiscount: MoneyValue;
    exchangeValue: MoneyValue;
    advancePaid: MoneyValue;
    finalTotal: MoneyValue;
    createdAt: string;
    customer: { name: string; phone: string };
    items: SoldItem[];
}

interface Summary {
    totalBills: number;
    totalItems: number;
    totalSales: string;
    totalAdvancePaid: string;
    totalExchangeValue: string;
    totalRemainingBalance: string;
    totalOverpaid: string;
    paidBills: number;
    pendingBills: number;
}

interface ApiResult {
    success: boolean;
    data: Sale[];
    pagination: { totalPages: number; totalBills: number };
    summary: Summary;
    message?: string;
}

interface UpdateSalePayload {
    customerName: string;
    customerPhone: string;
    discount: number;
    extraDiscount: number;
    exchangeValue: number;
    advancePaid: number;
}

/* ------------------------------------------------------------------ */
/* HELPERS                                                            */
/* ------------------------------------------------------------------ */

const money = (value: MoneyValue) =>
    `Rs. ${Number(value || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const numeric = (value: MoneyValue, digits = 3) =>
    value === null || value === undefined || value === ""
        ? "—"
        : Number(value).toLocaleString("en-PK", {
            maximumFractionDigits: digits,
        });

const dateText = (value: string) =>
    new Date(value).toLocaleString("en-PK", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });

/* ------------------------------------------------------------------ */
/* API CALLS (edit / delete)                                          */
/* ------------------------------------------------------------------ */

async function request(url: string, init: RequestInit) {
    const response = await fetch(url, {
        ...init,
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
    });

    let body: { success?: boolean; message?: string } | null = null;
    try {
        body = await response.json();
    } catch {
        /* non-JSON response */
    }

    if (!response.ok || body?.success === false) {
        throw new Error(body?.message || "Request failed. Please try again.");
    }
    return body;
}

const billUrl = (bill: string) =>
    `/api/sales-history/${encodeURIComponent(bill)}`;

const deleteSale = (bill: string) =>
    request(billUrl(bill), { method: "DELETE" });

const updateSale = (bill: string, payload: UpdateSalePayload) =>
    request(billUrl(bill), { method: "PUT", body: JSON.stringify(payload) });

/* ------------------------------------------------------------------ */
/* PRINT INVOICE: adapt a saved sale to the existing PrintInvoice UI   */
/* ------------------------------------------------------------------ */

const toNumber = (value: MoneyValue) => {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
};

function saleToPrintData(sale: Sale): {
    customer: ClientProfile;
    cart: CartItem[];
    discount: number;
    exchangeValue: number;
    advance: number;
    finalTotal: number;
    billSerialNumber: string;
    orderNumber: string;
} {
    const cart: CartItem[] = (sale.items || []).map((item) => ({
        id: item.id,
        itemCode: item.itemCode || item.productCode || item.id,
        productCode: item.productCode || undefined,
        categoryName: item.categoryName || item.description || "Jewellery item",
        carat: item.carat || "",
        purity: item.purity ?? undefined,
        metal: item.metal || "",
        netWeight: toNumber(item.netWeight),
        wastagePercent: toNumber(item.wastagePercent),
        making: toNumber(item.making),
        discount: toNumber(item.discount),
        advance: toNumber(item.advance),
        diamondDetails: (item.diamondDetails || []).map((detail) => ({
            name: detail.name || undefined,
            weight: detail.weight == null ? undefined : toNumber(detail.weight),
            price: detail.price == null ? undefined : toNumber(detail.price),
        })),
        stoneDetails: (item.stoneDetails || []).map((detail) => ({
            name: detail.name || undefined,
            weight: detail.weight == null ? undefined : toNumber(detail.weight),
            price: detail.price == null ? undefined : toNumber(detail.price),
        })),
        beadDetails: item.beadDetails
            ? {
                name: item.beadDetails.name || undefined,
                weight: item.beadDetails.weight == null ? undefined : toNumber(item.beadDetails.weight),
                price: item.beadDetails.price == null ? undefined : toNumber(item.beadDetails.price),
            }
            : null,
        peritemTotal: toNumber(item.itemTotal),
        itemTotal: item.itemTotal == null ? 0 : toNumber(item.itemTotal),
        stonesTotal: item.stonesTotal == null ? 0 : toNumber(item.stonesTotal),
        stonePrice: item.stonesTotal == null ? 0 : toNumber(item.stonesTotal),
        wastageGram: item.wastageGram == null ? 0 : toNumber(item.wastageGram),
        imageUrl: item.imageUrl || undefined,
    }));

    // The PrintInvoice summary uses this prop as the bill's total advance paid.
    // Pass the saved total directly; do not subtract item-level advances here.
    const totalAdvance = toNumber(sale.advancePaid);

    return {
        customer: {
            name: sale.customer?.name || "",
            phone: sale.customer?.phone || "",
            seller: sale.sellerName || "",
        },
        cart,
        discount: toNumber(sale.discount) + toNumber(sale.extraDiscount),
        exchangeValue: toNumber(sale.exchangeValue),
        advance: totalAdvance,
        finalTotal: toNumber(sale.finalTotal),
        billSerialNumber: sale.billSerialNumber,
        orderNumber: sale.orderNumber || "",
    };
}

/* ------------------------------------------------------------------ */
/* DATA HOOK                                                          */
/* ------------------------------------------------------------------ */

const PAGE_SIZE = 20;

function useSalesHistory() {
    const [sales, setSales] = useState<Sale[]>([]);
    const [search, setSearchState] = useState("");
    const [from, setFromState] = useState("");
    const [to, setToState] = useState("");
    const [page, setPage] = useState(1);

    const [totalPages, setTotalPages] = useState(1);
    const [totalBills, setTotalBills] = useState(0);
    const [summary, setSummary] = useState<Summary | null>(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Reset to page 1 inside the setters (avoids a second fetch from an effect).
    const setSearch = useCallback((v: string) => {
        setSearchState(v);
        setPage(1);
    }, []);
    const setFrom = useCallback((v: string) => {
        setFromState(v);
        setPage(1);
    }, []);
    const setTo = useCallback((v: string) => {
        setToState(v);
        setPage(1);
    }, []);

    const loadSales = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: String(PAGE_SIZE),
            });
            if (search.trim()) params.set("search", search.trim());
            if (from) params.set("from", from);
            if (to) params.set("to", to);

            const response = await fetch(
                `/api/sales-history?${params.toString()}`,
                { cache: "no-store" }
            );
            const result: ApiResult = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Failed to load sales history.");
            }

            setSales(result.data || []);
            setTotalPages(result.pagination?.totalPages || 1);
            setTotalBills(result.summary?.totalBills || 0);
            setSummary(result.summary || null);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "An unexpected error occurred."
            );
        } finally {
            setLoading(false);
        }
    }, [page, search, from, to]);

    useEffect(() => {
        const timer = window.setTimeout(loadSales, 300);
        return () => window.clearTimeout(timer);
    }, [loadSales]);

    const clearFilters = useCallback(() => {
        setSearchState("");
        setFromState("");
        setToState("");
        setPage(1);
    }, []);

    return {
        sales, loading, error, summary,
        search, from, to, page, totalPages, totalBills,
        setSearch, setFrom, setTo, setPage,
        clearFilters, reload: loadSales,
        hasFilters: Boolean(search || from || to),
    };
}

/* ------------------------------------------------------------------ */
/* PAGE                                                               */
/* ------------------------------------------------------------------ */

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

    const [editing, setEditing] = useState<Sale | null>(null);
    const [deleting, setDeleting] = useState<Sale | null>(null);
    const [printingSale, setPrintingSale] = useState<Sale | null>(null);

    // PrintInvoice is rendered first; then the browser print dialog is opened.
    useEffect(() => {
        if (!printingSale) return;

        const handleAfterPrint = () => setPrintingSale(null);
        window.addEventListener("afterprint", handleAfterPrint);

        const timer = window.setTimeout(() => window.print(), 400);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("afterprint", handleAfterPrint);
        };
    }, [printingSale]);

    const openPrint = useCallback((sale: Sale) => setPrintingSale(sale), []);

    const openEdit = useCallback((sale: Sale) => setEditing(sale), []);
    const openDelete = useCallback((sale: Sale) => setDeleting(sale), []);

    const handleSave = async (payload: UpdateSalePayload) => {
        if (!editing) return;
        await updateSale(editing.billSerialNumber, payload);
        setEditing(null);
        reload();
    };

    const handleDelete = async () => {
        if (!deleting) return;
        await deleteSale(deleting.billSerialNumber);
        setDeleting(null);
        setExpanded(null);

        // Deleted the last bill on this page: step back one page.
        if (sales.length === 1 && page > 1) setPage(page - 1);
        else reload();
    };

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
                                <MemoInvoiceCard
                                    key={sale.billSerialNumber}
                                    sale={sale}
                                    isOpen={expanded === sale.billSerialNumber}
                                    onToggle={toggle}
                                    onEdit={openEdit}
                                    onDelete={openDelete}
                                    onPrint={openPrint}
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

            {editing && (
                <EditBillModal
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

            {printingSale && (() => {
                const printData = saleToPrintData(printingSale);
                return <PrintInvoice {...printData} />;
            })()}
        </main>
    );
}

/* ------------------------------------------------------------------ */
/* COMPONENTS: page header, filters, list                             */
/* ------------------------------------------------------------------ */

function PageHeader({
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

function FiltersBar({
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

function DateFilter({
    label,
    value,
    min,
    max,
    onChange,
}: {
    label: string;
    value: string;
    min?: string;
    max?: string;
    onChange: (value: string) => void;
}) {
    return (
        <label className="relative block">
            <span className="absolute -top-2 left-3 z-10 bg-white px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {label}
            </span>

            <CalendarDays
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
                type="date"
                value={value}
                min={min}
                max={max}
                onChange={(event) => onChange(event.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
            />
        </label>
    );
}

function Pagination({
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

function ErrorState({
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

function EmptyState({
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

/* ------------------------------------------------------------------ */
/* COMPONENTS: invoice row and details                                */
/* ------------------------------------------------------------------ */

function getStatus(remaining: number) {
    if (remaining > 0)
        return { label: "Pending", cls: "bg-rose-50 text-rose-600 ring-rose-100" };
    if (remaining < 0)
        return { label: "Overpaid", cls: "bg-sky-50 text-sky-600 ring-sky-100" };
    return { label: "Paid", cls: "bg-emerald-50 text-emerald-600 ring-emerald-100" };
}

function InvoiceCard({
    sale,
    isOpen,
    onToggle,
    onEdit,
    onDelete,
    onPrint,
}: {
    sale: Sale;
    isOpen: boolean;
    onToggle: (id: string) => void;
    onEdit: (sale: Sale) => void;
    onDelete: (sale: Sale) => void;
    onPrint: (sale: Sale) => void;
}) {
    const remaining = Number(sale.finalTotal || 0);
    const hasOutstanding = remaining > 0; // positive = customer still owes money
    const status = getStatus(remaining);
    const itemCount = sale.items?.length || 0;

    return (
        <article
            className={`overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${isOpen
                ? "border-slate-400 shadow-lg shadow-slate-200/70 ring-2 ring-slate-200"
                : "border-slate-200/80 shadow-sm hover:border-slate-300 hover:shadow-md"
                }`}
        >
            <button
                type="button"
                onClick={() => onToggle(sale.billSerialNumber)}
                aria-expanded={isOpen}
                className={`grid w-full grid-cols-1 gap-4 p-4 text-left transition-colors sm:p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(150px,0.8fr)_minmax(230px,1fr)_auto] lg:items-center ${isOpen ? "bg-slate-100/90" : "bg-white hover:bg-slate-50"
                    }`}
            >
                {/* Invoice number and date */}
                <div className="flex min-w-0 items-center gap-3">
                    <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${isOpen
                            ? "bg-slate-700 text-white shadow-md shadow-slate-300"
                            : "bg-slate-100 text-slate-600"
                            }`}
                    >
                        <ReceiptText size={19} />
                    </div>

                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <p className={`truncate font-bold ${isOpen ? "text-slate-950" : "text-slate-900"}`}>
                                {sale.billSerialNumber}
                            </p>

                            {isOpen && (
                                <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white shadow-sm">
                                    Open
                                </span>
                            )}

                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${status.cls}`}>
                                {status.label}
                            </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-500">{dateText(sale.createdAt)}</p>
                    </div>
                </div>

                {/* Customer */}
                <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                        <UserRound size={16} />
                    </div>

                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                            {sale.customer?.name || "Unknown customer"}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                            <Phone size={11} />
                            {sale.customer?.phone || "No phone"}
                        </p>
                    </div>
                </div>

                {/* Advance and remaining */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0">
                        <p className="text-xs text-slate-400">Advance Paid</p>
                        <p className="mt-1 break-words text-sm font-extrabold tracking-tight text-slate-950">
                            {money(sale.advancePaid)}
                        </p>
                    </div>

                    <div className="min-w-0">
                        <p className="text-xs text-slate-400">Remaining Amount</p>
                        <p className={`mt-1 break-words text-sm font-extrabold tracking-tight ${hasOutstanding ? "text-red-600" : "text-green-600"}`}>
                            {money(sale.finalTotal)}
                        </p>
                    </div>

                    <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                            {itemCount} {itemCount === 1 ? "item" : "items"}
                        </span>

                        {sale.sellerName && (
                            <p className="text-xs text-slate-400">Seller: {sale.sellerName}</p>
                        )}
                    </div>
                </div>

                {/* Chevron (desktop) */}
                <div className="hidden h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 lg:flex">
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>

                {/* Footer (mobile) */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 sm:hidden">
                    <span>{sale.sellerName ? `Seller: ${sale.sellerName}` : "Sale invoice"}</span>

                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                        {isOpen ? "Hide details" : "View details"}
                        {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </span>
                </div>
            </button>

            {/* Details are only mounted when open */}
            {isOpen && <InvoiceDetails sale={sale} onEdit={onEdit} onDelete={onDelete} onPrint={onPrint} />}
        </article>
    );
}

// memo: collapsed cards don't re-render when another card is toggled.
const MemoInvoiceCard = memo(InvoiceCard);

function InvoiceActions({
    sale,
    onEdit,
    onDelete,
    onPrint,
}: {
    sale: Sale;
    onEdit: (sale: Sale) => void;
    onDelete: (sale: Sale) => void;
    onPrint: (sale: Sale) => void;
}) {
    const base =
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold shadow-sm transition";

    return (
        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
            <button
                type="button"
                onClick={() => onPrint(sale)}
                className={`${base} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}
            >
                <Printer size={15} />
                Print
            </button>

            <button
                type="button"
                onClick={() => onEdit(sale)}
                className={`${base} border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100`}
            >
                <Pencil size={15} />
                Edit
            </button>

            <button
                type="button"
                onClick={() => onDelete(sale)}
                className={`${base} border-red-200 bg-red-50 text-red-600 hover:bg-red-100`}
            >
                <Trash2 size={15} />
                Delete
            </button>
        </div>
    );
}

function InvoiceDetails({
    sale,
    onEdit,
    onDelete,
    onPrint,
}: {
    sale: Sale;
    onEdit: (sale: Sale) => void;
    onDelete: (sale: Sale) => void;
    onPrint: (sale: Sale) => void;
}) {
    const itemCount = sale.items?.length || 0;

    return (
        <div className="border-t border-indigo-200 bg-gradient-to-b from-indigo-50/70 via-slate-50 to-white p-4 sm:p-5">
            <InvoiceActions sale={sale} onEdit={onEdit} onDelete={onDelete} onPrint={onPrint} />

            {/* Bill payment summary */}
            <div className="mb-5 overflow-hidden rounded-xl border border-blue-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-blue-100 bg-blue-50 px-3 py-3">
                    <Wallet size={16} className="text-blue-600" />
                    <h3 className="text-sm font-bold text-blue-950">Bill payment summary</h3>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-blue-50/40 p-3 sm:grid-cols-4">
                    <BillValue
                        label="Total Discount"
                        value={money(Number(sale.extraDiscount || 0) + Number(sale.discount || 0))}
                    />
                    <BillValue label="Exchange value" value={money(sale.exchangeValue)} />
                    <BillValue label="Advance paid" value={money(sale.advancePaid)} />
                </div>
            </div>

            {/* Items header */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-3">
                <div className="flex items-center gap-2">
                    <Gem size={16} className="text-violet-600" />
                    <h3 className="text-sm font-bold text-violet-950">Items in this invoice</h3>
                </div>

                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200">
                    {itemCount} recorded
                </span>
            </div>

            {itemCount ? (
                <div className="space-y-3">
                    {sale.items.map((item, index) => (
                        <SoldItemCard key={item.id} item={item} index={index} />
                    ))}
                </div>
            ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-400">
                    No item details were saved for this bill.
                </div>
            )}
        </div>
    );
}

function SoldItemCard({
    item,
    index,
}: {
    item: SoldItem;
    index: number;
}) {
    const hasSubDetails =
        (item.diamondDetails?.length || 0) > 0 ||
        (item.stoneDetails?.length || 0) > 0 ||
        Boolean(item.beadDetails);

    return (
        <div className="overflow-hidden rounded-xl border border-violet-200 bg-white shadow-sm shadow-violet-100/70">
            <div className="flex flex-col gap-3 border-b border-violet-100 bg-violet-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-xs font-bold text-white shadow-sm">
                        {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="min-w-0">
                        <p className="font-bold text-slate-900">
                            {item.categoryName || item.description || "Jewellery item"}
                        </p>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="font-mono">
                                {item.itemCode || item.productCode || "No item code"}
                            </span>

                            {item.metal && (
                                <span className="rounded-md bg-sky-100 px-2 py-0.5 font-semibold text-sky-700">
                                    {item.metal}
                                </span>
                            )}

                            {item.carat && (
                                <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                                    {item.carat}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="sm:text-right">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        Item total
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold text-slate-950">
                        {money(item.itemTotal)}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-3 lg:grid-cols-6">
                <ItemMetric icon={<Scale size={14} />} label="Net weight" value={`${numeric(item.netWeight)} g`} />
                <ItemMetric icon={<Layers3 size={14} />} label="Wastage" value={`${numeric(item.wastagePercent, 2)}%`} />
                <ItemMetric icon={<Coins size={14} />} label="Wastage weight" value={`${numeric(item.wastageGram)} g`} />
                <ItemMetric icon={<Hammer size={14} />} label="Making" value={money(item.making)} />
                <ItemMetric icon={<UserRound size={14} />} label="Worker" value={item.workerName || "—"} />
                <ItemMetric icon={<Wallet size={14} />} label="Item advance" value={money(item.advance)} />
            </div>

            {hasSubDetails && (
                <div className="space-y-3 p-4">
                    {!!item.diamondDetails?.length && (
                        <ComponentDetails title="Diamond details" rows={item.diamondDetails} type="diamond" />
                    )}
                    {!!item.stoneDetails?.length && (
                        <ComponentDetails title="Stone details" rows={item.stoneDetails} type="stone" />
                    )}
                    {item.beadDetails && (
                        <ComponentDetails title="Bead details" rows={[item.beadDetails]} type="bead" />
                    )}
                </div>
            )}
        </div>
    );
}

type DetailType = "diamond" | "stone" | "bead";

const STYLES = {
    diamond: {
        border: "border-sky-200",
        header: "border-sky-200 bg-sky-100/80",
        icon: "text-sky-700",
        title: "text-sky-950",
        count: "text-sky-700 ring-sky-200",
        tableHead: "bg-sky-50",
        rowHover: "hover:bg-sky-50/70",
    },
    stone: {
        border: "border-emerald-200",
        header: "border-emerald-200 bg-emerald-100/80",
        icon: "text-emerald-700",
        title: "text-emerald-950",
        count: "text-emerald-700 ring-emerald-200",
        tableHead: "bg-emerald-50",
        rowHover: "hover:bg-emerald-50/70",
    },
    bead: {
        border: "border-amber-200",
        header: "border-amber-200 bg-amber-100/80",
        icon: "text-amber-700",
        title: "text-amber-950",
        count: "text-amber-700 ring-amber-200",
        tableHead: "bg-amber-50",
        rowHover: "hover:bg-amber-50/70",
    },
} as const;

const FALLBACK_NAME: Record<DetailType, string> = {
    diamond: "Diamond",
    stone: "Stone",
    bead: "Bead",
};

const TH = "px-3 py-2.5 text-[10px] font-bold uppercase tracking-wide text-slate-500";

function ComponentDetails({
    title,
    rows,
    type,
}: {
    title: string;
    rows: Detail[];
    type: DetailType;
}) {
    const isDiamond = type === "diamond";
    const s = STYLES[type];

    return (
        <section className={`min-w-0 overflow-hidden rounded-xl border bg-white shadow-sm ${s.border}`}>
            <div className={`flex items-center gap-2 border-b px-3 py-2.5 ${s.header}`}>
                <Gem size={14} className={s.icon} />
                <h4 className={`text-xs font-bold uppercase tracking-wide ${s.title}`}>{title}</h4>
                <span className={`ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold ring-1 ${s.count}`}>
                    {rows.length}
                </span>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] border-collapse text-left">
                    <thead>
                        <tr className={`border-b border-slate-200 ${s.tableHead}`}>
                            <th className={TH}>Name</th>
                            <th className={`${TH} text-right`}>Weight</th>
                            <th className={`${TH} text-center`}>Qty</th>
                            {isDiamond && (
                                <>
                                    <th className={`${TH} text-right`}>Rate</th>
                                    <th className={`${TH} text-center`}>Color</th>
                                    <th className={`${TH} text-center`}>Clarity</th>
                                    <th className={`${TH} text-center`}>Cut</th>
                                </>
                            )}
                            <th className={`${TH} text-right`}>Price</th>
                        </tr>
                    </thead>

                    <tbody>
                        {rows.map((row, index) => (
                            <tr
                                key={row.id || index}
                                className={`border-b border-slate-100 last:border-b-0 ${s.rowHover}`}
                            >
                                <td className="px-3 py-3 text-xs font-semibold text-slate-800">
                                    {row.name || FALLBACK_NAME[type]}
                                </td>
                                <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-slate-600">
                                    {numeric(row.weight)} g
                                </td>
                                <td className="px-3 py-3 text-center text-xs text-slate-600">
                                    {row.quantity ?? "—"}
                                </td>
                                {isDiamond && (
                                    <>
                                        <td className="whitespace-nowrap px-3 py-3 text-right text-xs text-slate-600">
                                            {money(row.rate)}
                                        </td>
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">{row.color || "—"}</td>
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">{row.clarity || "—"}</td>
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">{row.cut || "—"}</td>
                                    </>
                                )}
                                <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-slate-800">
                                    {money(row.price)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

function ItemMetric({
    icon,
    label,
    value,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
}) {
    return (
        <div className="bg-gradient-to-br from-slate-50 to-indigo-50/60 px-3 py-3">
            <div className="flex items-center gap-1.5 text-slate-400">
                {icon}
                <span className="text-[10px] font-semibold uppercase tracking-wide">
                    {label}
                </span>
            </div>
            <p className="mt-1.5 break-words text-sm font-semibold text-slate-700">{value}</p>
        </div>
    );
}

function BillValue({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
            <p className="text-[11px] font-medium text-slate-400">{label}</p>
            <p className="mt-1 break-words text-sm font-bold text-slate-800">{value}</p>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* COMPONENTS: edit and delete popups                                 */
/* ------------------------------------------------------------------ */

function Modal({
    title,
    onClose,
    busy,
    children,
}: {
    title: string;
    onClose: () => void;
    busy?: boolean;
    children: React.ReactNode;
}) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !busy) onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose, busy]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !busy) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl"
            >
                {children}
            </div>
        </div>
    );
}

function ConfirmDeleteDialog({
    sale,
    onCancel,
    onConfirm,
}: {
    sale: Sale;
    onCancel: () => void;
    onConfirm: () => Promise<void>;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const handleConfirm = async () => {
        setBusy(true);
        setError("");
        try {
            await onConfirm();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not delete the bill.");
            setBusy(false);
        }
    };

    return (
        <Modal title="Delete bill" onClose={onCancel} busy={busy}>
            <div className="p-5 sm:p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                    <Trash2 size={22} />
                </div>

                <h2 className="mt-4 text-lg font-bold text-slate-950">Delete this bill?</h2>
                <p className="mt-1.5 text-sm text-slate-500">
                    Bill <span className="font-semibold text-slate-800">{sale.billSerialNumber}</span> for{" "}
                    <span className="font-semibold text-slate-800">
                        {sale.customer?.name || "Unknown customer"}
                    </span>{" "}
                    and its {sale.items?.length || 0} item(s) will be permanently removed. This cannot be undone.
                </p>

                {error && (
                    <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
                        {error}
                    </p>
                )}

                <div className="mt-6 flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                        {busy && <Loader2 size={15} className="animate-spin" />}
                        Delete bill
                    </button>
                </div>
            </div>
        </Modal>
    );
}

const num = (v: string | number | null | undefined) => Number(v || 0);

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {label}
            </span>
            {children}
        </label>
    );
}

const inputCls =
    "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100";

function EditBillModal({
    sale,
    onCancel,
    onSave,
}: {
    sale: Sale;
    onCancel: () => void;
    onSave: (payload: UpdateSalePayload) => Promise<void>;
}) {
    const [form, setForm] = useState({
        customerName: sale.customer?.name || "",
        customerPhone: sale.customer?.phone || "",
        discount: String(num(sale.discount)),
        extraDiscount: String(num(sale.extraDiscount)),
        exchangeValue: String(num(sale.exchangeValue)),
        advancePaid: String(num(sale.advancePaid)),
    });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    // Remaining = items - discounts - exchange - advance, so the change in each
    // field moves the remaining balance by the same amount.
    const estimatedRemaining = useMemo(() => {
        const delta =
            num(sale.discount) + num(sale.extraDiscount) - num(form.discount) - num(form.extraDiscount) +
            (num(sale.exchangeValue) - num(form.exchangeValue)) +
            (num(sale.advancePaid) - num(form.advancePaid));
        return num(sale.finalTotal) + delta;
    }, [form, sale]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        const payload: UpdateSalePayload = {
            customerName: form.customerName.trim(),
            customerPhone: form.customerPhone.trim(),
            discount: num(form.discount),
            extraDiscount: num(form.extraDiscount),
            exchangeValue: num(form.exchangeValue),
            advancePaid: num(form.advancePaid),
        };

        if (!payload.customerName) return setError("Customer name is required.");
        const amounts = [payload.discount, payload.extraDiscount, payload.exchangeValue, payload.advancePaid];
        if (amounts.some((n) => !Number.isFinite(n) || n < 0))
            return setError("Amounts must be zero or more.");

        setBusy(true);
        try {
            await onSave(payload);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save changes.");
            setBusy(false);
        }
    };

    return (
        <Modal title="Edit bill" onClose={onCancel} busy={busy}>
            <form onSubmit={submit}>
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                    <div>
                        <h2 className="text-lg font-bold text-slate-950">Edit bill</h2>
                        <p className="text-xs text-slate-500">{sale.billSerialNumber}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        aria-label="Close"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="space-y-4 px-5 py-5 sm:px-6">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Customer name">
                            <input className={inputCls} value={form.customerName} onChange={set("customerName")} />
                        </Field>
                        <Field label="Phone">
                            <input className={inputCls} value={form.customerPhone} onChange={set("customerPhone")} inputMode="tel" />
                        </Field>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Discount (Rs.)">
                            <input className={inputCls} type="number" min="0" step="0.01" value={form.discount} onChange={set("discount")} />
                        </Field>
                        <Field label="Extra discount (Rs.)">
                            <input className={inputCls} type="number" min="0" step="0.01" value={form.extraDiscount} onChange={set("extraDiscount")} />
                        </Field>
                        <Field label="Exchange value (Rs.)">
                            <input className={inputCls} type="number" min="0" step="0.01" value={form.exchangeValue} onChange={set("exchangeValue")} />
                        </Field>
                        <Field label="Advance paid (Rs.)">
                            <input className={inputCls} type="number" min="0" step="0.01" value={form.advancePaid} onChange={set("advancePaid")} />
                        </Field>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
                        <span className="text-slate-500">
                            {estimatedRemaining < 0 ? "Overpaid (new)" : "Remaining (new)"}
                        </span>
                        <span className={`font-extrabold ${estimatedRemaining > 0 ? "text-red-600" : "text-green-600"}`}>
                            {money(Math.abs(estimatedRemaining))}
                        </span>
                    </div>

                    {error && (
                        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
                            {error}
                        </p>
                    )}
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4 sm:px-6">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
                    >
                        {busy && <Loader2 size={15} className="animate-spin" />}
                        Save changes
                    </button>
                </div>
            </form>
        </Modal>
    );
}