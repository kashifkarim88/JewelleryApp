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
    Layers3, Pencil, Printer, Trash2, MoreVertical, RotateCcw,
    PackageCheck, CalendarCheck, Users,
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
    status?: string | null; // "sold" (default) or "returned"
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

/** One diamond / stone / bead row as sent to the server. */
interface UpdateDetailPayload {
    id?: string;
    name: string;
    weight: number | null;
    quantity: number | null;
    price: number | null;
    rate: number | null;
    color: string;
    clarity: string;
    cut: string;
}

/** One bill item as sent to the server. */
interface UpdateItemPayload {
    id: string;
    categoryName: string;
    description: string;
    metal: string;
    carat: string;
    workerName: string;
    netWeight: number;
    wastagePercent: number;
    wastageGram: number;
    making: number;
    stonesTotal: number;
    itemTotal: number;
    advance: number;
    diamondDetails: UpdateDetailPayload[];
    stoneDetails: UpdateDetailPayload[];
    beadDetails: UpdateDetailPayload | null;
}

interface UpdateSalePayload {
    customerName: string;
    customerPhone: string;
    sellerName: string;
    orderNumber: string;
    discount: number;
    extraDiscount: number;
    exchangeValue: number;
    advancePaid: number;
    items: UpdateItemPayload[];
}

/** Items one seller sold today. */
interface SellerCount {
    name: string;
    items: number;
}

/** Figures for the "today" cards. */
interface TodayStats {
    itemsToday: number;
    sellers: SellerCount[];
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

const isReturned = (item: { status?: string | null }) =>
    String(item.status ?? "").toLowerCase() === "returned";

/** Items that still count on the bill (everything not returned). */
const soldItems = (sale: Sale) => (sale.items || []).filter((item) => !isReturned(item));

const dateText = (value: string) =>
    new Date(value).toLocaleString("en-PK", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });

/** Today's date as YYYY-MM-DD in the device's local time (what <input type="date"> uses). */
const todayString = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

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

const itemUrl = (bill: string, itemId: string) =>
    `${billUrl(bill)}/items/${encodeURIComponent(itemId)}`;

const returnItem = (bill: string, itemId: string) =>
    request(itemUrl(bill, itemId), {
        method: "PATCH",
        body: JSON.stringify({ status: "returned" }),
    });

const deleteItem = (bill: string, itemId: string) =>
    request(itemUrl(bill, itemId), { method: "DELETE" });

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
    const cart: CartItem[] = soldItems(sale).map((item) => ({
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
/* TODAY'S STATS: items sold today, and per seller                     */
/*                                                                    */
/* The invoice list is paginated and filterable, so it can't be used   */
/* to count "today". This hook asks the same endpoint for today's      */
/* bills only (from = to = today) and counts items itself. It is       */
/* independent of the search / date filters on the page.               */
/* Returned items are not counted.                                     */
/* ------------------------------------------------------------------ */

const TODAY_PAGE_SIZE = 100;
const TODAY_MAX_PAGES = 50; // safety stop: 5,000 bills in one day

async function fetchTodayStats(signal: AbortSignal): Promise<TodayStats> {
    const today = todayString();
    const bills = new Map<string, Sale>();

    let page = 1;
    let pages = 1;

    do {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(TODAY_PAGE_SIZE),
            from: today,
            to: today,
        });

        const response = await fetch(`/api/sales-history?${params.toString()}`, {
            cache: "no-store",
            signal,
        });
        const result: ApiResult = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Failed to load today's sales.");
        }

        for (const sale of result.data || []) bills.set(sale.billSerialNumber, sale);

        pages = pageCount(result);
        page += 1;
    } while (page <= pages && page <= TODAY_MAX_PAGES);

    const perSeller = new Map<string, number>();
    let itemsToday = 0;

    for (const sale of bills.values()) {
        const count = soldItems(sale).length;
        if (count === 0) continue;

        const name = sale.sellerName?.trim() || "No seller";
        perSeller.set(name, (perSeller.get(name) || 0) + count);
        itemsToday += count;
    }

    const sellers = Array.from(perSeller, ([name, items]) => ({ name, items })).sort(
        (a, b) => b.items - a.items || a.name.localeCompare(b.name)
    );

    return { itemsToday, sellers };
}

