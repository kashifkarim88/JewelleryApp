import React, { useCallback, useEffect, useState } from "react";
import {
    Search,
    ChevronDown,
    ChevronUp,
    CalendarDays,
    Gem,
    RefreshCw,
    Loader2,
    X,
    Package,
    Phone,
    Wallet,
    ReceiptText,
    TrendingUp,
    UserRound,
    Scale,
    Coins,
    Hammer,
    Layers3,
    CheckCircle2,
    Clock3,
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
    diamondDetails: Detail[];
    stoneDetails: Detail[];
    beadDetails?: Detail | null;
}

interface Sale {
    billSerialNumber: string;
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

// Updated summary fields returned by the sales-history API.
interface ApiResult {
    success: boolean;
    data: Sale[];
    pagination: {
        totalPages: number;
        totalBills: number;
    };
    summary: {
        totalBills: number;
        totalItems: number;
        totalSales: string;
        totalAdvancePaid: string;
        totalExchangeValue: string;
        totalRemainingBalance: string;
        totalOverpaid: string;
        paidBills: number;
        pendingBills: number;
    };
    message?: string;
}

// Display money consistently with two decimal places.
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

export default function SalesHitory() {
    const [sales, setSales] = useState<Sale[]>([]);
    const [search, setSearch] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [page, setPage] = useState(1);
    const pageSize = 20;

    const [totalPages, setTotalPages] = useState(1);
    const [totalBills, setTotalBills] = useState(0);
    const [totalItems, setTotalItems] = useState(0);
    const [totalSales, setTotalSales] = useState("0");

    // Additional financial summary states.
    const [totalAdvancePaid, setTotalAdvancePaid] = useState("0");
    const [totalRemainingBalance, setTotalRemainingBalance] = useState("0");
    const [totalOverpaid, setTotalOverpaid] = useState("0");
    const [paidBills, setPaidBills] = useState(0);
    const [pendingBills, setPendingBills] = useState(0);

    const [expanded, setExpanded] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadSales = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: String(pageSize),
            });

            if (search.trim()) params.set("search", search.trim());
            if (from) params.set("from", from);
            if (to) params.set("to", to);

            const response = await fetch(
                `/api/sales-history?${params.toString()}`,
                {
                    cache: "no-store",
                }
            );

            const result: ApiResult = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Failed to load sales history."
                );
            }

            setSales(result.data || []);
            setTotalPages(result.pagination?.totalPages || 1);

            setTotalBills(result.summary?.totalBills || 0);
            setTotalItems(result.summary?.totalItems || 0);
            setTotalSales(result.summary?.totalSales || "0");

            setTotalAdvancePaid(result.summary?.totalAdvancePaid || "0");
            setTotalRemainingBalance(
                result.summary?.totalRemainingBalance || "0"
            );
            setTotalOverpaid(result.summary?.totalOverpaid || "0");
            setPaidBills(result.summary?.paidBills || 0);
            setPendingBills(result.summary?.pendingBills || 0);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "An unexpected error occurred."
            );
        } finally {
            setLoading(false);
        }
    }, [page, pageSize, search, from, to]);

    useEffect(() => {
        const timer = window.setTimeout(loadSales, 300);
        return () => window.clearTimeout(timer);
    }, [loadSales]);

    useEffect(() => {
        setPage(1);
    }, [search, from, to]);

    const clearFilters = () => {
        setSearch("");
        setFrom("");
        setTo("");
        setPage(1);
    };

    // Keep only one invoice expanded at a time.
    const toggle = (id: string) =>
        setExpanded((previous) => (previous === id ? null : id));

    const hasFilters = Boolean(search || from || to);

    return (
        <main className="min-h-screen bg-[#F5F7FB] px-4 py-5 text-slate-800 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1500px] space-y-5">

                {/* Page heading */}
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
                        onClick={loadSales}
                        disabled={loading}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
                    >
                        <RefreshCw
                            size={15}
                            className={loading ? "animate-spin" : ""}
                        />
                        <span className="hidden sm:inline">Refresh</span>
                    </button>
                </header>

                {/* Search / filters */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-4">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_180px_180px_auto]">
                        <div className="relative md:col-span-2 xl:col-span-1">
                            <Search
                                size={17}
                                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                            />

                            <input
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Search bill number, customer, phone or item code"
                                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:ring-4 focus:ring-slate-100"
                            />
                        </div>

                        <DateFilter
                            label="From date"
                            value={from}
                            max={to || undefined}
                            onChange={setFrom}
                        />

                        <DateFilter
                            label="To date"
                            value={to}
                            min={from || undefined}
                            onChange={setTo}
                        />

                        <button
                            type="button"
                            onClick={clearFilters}
                            disabled={!hasFilters}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 md:col-span-2 xl:col-span-1"
                        >
                            <X size={15} />
                            Clear
                        </button>
                    </div>
                </section>

                {/* Sales list */}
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
                                <Loader2
                                    size={14}
                                    className="animate-spin text-slate-400"
                                />
                            )}
                        </div>

                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                            Page {page} / {Math.max(totalPages, 1)}
                        </span>
                    </div>

                    {error ? (
                        <div className="rounded-2xl border border-red-200 bg-white p-10 text-center shadow-sm">
                            <p className="font-semibold text-red-600">
                                {error}
                            </p>

                            <button
                                type="button"
                                onClick={loadSales}
                                className="mt-4 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
                            >
                                Try again
                            </button>
                        </div>
                    ) : !loading && sales.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                <Package size={25} />
                            </div>

                            <h3 className="mt-4 font-bold text-slate-800">
                                No sales found
                            </h3>

                            <p className="mt-1 text-sm text-slate-500">
                                No invoices match these search or date filters.
                            </p>

                            {hasFilters && (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="mt-4 text-sm font-semibold text-slate-800 underline underline-offset-4"
                                >
                                    Clear filters
                                </button>
                            )}
                        </div>
                    ) : (
                        <div
                            className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""
                                }`}
                        >
                            {sales.map((sale) => {
                                const isOpen = expanded === sale.billSerialNumber;
                                const remaining = Number(sale.finalTotal || 0);

                                // Positive finalTotal = customer still owes money.
                                const hasOutstanding = remaining > 0;
                                const isOverpaid = remaining < 0;

                                const status = hasOutstanding
                                    ? {
                                        label: "Pending",
                                        cls: "bg-rose-50 text-rose-600 ring-rose-100",
                                    }
                                    : isOverpaid
                                        ? {
                                            label: "Overpaid",
                                            cls: "bg-sky-50 text-sky-600 ring-sky-100",
                                        }
                                        : {
                                            label: "Paid",
                                            cls: "bg-emerald-50 text-emerald-600 ring-emerald-100",
                                        };

                                return (
                                    <article
                                        key={sale.billSerialNumber}
                                        className={`overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${isOpen
                                            ? "border-slate-400 shadow-lg shadow-slate-200/70 ring-2 ring-slate-200"
                                            : "border-slate-200/80 shadow-sm hover:border-slate-300 hover:shadow-md"
                                            }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                toggle(sale.billSerialNumber)
                                            }
                                            aria-expanded={isOpen}
                                            className={`grid w-full grid-cols-1 gap-4 p-4 text-left transition-colors sm:p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(150px,0.8fr)_minmax(230px,1fr)_auto] lg:items-center ${isOpen
                                                ? "bg-slate-100/90"
                                                : "bg-white hover:bg-slate-50"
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

                                                        <span
                                                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${status.cls}`}
                                                        >
                                                            {status.label}
                                                        </span>
                                                    </div>

                                                    <p className="mt-1 text-xs text-slate-500">
                                                        {dateText(sale.createdAt)}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Customer information */}
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                                                    <UserRound size={16} />
                                                </div>

                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-semibold text-slate-800">
                                                        {sale.customer?.name ||
                                                            "Unknown customer"}
                                                    </p>

                                                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                                                        <Phone size={11} />
                                                        {sale.customer?.phone ||
                                                            "No phone"}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Advance Paid and Remaining Amount */}
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="min-w-0">
                                                    <p className="text-xs text-slate-400">
                                                        Advance Paid
                                                    </p>

                                                    <p className="mt-1 break-words text-sm font-extrabold tracking-tight text-slate-950">
                                                        {money(sale.advancePaid)}
                                                    </p>
                                                </div>

                                                <div className="min-w-0">
                                                    <p className="text-xs text-slate-400">
                                                        Remaining Amount
                                                    </p>

                                                    <p
                                                        className={`mt-1 break-words text-sm font-extrabold tracking-tight ${hasOutstanding
                                                            ? "text-red-600"
                                                            : "text-green-600"
                                                            }`}
                                                    >
                                                        {money(sale.finalTotal)}
                                                    </p>
                                                </div>

                                                <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
                                                    <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                                                        {sale.items?.length || 0}{" "}
                                                        {(sale.items?.length || 0) === 1
                                                            ? "item"
                                                            : "items"}
                                                    </span>

                                                    {sale.sellerName && (
                                                        <p className="text-xs text-slate-400">
                                                            Seller: {sale.sellerName}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Expand / collapse icon */}
                                            <div className="hidden h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 lg:flex">
                                                {isOpen ? (
                                                    <ChevronUp size={18} />
                                                ) : (
                                                    <ChevronDown size={18} />
                                                )}
                                            </div>

                                            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 sm:hidden">
                                                <span>
                                                    {sale.sellerName
                                                        ? `Seller: ${sale.sellerName}`
                                                        : "Sale invoice"}
                                                </span>

                                                <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                                                    {isOpen
                                                        ? "Hide details"
                                                        : "View details"}

                                                    {isOpen ? (
                                                        <ChevronUp size={14} />
                                                    ) : (
                                                        <ChevronDown size={14} />
                                                    )}
                                                </span>
                                            </div>
                                        </button>

                                        {/* Expanded invoice details */}
                                        {isOpen && (
                                            <div className="border-t border-indigo-200 bg-gradient-to-b from-indigo-50/70 via-slate-50 to-white p-4 sm:p-5">

                                                {/* Bill payment summary */}
                                                <div className="mb-5 overflow-hidden rounded-xl border border-blue-200 bg-white shadow-sm">
                                                    <div className="flex items-center gap-2 border-b border-blue-100 bg-blue-50 px-3 py-3">
                                                        <Wallet
                                                            size={16}
                                                            className="text-blue-600"
                                                        />

                                                        <h3 className="text-sm font-bold text-blue-950">
                                                            Bill payment summary
                                                        </h3>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-2 bg-blue-50/40 p-3 sm:grid-cols-4">
                                                        {/* <BillValue
                                                            label="Discount"
                                                            value={money(sale.discount)}
                                                        /> */}

                                                        <BillValue
                                                            label="Total Discount"
                                                            value={money(
                                                                Number(sale.extraDiscount || 0) +
                                                                Number(sale.discount || 0)
                                                            )}
                                                        />

                                                        <BillValue
                                                            label="Exchange value"
                                                            value={money(sale.exchangeValue)}
                                                        />

                                                        <BillValue
                                                            label="Advance paid"
                                                            value={money(sale.advancePaid)}
                                                        />
                                                    </div>
                                                </div>

                                                {/* Items */}
                                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <Gem
                                                            size={16}
                                                            className="text-violet-600"
                                                        />

                                                        <h3 className="text-sm font-bold text-violet-950">
                                                            Items in this invoice
                                                        </h3>
                                                    </div>

                                                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200">
                                                        {sale.items?.length || 0} recorded
                                                    </span>
                                                </div>

                                                {sale.items?.length ? (
                                                    <div className="space-y-3">
                                                        {sale.items.map(
                                                            (item, index) => (
                                                                <SoldItemCard
                                                                    key={item.id}
                                                                    item={item}
                                                                    index={index}
                                                                />
                                                            )
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-400">
                                                        No item details were saved for this bill.
                                                    </div>
                                                )}

                                            </div>
                                        )}
                                    </article>
                                );
                            })}
                        </div>
                    )}

                    {/* Pagination */}
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                        <p className="text-xs text-slate-500">
                            Page{" "}
                            <span className="font-semibold text-slate-800">
                                {page}
                            </span>{" "}
                            of{" "}
                            <span className="font-semibold text-slate-800">
                                {Math.max(totalPages, 1)}
                            </span>
                        </p>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={page <= 1 || loading}
                                onClick={() =>
                                    setPage((current) =>
                                        Math.max(1, current - 1)
                                    )
                                }
                                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Previous
                            </button>

                            <button
                                type="button"
                                disabled={page >= totalPages || loading}
                                onClick={() =>
                                    setPage((current) => current + 1)
                                }
                                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </section>
            </div>
        </main>
    );
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */


