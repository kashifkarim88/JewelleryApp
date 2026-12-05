import React, {
    memo,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { PrintInvoice } from "./PrintInvoice";
import type { CartItem, ClientProfile } from "../utils/types";
import {
    Search, ChevronDown, ChevronUp, CalendarDays, Gem, RefreshCw, Loader2, X,
    Package, Phone, Wallet, ReceiptText, UserRound, Scale, Coins, Hammer,
    Layers3, Pencil, Printer, Trash2, MoreVertical,
} from "lucide-react";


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

/* ------------------------------------------------------------------ */
/* CLIENT CACHE: stale-while-revalidate, validated with ETag           */
/*                                                                    */
/* Lives at module level, so it survives leaving and re-entering this  */
/* page. On a visit we show the cached copy instantly, then ask the    */
/* server "has anything changed?" (If-None-Match). Unchanged -> tiny   */
/* 304 reply and no re-render. Changed -> full reply replaces the copy.*/
/* ------------------------------------------------------------------ */

interface CacheEntry {
    etag: string | null;
    result: ApiResult;
}

const CACHE_LIMIT = 40; // distinct page/filter combinations kept in memory
const salesCache = new Map<string, CacheEntry>();

const cacheGet = (key: string) => {
    const entry = salesCache.get(key);
    if (entry) {
        // Mark as most recently used.
        salesCache.delete(key);
        salesCache.set(key, entry);
    }
    return entry;
};

const cacheSet = (key: string, entry: CacheEntry) => {
    salesCache.delete(key);
    salesCache.set(key, entry);
    while (salesCache.size > CACHE_LIMIT) {
        const oldest = salesCache.keys().next().value;
        if (oldest === undefined) break;
        salesCache.delete(oldest);
    }
};

const clearSalesHistoryCache = () => salesCache.clear();

const pageCount = (result: ApiResult) =>
    Math.max(1, Number(result.pagination?.totalPages) || 1);

async function fetchSales(
    query: string,
    cached: CacheEntry | undefined,
    signal: AbortSignal
): Promise<{ entry: CacheEntry; changed: boolean }> {
    const headers: Record<string, string> = {};
    if (cached?.etag) headers["If-None-Match"] = cached.etag;

    const response = await fetch(`/api/sales-history?${query}`, {
        cache: "no-store",
        headers,
        signal,
    });

    // Server confirmed our copy is still current: nothing to download.
    if (response.status === 304 && cached) {
        return { entry: cached, changed: false };
    }

    const result: ApiResult = await response.json();

    if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load sales history.");
    }

    return {
        entry: { etag: response.headers.get("ETag"), result },
        changed: true,
    };
}