function useTodayStats() {
    const [stats, setStats] = useState<TodayStats | null>(null);
    const [error, setError] = useState(false);
    const abortRef = useRef<AbortController | null>(null);

    const load = useCallback(async () => {
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        try {
            const next = await fetchTodayStats(controller.signal);
            if (controller.signal.aborted) return;
            setStats(next);
            setError(false);
        } catch {
            if (controller.signal.aborted) return;
            setError(true); // keep showing the last good numbers, if any
        }
    }, []);

    // NOTE: takes no arguments on purpose (same reason as `reload` above).
    const reload = useCallback(() => {
        void load();
    }, [load]);

    useEffect(() => {
        void load();
        return () => abortRef.current?.abort();
    }, [load]);

    // Coming back to the tab: pick up new sales (and the next day, after midnight).
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === "visible") void load();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
    }, [load]);

    return { stats, error, reload };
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
    "h-11 w-full rounded-xl border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 read-only:bg-slate-50 read-only:text-slate-500";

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

    const {
        stats: todayStats,
        error: todayError,
        reload: reloadToday,
    } = useTodayStats();

    // Refresh the invoice list and today's numbers together.
    const refreshAll = useCallback(() => {
        reload();
        reloadToday();
    }, [reload, reloadToday]);

    // Only one invoice expanded at a time.
    const [expanded, setExpanded] = useState<string | null>(null);
    const toggle = useCallback(
        (id: string) => setExpanded((prev) => (prev === id ? null : id)),
        []
    );

    const [editing, setEditing] = useState<Sale | null>(null);
    const [deleting, setDeleting] = useState<Sale | null>(null);
    const [printingSale, setPrintingSale] = useState<Sale | null>(null);
    const [itemAction, setItemAction] = useState<{
        type: "return" | "delete";
        sale: Sale;
        item: SoldItem;
    } | null>(null);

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

    const openPrint = useCallback((sale: Sale) => {
        // Nothing to print when every item on the bill was returned.
        if ((sale.items?.length || 0) > 0 && soldItems(sale).length === 0) return;
        setPrintingSale(sale);
    }, []);

    const openReturnItem = useCallback(
        (sale: Sale, item: SoldItem) => setItemAction({ type: "return", sale, item }),
        []
    );
    const openDeleteItem = useCallback(
        (sale: Sale, item: SoldItem) => setItemAction({ type: "delete", sale, item }),
        []
    );

    const openEdit = useCallback((sale: Sale) => setEditing(sale), []);
    const openDelete = useCallback((sale: Sale) => setDeleting(sale), []);

    const handleSave = async (payload: UpdateSalePayload) => {
        if (!editing) return;
        await updateSale(editing.billSerialNumber, payload);
        clearSalesHistoryCache(); // our own change: never show a stale copy
        setEditing(null);
        refreshAll();
    };

    const handleDelete = async () => {
        if (!deleting) return;
        await deleteSale(deleting.billSerialNumber);
        clearSalesHistoryCache();
        setDeleting(null);
        setExpanded(null);
        reloadToday();

        // Deleted the last bill on this page: step back one page.
        // (If bills vanish elsewhere, the hook also clamps to the last page.)
        if (sales.length === 1 && page > 1) setPage(page - 1);
        else reload();
    };

    const handleItemAction = async () => {
        if (!itemAction) return;
        const { type, sale, item } = itemAction;

        if (type === "return") await returnItem(sale.billSerialNumber, item.id);
        else await deleteItem(sale.billSerialNumber, item.id);

        clearSalesHistoryCache(); // totals changed: never show a stale copy
        setItemAction(null);
        refreshAll();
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
                <PageHeader loading={loading || refreshing} onRefresh={refreshAll} />

                {!error && (
                    <SalesStatsBar
                        totalItemsSold={summary?.totalItems}
                        today={todayStats}
                        todayError={todayError}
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

            {printingSale && (() => {
                const printData = saleToPrintData(printingSale);
                return <PrintInvoice {...printData} />;
            })()}
        </main>
    );
}

/* ------------------------------------------------------------------ */
/* COMPONENTS: page header, stats, filters, pagination, states         */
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

/**
 * Three cards: total items sold, items sold today, and today's items per seller.
 */
function SalesStatsBar({
    totalItemsSold,
    today,
    todayError,
}: {
    totalItemsSold: number | undefined;
    today: TodayStats | null;
    todayError: boolean;
}) {
    const fmt = (n: number | undefined | null) =>
        n === undefined || n === null ? "—" : n.toLocaleString("en-PK");

    return (
        <section
            aria-label="Items sold"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.6fr]"
        >
            <StatCard
                icon={<PackageCheck size={18} />}
                label="Total items sold"
                value={fmt(totalItemsSold)}
                hint="All bills"
            />

            <StatCard
                icon={<CalendarCheck size={18} />}
                label="Items sold today"
                value={today ? fmt(today.itemsToday) : "—"}
                hint={todayError ? "Couldn't refresh today's figures" : "Since midnight"}
                hintIsError={todayError}
            />

            <SellersTodayCard today={today} error={todayError} />
        </section>
    );
}