function HeroStat({
    icon,
    label,
    value,
    tone,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    tone: string;
}) {
    return (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3 backdrop-blur sm:block">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                {icon}
                {label}
            </div>

            <p
                className={`break-words text-sm font-extrabold tracking-tight sm:mt-1.5 sm:text-base ${tone}`}
            >
                {value}
            </p>
        </div>
    );
}

function StatChip({
    icon,
    label,
    value,
    color,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    color: string;
}) {
    return (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm">
            <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${color}`}
            >
                {icon}
            </div>

            <div className="min-w-0">
                <p className="text-lg font-extrabold leading-none tracking-tight text-slate-900">
                    {value}
                </p>
                <p className="mt-1 truncate text-[11px] font-medium text-slate-400">
                    {label}
                </p>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Filters and invoice details                                         */
/* ------------------------------------------------------------------ */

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

function BillValue({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
            <p className="text-[11px] font-medium text-slate-400">
                {label}
            </p>

            <p className="mt-1 break-words text-sm font-bold text-slate-800">
                {value}
            </p>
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
                            {item.categoryName ||
                                item.description ||
                                "Jewellery item"}
                        </p>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="font-mono">
                                {item.itemCode ||
                                    item.productCode ||
                                    "No item code"}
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
                <ItemMetric
                    icon={<Scale size={14} />}
                    label="Net weight"
                    value={`${numeric(item.netWeight)} g`}
                />

                <ItemMetric
                    icon={<Layers3 size={14} />}
                    label="Wastage"
                    value={`${numeric(item.wastagePercent, 2)}%`}
                />

                <ItemMetric
                    icon={<Coins size={14} />}
                    label="Wastage weight"
                    value={`${numeric(item.wastageGram)} g`}
                />

                <ItemMetric
                    icon={<Hammer size={14} />}
                    label="Making"
                    value={money(item.making)}
                />

                <ItemMetric
                    icon={<UserRound size={14} />}
                    label="Worker"
                    value={item.workerName || "—"}
                />

                <ItemMetric
                    icon={<Wallet size={14} />}
                    label="Item advance"
                    value={money(item.advance)}
                />
            </div>

            {hasSubDetails && (
                <div className="space-y-3 p-4">
                    {!!item.diamondDetails?.length && (
                        <ComponentDetails
                            title="Diamond details"
                            rows={item.diamondDetails}
                            type="diamond"
                        />
                    )}

                    {!!item.stoneDetails?.length && (
                        <ComponentDetails
                            title="Stone details"
                            rows={item.stoneDetails}
                            type="stone"
                        />
                    )}

                    {item.beadDetails && (
                        <ComponentDetails
                            title="Bead details"
                            rows={[item.beadDetails]}
                            type="bead"
                        />
                    )}
                </div>
            )}
        </div>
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

            <p className="mt-1.5 break-words text-sm font-semibold text-slate-700">
                {value}
            </p>
        </div>
    );
}

function ComponentDetails({
    title,
    rows,
    type,
}: {
    title: string;
    rows: Detail[];
    type: "diamond" | "stone" | "bead";
}) {
    const isDiamond = type === "diamond";
    const sectionStyle = {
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
    }[type];

    return (
        <section className={`min-w-0 overflow-hidden rounded-xl border bg-white shadow-sm ${sectionStyle.border}`}>
            {/* Section heading */}
            <div className={`flex items-center gap-2 border-b px-3 py-2.5 ${sectionStyle.header}`}>
                <Gem size={14} className={sectionStyle.icon} />

                <h4 className={`text-xs font-bold uppercase tracking-wide ${sectionStyle.title}`}>
                    {title}
                </h4>

                <span className={`ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold ring-1 ${sectionStyle.count}`}>
                    {rows.length}
                </span>
            </div>

            {/* Bill-style table */}
            <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] border-collapse text-left">
                    <thead>
                        <tr className={`border-b border-slate-200 ${sectionStyle.tableHead}`}>
                            <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                Name
                            </th>
                            <th className="px-3 py-2.5 text-right text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                Weight
                            </th>
                            <th className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                Qty
                            </th>

                            {isDiamond && (
                                <>
                                    <th className="px-3 py-2.5 text-right text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                        Rate
                                    </th>
                                    <th className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                        Color
                                    </th>
                                    <th className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                        Clarity
                                    </th>
                                    <th className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                        Cut
                                    </th>
                                </>
                            )}

                            <th className="px-3 py-2.5 text-right text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                Price
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {rows.map((row, index) => (
                            <tr
                                key={row.id || index}
                                className={`border-b border-slate-100 last:border-b-0 ${sectionStyle.rowHover}`}
                            >
                                <td className="px-3 py-3 text-xs font-semibold text-slate-800">
                                    {row.name ||
                                        (isDiamond
                                            ? "Diamond"
                                            : type === "stone"
                                                ? "Stone"
                                                : "Bead")}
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
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">
                                            {row.color || "—"}
                                        </td>
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">
                                            {row.clarity || "—"}
                                        </td>
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">
                                            {row.cut || "—"}
                                        </td>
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

function SubMetric({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                {label}
            </p>

            <p className="mt-0.5 break-words font-semibold text-slate-700">
                {value}
            </p>
        </div>
    );
}