function useSalesHistory() {
    const [sales, setSales] = useState<Sale[]>([]);
    const [search, setSearchState] = useState("");
    const [from, setFromState] = useState("");
    const [to, setToState] = useState("");
    const [page, setPage] = useState(1);

    const [totalPages, setTotalPages] = useState(1);
    const [totalBills, setTotalBills] = useState(0);
    const [summary, setSummary] = useState<Summary | null>(null);

    // loading    = nothing to show yet, waiting for the server
    // refreshing = showing cached data while checking for updates
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    // Latest request's controller, so older requests can be cancelled.
    const abortRef = useRef<AbortController | null>(null);
    const lastSearchRef = useRef(search);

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

    const query = useMemo(() => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(PAGE_SIZE),
        });
        if (search.trim()) params.set("search", search.trim());
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        return params.toString();
    }, [page, search, from, to]);

    const showResult = useCallback((result: ApiResult) => {
        setSales(result.data || []);
        setTotalPages(pageCount(result));
        setTotalBills(result.summary?.totalBills || 0);
        setSummary(result.summary || null);
    }, []);

    const load = useCallback(async () => {
        // Only the latest request may update state.
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        const cached = cacheGet(query);
        let redirecting = false;
        setError("");

        if (cached) {
            // Instant render from cache, then verify in the background.
            showResult(cached.result);
            setLoading(false);
            setRefreshing(true);
        } else {
            setLoading(true);
            setRefreshing(false);
        }

        try {
            const { entry, changed } = await fetchSales(query, cached, controller.signal);
            if (controller.signal.aborted) return;

            if (changed) {
                const pages = pageCount(entry.result);

                // The requested page no longer exists (bills deleted elsewhere).
                // Jump to the last valid page; the new `page` triggers a refetch.
                if (page > pages) {
                    redirecting = true;
                    setTotalPages(pages);
                    setPage(pages);
                    return;
                }

                cacheSet(query, entry);
                showResult(entry.result);
            }
        } catch (err) {
            // Superseded or unmounted: a newer request owns the state now.
            if (controller.signal.aborted) return;

            // If we already show cached data, keep it when the background
            // check fails (offline, server hiccup) instead of replacing it
            // with an error screen.
            if (!cached) {
                setError(
                    err instanceof Error ? err.message : "An unexpected error occurred."
                );
            }
        } finally {
            if (!controller.signal.aborted && !redirecting) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [query, page, showResult]);

    // NOTE: takes no arguments on purpose. It is passed straight to onClick
    // handlers, and any parameter would receive the click event.
    const reload = useCallback(() => {
        void load();
    }, [load]);

    useEffect(() => {
        // Debounce only while typing a NEW search. Page changes and cached
        // queries go out immediately.
        const delay =
            !salesCache.has(query) && search !== lastSearchRef.current ? 300 : 0;
        lastSearchRef.current = search;

        const timer = window.setTimeout(load, delay);
        return () => {
            window.clearTimeout(timer);
            // Inputs changed (or unmounted): drop the stale in-flight request.
            abortRef.current?.abort();
        };
    }, [load, query, search]);

    // Coming back to the tab: check for changes made by other users/devices.
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === "visible") void load();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
    }, [load]);

    const clearFilters = useCallback(() => {
        setSearchState("");
        setFromState("");
        setToState("");
        setPage(1);
    }, []);

    return {
        sales, loading, refreshing, error, summary,
        search, from, to, page, totalPages, totalBills,
        setSearch, setFrom, setTo, setPage,
        clearFilters, reload,
        hasFilters: Boolean(search || from || to),
    };
}

/* ------------------------------------------------------------------ */
/* DESIGN TOKENS (one accent: amber; everything else neutral stone)    */
/* ------------------------------------------------------------------ */

const FOCUS =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2";