function StatCard({
    icon,
    label,
    value,
    hint,
    hintIsError,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    hint: string;
    hintIsError?: boolean;
}) {
    return (
        <div className="min-w-0 rounded-2xl border border-white/80 bg-white/90 p-4 shadow-lg shadow-slate-200/50 backdrop-blur-sm sm:p-5">
            <div className="flex items-center gap-2 text-slate-500">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    {icon}
                </span>
                <p className="text-sm font-medium">{label}</p>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
            <p className={`mt-1 text-xs ${hintIsError ? "font-medium text-red-600" : "text-slate-500"}`}>
                {hint}
            </p>
        </div>
    );
}

function SellersTodayCard({
    today,
    error,
}: {
    today: TodayStats | null;
    error: boolean;
}) {
    const sellers = today?.sellers || [];

    return (
        <div className="min-w-0 rounded-2xl border border-white/80 bg-white/90 p-4 shadow-lg shadow-slate-200/50 backdrop-blur-sm sm:col-span-2 sm:p-5 lg:col-span-1">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-500">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Users size={18} />
                    </span>
                    <p className="text-sm font-medium">Sold today by seller</p>
                </div>
                {error && (
                    <span className="text-xs font-medium text-red-600">Couldn't refresh</span>
                )}
            </div>

            {!today ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                    {error ? (
                        "Today's sales could not be loaded."
                    ) : (
                        <>
                            <Loader2 size={14} className="animate-spin" />
                            Loading today's sales…
                        </>
                    )}
                </p>
            ) : sellers.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No items sold yet today.</p>
            ) : (
                <ul className="mt-3 max-h-36 divide-y divide-slate-100 overflow-y-auto pr-1">
                    {sellers.map((seller) => (
                        <li
                            key={seller.name}
                            className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0"
                        >
                            <span className="flex min-w-0 items-center gap-2">
                                <UserRound size={14} className="shrink-0 text-slate-400" />
                                <span className="truncate text-sm font-medium text-slate-800">
                                    {seller.name}
                                </span>
                            </span>
                            <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                                {seller.items.toLocaleString("en-PK")} {seller.items === 1 ? "item" : "items"}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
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
    const allReturned = (sale.items?.length || 0) > 0 && soldItems(sale).length === 0;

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
                disabled={allReturned}
                title={allReturned ? "All items on this bill were returned" : "Print this invoice"}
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
    onReturnItem: (sale: Sale, item: SoldItem) => void;
    onDeleteItem: (sale: Sale, item: SoldItem) => void;
}

/* Desktop table row (+ expandable detail row) */
function InvoiceRow({ sale, isOpen, onToggle, onEdit, onDelete, onPrint, onReturnItem, onDeleteItem }: InvoiceItemProps) {
    const remaining = Number(sale.finalTotal || 0);
    const hasOutstanding = remaining > 0; // positive = customer still owes money
    const itemCount = sale.items?.length || 0;
    const returnedCount = (sale.items || []).filter(isReturned).length;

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

                <td className="px-4 py-4 align-middle">
                    <p className="max-w-[160px] truncate text-sm text-slate-700">
                        {sale.sellerName || "—"}
                    </p>
                </td>

                <td className="px-4 py-4 text-center align-middle text-sm text-slate-700">
                    {itemCount}
                    {returnedCount > 0 && (
                        <span className="block text-xs font-medium text-red-600">
                            {returnedCount} returned
                        </span>
                    )}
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
                    <td colSpan={7} className="p-5">
                        <InvoiceDetails sale={sale} onReturnItem={onReturnItem} onDeleteItem={onDeleteItem} />
                    </td>
                </tr>
            )}
        </>
    );
}

// memo: collapsed rows don't re-render when another row is toggled.
const MemoInvoiceRow = memo(InvoiceRow);

/* Tablet / mobile card */
function InvoiceCard({ sale, isOpen, onToggle, onEdit, onDelete, onPrint, onReturnItem, onDeleteItem }: InvoiceItemProps) {
    const remaining = Number(sale.finalTotal || 0);
    const hasOutstanding = remaining > 0;
    const itemCount = sale.items?.length || 0;
    const returnedCount = (sale.items || []).filter(isReturned).length;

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
                    {returnedCount > 0 && (
                        <span className="font-medium text-red-600"> · {returnedCount} returned</span>
                    )}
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
                    <InvoiceDetails sale={sale} onReturnItem={onReturnItem} onDeleteItem={onDeleteItem} />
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

function InvoiceDetails({
    sale,
    onReturnItem,
    onDeleteItem,
}: {
    sale: Sale;
    onReturnItem: (sale: Sale, item: SoldItem) => void;
    onDeleteItem: (sale: Sale, item: SoldItem) => void;
}) {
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
                            <SoldItemCard
                                key={item.id}
                                item={item}
                                index={index}
                                onReturn={(it) => onReturnItem(sale, it)}
                                onDelete={(it) => onDeleteItem(sale, it)}
                            />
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
    onReturn,
    onDelete,
}: {
    item: SoldItem;
    index: number;
    onReturn: (item: SoldItem) => void;
    onDelete: (item: SoldItem) => void;
}) {
    const returned = isReturned(item);
    const divider = returned ? "border-red-100" : "border-slate-100";

    const hasSubDetails =
        (item.diamondDetails?.length || 0) > 0 ||
        (item.stoneDetails?.length || 0) > 0 ||
        Boolean(item.beadDetails);

    return (
        <div
            className={`rounded-lg border ${returned ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"}`}
        >
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                    <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${returned ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}
                    >
                        {String(index + 1).padStart(2, "0")}
                    </span>

                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <p className={`break-words font-semibold ${returned ? "text-red-800" : "text-slate-900"}`}>
                                {item.categoryName || item.description || "Jewellery item"}
                            </p>
                            {returned && (
                                <span className="inline-flex items-center rounded-full border border-red-200 bg-white px-2 py-0.5 text-xs font-semibold text-red-700">
                                    Returned
                                </span>
                            )}
                        </div>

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

                <div className="flex flex-col gap-2 sm:items-end">
                    <div className="sm:text-right">
                        <p className="text-xs font-medium text-slate-500">Item total</p>
                        <p
                            className={`mt-0.5 text-lg font-semibold ${returned ? "text-red-700 line-through" : "text-slate-900"}`}
                        >
                            {money(item.itemTotal)}
                        </p>
                    </div>

                    {returned ? (
                        <button
                            type="button"
                            onClick={() => onDelete(item)}
                            className={`${BTN_DANGER} h-9 px-3`}
                        >
                            <Trash2 size={15} />
                            Delete item
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => onReturn(item)}
                            className={`${BTN_SECONDARY} h-9 px-3`}
                        >
                            <RotateCcw size={15} />
                            Return item
                        </button>
                    )}
                </div>
            </div>

            <dl className={`grid grid-cols-2 gap-x-4 gap-y-4 border-t ${divider} p-4 sm:grid-cols-3 lg:grid-cols-6`}>
                <ItemMetric icon={<Scale size={14} />} label="Net weight" value={`${numeric(item.netWeight)} g`} />
                <ItemMetric icon={<Layers3 size={14} />} label="Wastage" value={`${numeric(item.wastagePercent, 2)}%`} />
                <ItemMetric icon={<Coins size={14} />} label="Wastage weight" value={`${numeric(item.wastageGram)} g`} />
                <ItemMetric icon={<Hammer size={14} />} label="Making" value={money(item.making)} />
                <ItemMetric icon={<UserRound size={14} />} label="Worker" value={item.workerName || "—"} />
                <ItemMetric icon={<Wallet size={14} />} label="Item advance" value={money(item.advance)} />
            </dl>

            {hasSubDetails && (
                <div className={`space-y-4 border-t ${divider} p-4`}>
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
    wide,
    children,
}: {
    title: string;
    onClose: () => void;
    busy?: boolean;
    /** Wide dialogs keep their header/footer fixed and scroll only the body. */
    wide?: boolean;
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
                className={`max-h-[92vh] w-full rounded-t-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 sm:rounded-2xl ${wide
                    ? "flex flex-col overflow-hidden sm:max-w-4xl"
                    : "overflow-y-auto sm:max-w-lg"
                    }`}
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

function ConfirmActionDialog({
    title,
    message,
    confirmLabel,
    icon,
    danger,
    onCancel,
    onConfirm,
}: {
    title: string;
    message: string;
    confirmLabel: string;
    icon: React.ReactNode;
    danger?: boolean;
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
            setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
            setBusy(false);
        }
    };

    return (
        <Modal title={title} onClose={onCancel} busy={busy}>
            <div className="p-5 sm:p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
                    {icon}
                </div>

                <h2 className="mt-4 text-lg font-semibold text-slate-900">{title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{message}</p>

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
                        className={`${danger ? BTN_DANGER : BTN_PRIMARY} ${BTN_SIZE_LG}`}
                    >
                        {busy && <Loader2 size={16} className="animate-spin" />}
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/* ------------------------------------------------------------------ */
/* EDIT BILL: form model, conversion helpers, validation               */
/* ------------------------------------------------------------------ */

const num = (v: string | number | null | undefined) => Number(v || 0);

/** Every field is kept as a string while typing; converted on submit. */
interface DetailForm {
    id?: string;
    name: string;
    weight: string;
    quantity: string;
    price: string;
    rate: string;
    color: string;
    clarity: string;
    cut: string;
}

interface ItemForm {
    id: string;
    code: string; // read-only: identifies the stock item
    categoryName: string;
    description: string;
    metal: string;
    carat: string;
    workerName: string;
    netWeight: string;
    wastagePercent: string;
    wastageGram: string;
    making: string;
    stonesTotal: string;
    itemTotal: string;
    advance: string;
    diamondDetails: DetailForm[];
    stoneDetails: DetailForm[];
    beadDetails: DetailForm | null;
}

interface BillForm {
    customerName: string;
    customerPhone: string;
    sellerName: string;
    orderNumber: string;
    discount: string;
    extraDiscount: string;
    exchangeValue: string;
    advancePaid: string;
    items: ItemForm[];
}

type ItemFieldKey = Exclude<
    keyof ItemForm,
    "id" | "code" | "diamondDetails" | "stoneDetails" | "beadDetails"
>;

const text = (v: unknown) => (v === null || v === undefined ? "" : String(v));

const toDetailForm = (d: Detail): DetailForm => ({
    id: d.id,
    name: text(d.name),
    weight: text(d.weight),
    quantity: text(d.quantity),
    price: text(d.price),
    rate: text(d.rate),
    color: text(d.color),
    clarity: text(d.clarity),
    cut: text(d.cut),
});

const toItemForm = (item: SoldItem): ItemForm => ({
    id: item.id,
    code: item.itemCode || item.productCode || "",
    categoryName: text(item.categoryName),
    description: text(item.description),
    metal: text(item.metal),
    carat: text(item.carat),
    workerName: text(item.workerName),
    netWeight: text(item.netWeight),
    wastagePercent: text(item.wastagePercent),
    wastageGram: text(item.wastageGram),
    making: text(item.making),
    stonesTotal: text(item.stonesTotal),
    itemTotal: text(item.itemTotal),
    advance: text(item.advance),
    diamondDetails: (item.diamondDetails || []).map(toDetailForm),
    stoneDetails: (item.stoneDetails || []).map(toDetailForm),
    beadDetails: item.beadDetails ? toDetailForm(item.beadDetails) : null,
});

const buildForm = (sale: Sale): BillForm => ({
    customerName: sale.customer?.name || "",
    customerPhone: sale.customer?.phone || "",
    sellerName: text(sale.sellerName),
    orderNumber: text(sale.orderNumber),
    discount: String(num(sale.discount)),
    extraDiscount: String(num(sale.extraDiscount)),
    exchangeValue: String(num(sale.exchangeValue)),
    advancePaid: String(num(sale.advancePaid)),
    items: soldItems(sale).map(toItemForm), // returned items are not editable
});

// Required numbers: empty means 0. Optional numbers: empty means "not set".
const reqNum = (v: string) => (v.trim() === "" ? 0 : Number(v));
const optNum = (v: string) => (v.trim() === "" ? null : Number(v));

const toDetailPayload = (d: DetailForm): UpdateDetailPayload => ({
    id: d.id,
    name: d.name.trim(),
    weight: optNum(d.weight),
    quantity: optNum(d.quantity),
    price: optNum(d.price),
    rate: optNum(d.rate),
    color: d.color.trim(),
    clarity: d.clarity.trim(),
    cut: d.cut.trim(),
});

const toItemPayload = (i: ItemForm): UpdateItemPayload => ({
    id: i.id,
    categoryName: i.categoryName.trim(),
    description: i.description.trim(),
    metal: i.metal.trim(),
    carat: i.carat.trim(),
    workerName: i.workerName.trim(),
    netWeight: reqNum(i.netWeight),
    wastagePercent: reqNum(i.wastagePercent),
    wastageGram: reqNum(i.wastageGram),
    making: reqNum(i.making),
    stonesTotal: reqNum(i.stonesTotal),
    itemTotal: reqNum(i.itemTotal),
    advance: reqNum(i.advance),
    diamondDetails: i.diamondDetails.map(toDetailPayload),
    stoneDetails: i.stoneDetails.map(toDetailPayload),
    beadDetails: i.beadDetails ? toDetailPayload(i.beadDetails) : null,
});

const isBad = (n: number | null) => n !== null && (!Number.isFinite(n) || n < 0);

/** Returns an error message, or null when the payload is valid. */
function validatePayload(p: UpdateSalePayload): string | null {
    if (!p.customerName) return "Customer name is required.";
    if ([p.discount, p.extraDiscount, p.exchangeValue, p.advancePaid].some(isBad))
        return "Bill amounts must be zero or more.";

    for (const [index, item] of p.items.entries()) {
        const label = `Item ${index + 1}`;
        const values = [
            item.netWeight, item.wastagePercent, item.wastageGram, item.making,
            item.stonesTotal, item.itemTotal, item.advance,
        ];
        if (values.some(isBad))
            return `${label}: weights and amounts must be zero or more.`;

        const rows = [
            ...item.diamondDetails,
            ...item.stoneDetails,
            ...(item.beadDetails ? [item.beadDetails] : []),
        ];
        for (const row of rows) {
            if ([row.weight, row.quantity, row.price, row.rate].some(isBad))
                return `${label}: weights, quantities and prices must be zero or more.`;
            if (row.quantity !== null && !Number.isInteger(row.quantity))
                return `${label}: quantity must be a whole number.`;
        }
    }
    return null;
}

/* ------------------------------------------------------------------ */
/* EDIT BILL: small form controls                                      */
/* ------------------------------------------------------------------ */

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

function TextField({
    label,
    value,
    onChange,
    readOnly,
    inputMode,
    maxLength = 200,
}: {
    label: string;
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    inputMode?: "text" | "tel";
    maxLength?: number;
}) {
    return (
        <Field label={label}>
            <input
                className={INPUT_CLS}
                value={value}
                readOnly={readOnly}
                maxLength={maxLength}
                inputMode={inputMode}
                autoComplete="off"
                onChange={(e) => onChange?.(e.target.value)}
            />
        </Field>
    );
}

function NumberField({
    label,
    value,
    onChange,
    integer,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    integer?: boolean;
}) {
    return (
        <Field label={label}>
            <input
                className={INPUT_CLS}
                type="number"
                min="0"
                step={integer ? "1" : "any"}
                inputMode={integer ? "numeric" : "decimal"}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                // Stops the mouse wheel from silently changing a focused number.
                onWheel={(e) => e.currentTarget.blur()}
            />
        </Field>
    );
}

/* ------------------------------------------------------------------ */
/* EDIT BILL: diamond / stone / bead rows                              */
/* ------------------------------------------------------------------ */

function DetailEditor({
    type,
    row,
    label,
    onChange,
}: {
    type: DetailType;
    row: DetailForm;
    label: string;
    onChange: (next: DetailForm) => void;
}) {
    const isDiamond = type === "diamond";
    const set = (key: Exclude<keyof DetailForm, "id">) => (value: string) =>
        onChange({ ...row, [key]: value });

    return (
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
            <p className="mb-2 text-xs font-semibold text-slate-600">{label}</p>
            <div className={`grid grid-cols-2 gap-3 ${type === "bead" ? "sm:grid-cols-3" : "sm:grid-cols-4"}`}>
                {type !== "bead" && (
                    <TextField label="Name" value={row.name} onChange={set("name")} />
                )}
                <NumberField label="Weight (g)" value={row.weight} onChange={set("weight")} />
                <NumberField label="Quantity" value={row.quantity} onChange={set("quantity")} integer />
                <NumberField label="Price (Rs.)" value={row.price} onChange={set("price")} />
                {isDiamond && (
                    <>
                        <NumberField label="Rate (Rs.)" value={row.rate} onChange={set("rate")} />
                        <TextField label="Color" value={row.color} onChange={set("color")} maxLength={50} />
                        <TextField label="Clarity" value={row.clarity} onChange={set("clarity")} maxLength={50} />
                        <TextField label="Cut" value={row.cut} onChange={set("cut")} maxLength={50} />
                    </>
                )}
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* EDIT BILL: one item (collapsible)                                   */
/* ------------------------------------------------------------------ */

function ItemEditor({
    index,
    item,
    defaultOpen,
    onChange,
}: {
    index: number;
    item: ItemForm;
    defaultOpen: boolean;
    onChange: (next: ItemForm) => void;
}) {
    const set = (key: ItemFieldKey) => (value: string) =>
        onChange({ ...item, [key]: value } as ItemForm);

    const setRow = (
        kind: "diamondDetails" | "stoneDetails",
        rowIndex: number,
        next: DetailForm
    ) =>
        onChange({
            ...item,
            [kind]: item[kind].map((row, i) => (i === rowIndex ? next : row)),
        });

    const title = item.categoryName || item.description || "Jewellery item";

    return (
        <details
            open={defaultOpen}
            className="group rounded-xl border border-slate-200 bg-white"
        >
            <summary
                className={`flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 ${FOCUS} [&::-webkit-details-marker]:hidden`}
            >
                <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600">
                        {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-900">{title}</span>
                        <span className="block truncate font-mono text-xs text-slate-500">
                            {item.code || "No item code"}
                        </span>
                    </span>
                </span>

                <span className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-semibold text-slate-900">{money(item.itemTotal)}</span>
                    <ChevronDown
                        size={16}
                        className="text-slate-500 transition-transform group-open:rotate-180"
                    />
                </span>
            </summary>

            <div className="space-y-5 border-t border-slate-100 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <TextField label="Item code (locked)" value={item.code} readOnly />
                    <TextField label="Category" value={item.categoryName} onChange={set("categoryName")} />
                    <TextField label="Description" value={item.description} onChange={set("description")} />
                    <TextField label="Metal" value={item.metal} onChange={set("metal")} maxLength={50} />
                    <TextField label="Carat" value={item.carat} onChange={set("carat")} maxLength={50} />
                    <TextField label="Worker" value={item.workerName} onChange={set("workerName")} />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    <NumberField label="Net weight (g)" value={item.netWeight} onChange={set("netWeight")} />
                    <NumberField label="Wastage (%)" value={item.wastagePercent} onChange={set("wastagePercent")} />
                    <NumberField label="Wastage weight (g)" value={item.wastageGram} onChange={set("wastageGram")} />
                    <NumberField label="Making (Rs.)" value={item.making} onChange={set("making")} />
                    <NumberField label="Stones total (Rs.)" value={item.stonesTotal} onChange={set("stonesTotal")} />
                    <NumberField label="Item advance (Rs.)" value={item.advance} onChange={set("advance")} />
                    <NumberField label="Item total (Rs.)" value={item.itemTotal} onChange={set("itemTotal")} />
                </div>

                {item.diamondDetails.length > 0 && (
                    <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                            Diamond details
                        </h4>
                        {item.diamondDetails.map((row, i) => (
                            <DetailEditor
                                key={row.id ?? i}
                                type="diamond"
                                label={`Diamond ${i + 1}`}
                                row={row}
                                onChange={(next) => setRow("diamondDetails", i, next)}
                            />
                        ))}
                    </div>
                )}

                {item.stoneDetails.length > 0 && (
                    <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                            Stone details
                        </h4>
                        {item.stoneDetails.map((row, i) => (
                            <DetailEditor
                                key={row.id ?? i}
                                type="stone"
                                label={`Stone ${i + 1}`}
                                row={row}
                                onChange={(next) => setRow("stoneDetails", i, next)}
                            />
                        ))}
                    </div>
                )}

                {item.beadDetails && (
                    <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                            Bead details
                        </h4>
                        <DetailEditor
                            type="bead"
                            label="Bead"
                            row={item.beadDetails}
                            onChange={(next) => onChange({ ...item, beadDetails: next })}
                        />
                    </div>
                )}

                <p className="text-xs text-slate-500">
                    Item total is saved exactly as entered. If you change weights, making or stone prices,
                    update the item total too.
                </p>
            </div>
        </details>
    );
}

/* ------------------------------------------------------------------ */
/* EDIT BILL: dialog                                                   */
/* ------------------------------------------------------------------ */

function EditBillModal({
    sale,
    onCancel,
    onSave,
}: {
    sale: Sale;
    onCancel: () => void;
    onSave: (payload: UpdateSalePayload) => Promise<void>;
}) {
    const [form, setForm] = useState<BillForm>(() => buildForm(sale));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const setField = (key: Exclude<keyof BillForm, "items">) => (value: string) =>
        setForm((f) => ({ ...f, [key]: value }));

    const setItem = (index: number, next: ItemForm) =>
        setForm((f) => ({
            ...f,
            items: f.items.map((item, i) => (i === index ? next : item)),
        }));

    // Remaining = items - discounts - exchange - advance, so the change in each
    // field moves the remaining balance by the same amount. The server
    // recalculates this itself; this value is only a live preview.
    const estimatedRemaining = useMemo(() => {
        const oldItems = soldItems(sale).reduce((sum, i) => sum + num(i.itemTotal), 0);
        const newItems = form.items.reduce((sum, i) => sum + num(i.itemTotal), 0);

        const delta =
            (newItems - oldItems) +
            num(sale.discount) + num(sale.extraDiscount) - num(form.discount) - num(form.extraDiscount) +
            (num(sale.exchangeValue) - num(form.exchangeValue)) +
            (num(sale.advancePaid) - num(form.advancePaid));
        return num(sale.finalTotal) + delta;
    }, [form, sale]);

    const returnedCount = (sale.items?.length || 0) - form.items.length;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy) return;
        setError("");

        const payload: UpdateSalePayload = {
            customerName: form.customerName.trim(),
            customerPhone: form.customerPhone.trim(),
            sellerName: form.sellerName.trim(),
            orderNumber: form.orderNumber.trim(),
            discount: reqNum(form.discount),
            extraDiscount: reqNum(form.extraDiscount),
            exchangeValue: reqNum(form.exchangeValue),
            advancePaid: reqNum(form.advancePaid),
            items: form.items.map(toItemPayload),
        };

        const problem = validatePayload(payload);
        if (problem) return setError(problem);

        setBusy(true);
        try {
            await onSave(payload);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save changes.");
            setBusy(false);
        }
    };

    return (
        <Modal title="Edit bill" onClose={onCancel} busy={busy} wide>
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
                <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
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

                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
                    <fieldset>
                        <legend className="mb-2 text-sm font-semibold text-slate-900">Customer and bill</legend>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <TextField label="Customer name" value={form.customerName} onChange={setField("customerName")} />
                            <TextField label="Phone" value={form.customerPhone} onChange={setField("customerPhone")} inputMode="tel" maxLength={30} />
                            <TextField label="Seller" value={form.sellerName} onChange={setField("sellerName")} />
                            <TextField label="Order number" value={form.orderNumber} onChange={setField("orderNumber")} maxLength={50} />
                        </div>
                    </fieldset>

                    <fieldset>
                        <legend className="mb-2 text-sm font-semibold text-slate-900">Payment</legend>
                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <NumberField label="Discount (Rs.)" value={form.discount} onChange={setField("discount")} />
                            <NumberField label="Extra discount (Rs.)" value={form.extraDiscount} onChange={setField("extraDiscount")} />
                            <NumberField label="Exchange value (Rs.)" value={form.exchangeValue} onChange={setField("exchangeValue")} />
                            <NumberField label="Advance paid (Rs.)" value={form.advancePaid} onChange={setField("advancePaid")} />
                        </div>
                    </fieldset>

                    <section aria-label="Items in this bill">
                        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <Gem size={16} className="text-slate-500" />
                            Items
                            <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                {form.items.length}
                            </span>
                        </h3>

                        {returnedCount > 0 && (
                            <p className="mb-2 text-xs font-medium text-red-600">
                                {returnedCount} returned item(s) are not shown and can't be edited.
                            </p>
                        )}

                        {form.items.length ? (
                            <div className="space-y-3">
                                {form.items.map((item, index) => (
                                    <ItemEditor
                                        key={item.id}
                                        index={index}
                                        item={item}
                                        defaultOpen={index === 0}
                                        onChange={(next) => setItem(index, next)}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                                {returnedCount > 0
                                    ? "All items on this bill were returned."
                                    : "No item details were saved for this bill."}
                            </div>
                        )}
                    </section>
                </div>

                <div className="shrink-0 space-y-3 border-t border-slate-200 px-5 py-4 sm:px-6">
                    {error && (
                        <p
                            role="alert"
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                        >
                            {error}
                        </p>
                    )}

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm sm:justify-start">
                            <span className="font-medium text-slate-600">
                                {estimatedRemaining < 0 ? "Overpaid (new)" : "Remaining (new)"}
                            </span>
                            <span className={`font-semibold ${estimatedRemaining > 0 ? "text-red-700" : "text-emerald-700"}`}>
                                {money(Math.abs(estimatedRemaining))}
                            </span>
                        </div>

                        <div className="flex flex-col-reverse gap-2 sm:flex-row">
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
                    </div>
                </div>
            </form>
        </Modal>
    );
}