const BTN_BASE = `inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const BTN_PRIMARY = `${BTN_BASE} bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/20 hover:from-indigo-700 hover:to-violet-700`;
const BTN_SECONDARY = `${BTN_BASE} border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-indigo-200 hover:bg-indigo-50/70 hover:text-indigo-700`;
const BTN_DANGER = `${BTN_BASE} bg-red-700 text-white shadow-sm hover:bg-red-800`;
const BTN_SIZE = "h-10 px-4";
const BTN_SIZE_LG = "h-11 px-4";

const INPUT_CLS =
    "h-11 w-full rounded-xl border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";

const TH =
    "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500";

/* ------------------------------------------------------------------ */
/* PAGE                                                               */
/* ------------------------------------------------------------------ */

export default function SalesHistory() {
    const {
        sales, loading, refreshing, error, summary,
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
        clearSalesHistoryCache(); // our own change: never show a stale copy
        setEditing(null);
        reload();
    };

    const handleDelete = async () => {
        if (!deleting) return;
        await deleteSale(deleting.billSerialNumber);
        clearSalesHistoryCache();
        setDeleting(null);
        setExpanded(null);

        // Deleted the last bill on this page: step back one page.
        // (If bills vanish elsewhere, the hook also clamps to the last page.)
        if (sales.length === 1 && page > 1) setPage(page - 1);
        else reload();
    };

    // Collapse any open invoice and return to the top when changing page.
    const handlePageChange = useCallback(
        (next: number) => {
            setExpanded(null);
            setPage(next);
            window.scrollTo({ top: 0, behavior: "smooth" });
        },
        [setPage]
    );

    // Show the bar only when there is more than one page and no load error.
    const showPagination = !error && totalPages > 1;

    return (
        <main className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/70 px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1400px] space-y-6">
                <PageHeader loading={loading || refreshing} onRefresh={reload} />

                {summary && !error && <SummaryBar summary={summary} />}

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
                        <ErrorState message={error} onRetry={reload} />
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
                                            <th className={`${TH} text-center`}>Items</th>
                                            <th className={`${TH} text-right`}>Advance paid</th>
                                            <th className={`${TH} text-right`}>Remaining</th>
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
/* COMPONENTS: page header, summary, filters, pagination, states       */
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
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-600/25">
                    <ReceiptText size={21} />
                </div>

                <div>
                    <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                        Sales History
                    </h1>
                    <p className="text-sm text-slate-500">
                        Invoices, customers and jewellery items sold
                    </p>
                </div>
            </div>

            <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                title="Reload invoices"
                className={`${BTN_SECONDARY} ${BTN_SIZE}`}
            >
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                <span className="hidden sm:inline">Refresh</span>
                <span className="sr-only sm:hidden">Refresh</span>
            </button>
        </header>
    );
}

function SummaryBar({ summary }: { summary: Summary }) {
    const stats = [
        { label: "Total bills", value: summary.totalBills.toLocaleString("en-PK") },
        { label: "Total sales", value: money(summary.totalSales) },
        { label: "Advance received", value: money(summary.totalAdvancePaid) },
        { label: "Remaining balance", value: money(summary.totalRemainingBalance) },
    ];

    return (
        <section
            aria-label="Summary"
            className="grid grid-cols-2 divide-slate-200 overflow-hidden rounded-2xl border border-white/80 bg-white/90 shadow-lg shadow-slate-200/60 backdrop-blur-sm lg:grid-cols-4 lg:divide-x"
        >
            {stats.map((stat, i) => (
                <div
                    key={stat.label}
                    className={`min-w-0 px-4 py-3.5 sm:px-5 ${i % 2 === 1 ? "border-l border-slate-200 lg:border-l-0" : ""} ${i > 1 ? "border-t border-slate-200 lg:border-t-0" : ""}`}
                >
                    <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                    <p className="mt-1 break-words text-base font-semibold text-slate-900 sm:text-lg">
                        {stat.value}
                    </p>
                </div>
            ))}
        </section>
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
        <section
            aria-label="Filters"
            className="rounded-2xl border border-white/80 bg-white/90 p-4 shadow-lg shadow-slate-200/50 backdrop-blur-sm"
        >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(260px,1fr)_180px_180px_auto] lg:items-end">
                <label className="block sm:col-span-2 lg:col-span-1">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">
                        Search
                    </span>
                    <span className="relative block">
                        <Search
                            size={17}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            value={search}
                            onChange={(e) => onSearch(e.target.value)}
                            placeholder="Bill number, customer, phone or item code"
                            className={`${INPUT_CLS} pl-10`}
                        />
                    </span>
                </label>

                <DateFilter label="From date" value={from} max={to || undefined} onChange={onFrom} />
                <DateFilter label="To date" value={to} min={from || undefined} onChange={onTo} />

                <button
                    type="button"
                    onClick={onClear}
                    disabled={!hasFilters}
                    className={`${BTN_SECONDARY} ${BTN_SIZE_LG} sm:col-span-2 lg:col-span-1`}
                >
                    <X size={16} />
                    Clear filters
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
        <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
            <span className="relative block">
                <CalendarDays
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                    type="date"
                    value={value}
                    min={min}
                    max={max}
                    onChange={(event) => onChange(event.target.value)}
                    className={`${INPUT_CLS} pl-10`}
                />
            </span>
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
    // Defensive guard: never render a pagination bar for a single page.
    if (totalPages <= 1) return null;

    // Keep the displayed page and button targets inside the valid range.
    const current = Math.min(Math.max(page, 1), totalPages);

    return (
        <nav
            aria-label="Pagination"
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
        >
            <p className="text-sm text-slate-500" aria-live="polite">
                Page <span className="font-semibold text-slate-900">{current}</span> of{" "}
                <span className="font-semibold text-slate-900">{totalPages}</span>
            </p>

            <div className="flex gap-2">
                <button
                    type="button"
                    disabled={current <= 1 || loading}
                    onClick={() => onChange(current - 1)}
                    className={`${BTN_SECONDARY} ${BTN_SIZE}`}
                >
                    Previous
                </button>

                <button
                    type="button"
                    disabled={current >= totalPages || loading}
                    onClick={() => onChange(current + 1)}
                    className={`${BTN_PRIMARY} ${BTN_SIZE}`}
                >
                    Next
                </button>
            </div>
        </nav>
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
        <div
            role="alert"
            className="rounded-xl border border-red-200 bg-white p-10 text-center shadow-sm"
        >
            <p className="font-semibold text-red-700">{message}</p>
            <button
                type="button"
                onClick={onRetry}
                className={`${BTN_PRIMARY} ${BTN_SIZE_LG} mt-4`}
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
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Package size={25} />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">No sales found</h3>
            <p className="mt-1 text-sm text-slate-500">
                No invoices match these search or date filters.
            </p>
            {hasFilters && (
                <button
                    type="button"
                    onClick={onClear}
                    className={`${BTN_SECONDARY} ${BTN_SIZE_LG} mt-5`}
                >
                    Clear filters
                </button>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* COMPONENTS: invoice row (desktop), card (mobile), actions           */
/* ------------------------------------------------------------------ */

function getStatus(remaining: number) {
    if (remaining > 0)
        return {
            label: "Pending",
            cls: "border-red-200 bg-red-50 text-red-700",
            dot: "bg-red-500",
        };
    if (remaining < 0)
        return {
            label: "Overpaid",
            cls: "border-slate-300 bg-slate-100 text-slate-700",
            dot: "bg-slate-500",
        };
    return {
        label: "Paid",
        cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
        dot: "bg-emerald-500",
    };
}

function StatusBadge({ remaining }: { remaining: number }) {
    const status = getStatus(remaining);
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${status.cls}`}
        >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} aria-hidden="true" />
            {status.label}
        </span>
    );
}

/** Three-dot menu: holds the less frequent actions (Edit, Delete). */
function ActionMenu({
    sale,
    onEdit,
    onDelete,
}: {
    sale: Sale;
    onEdit: (sale: Sale) => void;
    onDelete: (sale: Sale) => void;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const onDown = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };

        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    const itemCls = `flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium ${FOCUS} focus-visible:ring-inset focus-visible:ring-offset-0`;

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`More actions for bill ${sale.billSerialNumber}`}
                title="More actions"
                onClick={() => setOpen((o) => !o)}
                className={`${BTN_SECONDARY} h-10 w-10 shrink-0 px-0 sm:h-10 sm:w-10 max-lg:h-11 max-lg:w-11`}
            >
                <MoreVertical size={18} />
            </button>

            {open && (
                <div
                    role="menu"
                    className="absolute right-0 z-30 mt-1.5 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl shadow-slate-900/10"
                >
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            onEdit(sale);
                        }}
                        className={`${itemCls} text-slate-700 hover:bg-slate-50`}
                    >
                        <Pencil size={16} className="text-slate-500" />
                        Edit bill
                    </button>

                    <div className="my-1 border-t border-slate-100" />

                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            onDelete(sale);
                        }}
                        className={`${itemCls} text-red-700 hover:bg-red-50`}
                    >
                        <Trash2 size={16} />
                        Delete bill
                    </button>
                </div>
            )}
        </div>
    );
}

/** Same three controls, same order, for every record: Details · Print · More. */
function RowActions({
    sale,
    isOpen,
    onToggle,
    onEdit,
    onDelete,
    onPrint,
    large,
}: {
    sale: Sale;
    isOpen: boolean;
    onToggle: (id: string) => void;
    onEdit: (sale: Sale) => void;
    onDelete: (sale: Sale) => void;
    onPrint: (sale: Sale) => void;
    large?: boolean;
}) {
    const size = large ? BTN_SIZE_LG : BTN_SIZE;

    return (
        <div className={`flex items-center gap-2 ${large ? "w-full" : "justify-end"}`}>
            <button
                type="button"
                onClick={() => onToggle(sale.billSerialNumber)}
                aria-expanded={isOpen}
                title={isOpen ? "Hide invoice details" : "Show invoice details"}
                className={`${BTN_SECONDARY} ${size} ${large ? "flex-1" : ""}`}
            >
                {isOpen ? "Hide" : "Details"}
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            <button
                type="button"
                onClick={() => onPrint(sale)}
                title="Print this invoice"
                className={`${BTN_PRIMARY} ${size} ${large ? "flex-1" : ""}`}
            >
                <Printer size={16} />
                Print
            </button>

            <ActionMenu sale={sale} onEdit={onEdit} onDelete={onDelete} />
        </div>
    );
}

interface InvoiceItemProps {
    sale: Sale;
    isOpen: boolean;
    onToggle: (id: string) => void;
    onEdit: (sale: Sale) => void;
    onDelete: (sale: Sale) => void;
    onPrint: (sale: Sale) => void;
}

/* Desktop table row (+ expandable detail row) */
function InvoiceRow({ sale, isOpen, onToggle, onEdit, onDelete, onPrint }: InvoiceItemProps) {
    const remaining = Number(sale.finalTotal || 0);
    const hasOutstanding = remaining > 0; // positive = customer still owes money
    const itemCount = sale.items?.length || 0;

    return (
        <>
            <tr
                className={`border-b border-slate-100 transition-colors ${isOpen ? "bg-slate-50" : "hover:bg-slate-50/60"}`}
            >
                <td className="px-4 py-4 align-middle">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{sale.billSerialNumber}</span>
                        <StatusBadge remaining={remaining} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{dateText(sale.createdAt)}</p>
                </td>

                <td className="px-4 py-4 align-middle">
                    <p className="max-w-[220px] truncate text-sm font-medium text-slate-900">
                        {sale.customer?.name || "Unknown customer"}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <Phone size={12} />
                        {sale.customer?.phone || "No phone"}
                    </p>
                </td>

                <td className="px-4 py-4 text-center align-middle text-sm text-slate-700">
                    {itemCount}
                </td>

                <td className="whitespace-nowrap px-4 py-4 text-right align-middle text-sm font-medium text-slate-900">
                    {money(sale.advancePaid)}
                </td>

                <td
                    className={`whitespace-nowrap px-4 py-4 text-right align-middle text-sm font-semibold ${hasOutstanding ? "text-red-700" : "text-emerald-700"}`}
                >
                    {money(sale.finalTotal)}
                </td>

                <td className="px-4 py-4 align-middle">
                    <RowActions
                        sale={sale}
                        isOpen={isOpen}
                        onToggle={onToggle}
                        onEdit={onEdit}
                        onDelete={onDelete}
                        onPrint={onPrint}
                    />
                </td>
            </tr>

            {isOpen && (
                <tr className="border-b border-slate-200 bg-slate-50">
                    <td colSpan={6} className="p-5">
                        <InvoiceDetails sale={sale} />
                    </td>
                </tr>
            )}
        </>
    );
}

// memo: collapsed rows don't re-render when another row is toggled.
const MemoInvoiceRow = memo(InvoiceRow);

/* Tablet / mobile card */
function InvoiceCard({ sale, isOpen, onToggle, onEdit, onDelete, onPrint }: InvoiceItemProps) {
    const remaining = Number(sale.finalTotal || 0);
    const hasOutstanding = remaining > 0;
    const itemCount = sale.items?.length || 0;

    return (
        <article
            className={`rounded-2xl border bg-white shadow-md shadow-slate-200/50 transition ${isOpen ? "border-indigo-300 ring-2 ring-indigo-500/10" : "border-slate-200 hover:border-indigo-200"}`}
        >
            <div className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="break-words font-semibold text-slate-900">
                            {sale.billSerialNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">{dateText(sale.createdAt)}</p>
                    </div>
                    <StatusBadge remaining={remaining} />
                </div>

                <div className="flex items-center gap-2.5">
                    <UserRound size={16} className="shrink-0 text-slate-400" />
                    <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                            {sale.customer?.name || "Unknown customer"}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                            <Phone size={12} />
                            {sale.customer?.phone || "No phone"}
                        </p>
                    </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                    <div className="min-w-0">
                        <dt className="text-xs text-slate-500">Advance paid</dt>
                        <dd className="mt-0.5 break-words text-sm font-semibold text-slate-900">
                            {money(sale.advancePaid)}
                        </dd>
                    </div>
                    <div className="min-w-0">
                        <dt className="text-xs text-slate-500">Remaining amount</dt>
                        <dd
                            className={`mt-0.5 break-words text-sm font-semibold ${hasOutstanding ? "text-red-700" : "text-emerald-700"}`}
                        >
                            {money(sale.finalTotal)}
                        </dd>
                    </div>
                </dl>

                <p className="text-xs text-slate-500">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                    {sale.sellerName ? ` · Seller: ${sale.sellerName}` : ""}
                </p>

                <RowActions
                    large
                    sale={sale}
                    isOpen={isOpen}
                    onToggle={onToggle}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onPrint={onPrint}
                />
            </div>

            {isOpen && (
                <div className="border-t border-slate-200 bg-slate-50 p-4">
                    <InvoiceDetails sale={sale} />
                </div>
            )}
        </article>
    );
}

// memo: collapsed cards don't re-render when another card is toggled.
const MemoInvoiceCard = memo(InvoiceCard);

/* ------------------------------------------------------------------ */
/* COMPONENTS: invoice details                                        */
/* ------------------------------------------------------------------ */

function InvoiceDetails({ sale }: { sale: Sale }) {
    const itemCount = sale.items?.length || 0;

    return (
        <div className="space-y-5">
            {/* Bill payment summary */}
            <section aria-label="Bill payment summary">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Wallet size={16} className="text-slate-500" />
                    Bill payment summary
                </h3>

                <dl className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    <BillValue
                        label="Total discount"
                        value={money(Number(sale.extraDiscount || 0) + Number(sale.discount || 0))}
                    />
                    <BillValue label="Exchange value" value={money(sale.exchangeValue)} />
                    <BillValue label="Advance paid" value={money(sale.advancePaid)} />
                </dl>
            </section>

            {/* Items */}
            <section aria-label="Items in this invoice">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Gem size={16} className="text-slate-500" />
                    Items in this invoice
                    <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {itemCount}
                    </span>
                </h3>

                {itemCount ? (
                    <div className="space-y-3">
                        {sale.items.map((item, index) => (
                            <SoldItemCard key={item.id} item={item} index={index} />
                        ))}
                    </div>
                ) : (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                        No item details were saved for this bill.
                    </div>
                )}
            </section>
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
        <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600">
                        {String(index + 1).padStart(2, "0")}
                    </span>

                    <div className="min-w-0">
                        <p className="break-words font-semibold text-slate-900">
                            {item.categoryName || item.description || "Jewellery item"}
                        </p>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono">
                                {item.itemCode || item.productCode || "No item code"}
                            </span>

                            {item.metal && (
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                                    {item.metal}
                                </span>
                            )}

                            {item.carat && (
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                                    {item.carat}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="sm:text-right">
                    <p className="text-xs font-medium text-slate-500">Item total</p>
                    <p className="mt-0.5 text-lg font-semibold text-slate-900">
                        {money(item.itemTotal)}
                    </p>
                </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-slate-100 p-4 sm:grid-cols-3 lg:grid-cols-6">
                <ItemMetric icon={<Scale size={14} />} label="Net weight" value={`${numeric(item.netWeight)} g`} />
                <ItemMetric icon={<Layers3 size={14} />} label="Wastage" value={`${numeric(item.wastagePercent, 2)}%`} />
                <ItemMetric icon={<Coins size={14} />} label="Wastage weight" value={`${numeric(item.wastageGram)} g`} />
                <ItemMetric icon={<Hammer size={14} />} label="Making" value={money(item.making)} />
                <ItemMetric icon={<UserRound size={14} />} label="Worker" value={item.workerName || "—"} />
                <ItemMetric icon={<Wallet size={14} />} label="Item advance" value={money(item.advance)} />
            </dl>

            {hasSubDetails && (
                <div className="space-y-4 border-t border-slate-100 p-4">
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

const FALLBACK_NAME: Record<DetailType, string> = {
    diamond: "Diamond",
    stone: "Stone",
    bead: "Bead",
};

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

    return (
        <section className="min-w-0">
            <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                {title}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {rows.length}
                </span>
            </h4>

            {/* Tablet / desktop: table */}
            <div className="hidden overflow-x-auto rounded-lg border border-slate-200 sm:block">
                <table className="w-full min-w-[560px] border-collapse text-left">
                    <thead>
                        <tr className="border-b border-slate-200 bg-slate-50">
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
                                className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60"
                            >
                                <td className="px-4 py-3 text-sm font-medium text-slate-900">
                                    {row.name || FALLBACK_NAME[type]}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-slate-600">
                                    {numeric(row.weight)} g
                                </td>
                                <td className="px-4 py-3 text-center text-sm text-slate-600">
                                    {row.quantity ?? "—"}
                                </td>
                                {isDiamond && (
                                    <>
                                        <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-slate-600">
                                            {money(row.rate)}
                                        </td>
                                        <td className="px-4 py-3 text-center text-sm text-slate-600">{row.color || "—"}</td>
                                        <td className="px-4 py-3 text-center text-sm text-slate-600">{row.clarity || "—"}</td>
                                        <td className="px-4 py-3 text-center text-sm text-slate-600">{row.cut || "—"}</td>
                                    </>
                                )}
                                <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-semibold text-slate-900">
                                    {money(row.price)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile: stacked rows, no horizontal scrolling */}
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 sm:hidden">
                {rows.map((row, index) => (
                    <li key={row.id || index} className="space-y-1.5 p-3">
                        <div className="flex items-start justify-between gap-3">
                            <p className="min-w-0 break-words text-sm font-medium text-slate-900">
                                {row.name || FALLBACK_NAME[type]}
                            </p>
                            <p className="shrink-0 text-sm font-semibold text-slate-900">
                                {money(row.price)}
                            </p>
                        </div>
                        <p className="text-xs text-slate-500">
                            Weight {numeric(row.weight)} g · Qty {row.quantity ?? "—"}
                        </p>
                        {isDiamond && (
                            <p className="text-xs text-slate-500">
                                Rate {money(row.rate)} · Color {row.color || "—"} · Clarity{" "}
                                {row.clarity || "—"} · Cut {row.cut || "—"}
                            </p>
                        )}
                    </li>
                ))}
            </ul>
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
        <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                {icon}
                {label}
            </dt>
            <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{value}</dd>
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
        <div className="px-4 py-3">
            <dt className="text-xs font-medium text-slate-500">{label}</dt>
            <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{value}</dd>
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
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !busy) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 sm:max-w-lg sm:rounded-2xl"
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
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
                    <Trash2 size={22} />
                </div>

                <h2 className="mt-4 text-lg font-semibold text-slate-900">Delete this bill?</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    Bill <span className="font-semibold text-slate-900">{sale.billSerialNumber}</span> for{" "}
                    <span className="font-semibold text-slate-900">
                        {sale.customer?.name || "Unknown customer"}
                    </span>{" "}
                    and its {sale.items?.length || 0} item(s) will be permanently removed. This cannot be undone.
                </p>

                {error && (
                    <p
                        role="alert"
                        className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                    >
                        {error}
                    </p>
                )}

                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        className={`${BTN_SECONDARY} ${BTN_SIZE_LG}`}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={busy}
                        className={`${BTN_DANGER} ${BTN_SIZE_LG}`}
                    >
                        {busy && <Loader2 size={16} className="animate-spin" />}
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
            <span className="mb-1 block text-xs font-semibold text-slate-600">
                {label}
            </span>
            {children}
        </label>
    );
}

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
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">Edit bill</h2>
                        <p className="text-sm text-slate-500">{sale.billSerialNumber}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        aria-label="Close"
                        title="Close"
                        className={`rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40 ${FOCUS}`}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="space-y-5 px-5 py-5 sm:px-6">
                    <fieldset>
                        <legend className="mb-2 text-sm font-semibold text-slate-900">Customer</legend>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="Customer name">
                                <input className={INPUT_CLS} value={form.customerName} onChange={set("customerName")} />
                            </Field>
                            <Field label="Phone">
                                <input className={INPUT_CLS} value={form.customerPhone} onChange={set("customerPhone")} inputMode="tel" />
                            </Field>
                        </div>
                    </fieldset>

                    <fieldset>
                        <legend className="mb-2 text-sm font-semibold text-slate-900">Payment</legend>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="Discount (Rs.)">
                                <input className={INPUT_CLS} type="number" min="0" step="0.01" inputMode="decimal" value={form.discount} onChange={set("discount")} />
                            </Field>
                            <Field label="Extra discount (Rs.)">
                                <input className={INPUT_CLS} type="number" min="0" step="0.01" inputMode="decimal" value={form.extraDiscount} onChange={set("extraDiscount")} />
                            </Field>
                            <Field label="Exchange value (Rs.)">
                                <input className={INPUT_CLS} type="number" min="0" step="0.01" inputMode="decimal" value={form.exchangeValue} onChange={set("exchangeValue")} />
                            </Field>
                            <Field label="Advance paid (Rs.)">
                                <input className={INPUT_CLS} type="number" min="0" step="0.01" inputMode="decimal" value={form.advancePaid} onChange={set("advancePaid")} />
                            </Field>
                        </div>
                    </fieldset>

                    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                        <span className="font-medium text-slate-600">
                            {estimatedRemaining < 0 ? "Overpaid (new)" : "Remaining (new)"}
                        </span>
                        <span className={`font-semibold ${estimatedRemaining > 0 ? "text-red-700" : "text-emerald-700"}`}>
                            {money(Math.abs(estimatedRemaining))}
                        </span>
                    </div>

                    {error && (
                        <p
                            role="alert"
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                        >
                            {error}
                        </p>
                    )}
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        className={`${BTN_SECONDARY} ${BTN_SIZE_LG}`}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={busy}
                        className={`${BTN_PRIMARY} ${BTN_SIZE_LG}`}
                    >
                        {busy && <Loader2 size={16} className="animate-spin" />}
                        Save changes
                    </button>
                </div>
            </form>
        </Modal>
    );
}