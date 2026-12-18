"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
 Search, ChevronDown, ChevronUp, ChevronRight, CalendarDays, Gem, RefreshCw, Loader2, X,
 Package, Phone, Wallet, ReceiptText, UserRound, Scale, Coins, Hammer, Layers3, Pencil, Printer,
 Trash2, MoreVertical, RotateCcw, PackageCheck, CalendarCheck, Users, Clock, Eye,
} from "lucide-react";
import type { Detail, Sale, SoldItem, TodayItem, TodayStats, SellerGroup, UpdateSalePayload } from "../types/salesHistory.types";
import { money, numeric, isReturned, soldItems, dateText, timeText, todayString, itemTitle, itemCodeText, toNumber } from "../utils/salesHistory.helpers";
import { BTN_PRIMARY, BTN_SECONDARY, BTN_DANGER, BTN_SIZE, BTN_SIZE_LG, INPUT_CLS, TH, FOCUS } from "../constants/salesHistory.styles";
import type { BillForm, DetailForm, ItemForm, ItemFieldKey } from "../utils/editBill.helpers";
import { buildForm, num, reqNum, toItemPayload, validatePayload } from "../utils/editBill.helpers";

export function PageHeader({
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

/* ------------------------------------------------------------------ */
/* COMPONENTS: sales stats card                                        */
/*                                                                    */
/* ONE card:                                                           */
/*   - a compact row with "Total items sold" and "Items sold today"    */
/*   - below it, today's items grouped by seller                       */
/*   - clicking an item opens a dialog with the full item/bill details */
/* ------------------------------------------------------------------ */

export function SalesStatsBar({
    totalItemsSold,
    today,
    todayError,
    onRetry,
}: {
    totalItemsSold: number | undefined;
    today: TodayStats | null;
    todayError: boolean;
    onRetry: () => void;
}) {
    // Only the key is stored. The dialog looks the entry up in the latest
    // data, so it always shows fresh figures and closes by itself if the
    // item disappears (returned / deleted / bill removed elsewhere).
    const [selectedKey, setSelectedKey] = useState<string | null>(null);

    const selected = useMemo<TodayItem | null>(() => {
        if (!selectedKey || !today) return null;
        for (const seller of today.sellers) {
            const found = seller.items.find((entry) => entry.key === selectedKey);
            if (found) return found;
        }
        return null;
    }, [selectedKey, today]);

    const closeDialog = useCallback(() => setSelectedKey(null), []);

    const fmt = (n: number | undefined | null) =>
        n === undefined || n === null ? "—" : n.toLocaleString("en-PK");

    return (
        <>
            <section
                aria-label="Items sold"
                className="overflow-hidden rounded-2xl border border-white/80 bg-white/90 shadow-lg shadow-slate-200/50 backdrop-blur-sm"
            >
                {/* Compact figures row */}
                <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100">
                    <StatFigure
                        icon={<PackageCheck size={16} />}
                        label="Total items sold"
                        value={fmt(totalItemsSold)}
                        hint="All bills"
                    />
                    <StatFigure
                        icon={<CalendarCheck size={16} />}
                        label="Items sold today"
                        value={today ? fmt(today.itemsToday) : "—"}
                        hint={todayError ? "Couldn't refresh" : "Since midnight"}
                        hintIsError={todayError}
                    />
                </div>

                {/* Sold today, by seller */}
                <SellersToday
                    today={today}
                    error={todayError}
                    onRetry={onRetry}
                    onSelect={setSelectedKey}
                />
            </section>

            {selected && <TodayItemDialog entry={selected} onClose={closeDialog} />}
        </>
    );
}

function StatFigure({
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
        <div className="flex min-w-0 items-center gap-3 px-4 py-3 sm:px-5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                {icon}
            </span>
            <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-500">{label}</p>
                <p className="flex items-baseline gap-2">
                    <span className="text-xl font-semibold leading-tight tracking-tight text-slate-900">
                        {value}
                    </span>
                    <span
                        className={`hidden truncate text-[11px] sm:inline ${hintIsError ? "font-medium text-red-600" : "text-slate-400"}`}
                    >
                        {hint}
                    </span>
                </p>
            </div>
        </div>
    );
}

function SellersToday({
    today,
    error,
    onRetry,
    onSelect,
}: {
    today: TodayStats | null;
    error: boolean;
    onRetry: () => void;
    onSelect: (key: string) => void;
}) {
    const sellers = today?.sellers || [];

    // Sellers the user has folded away. Everything starts expanded.
    const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
    const toggleSeller = useCallback((name: string) => {
        setCollapsed((prev) => {
            const next = new Set(prev);
            if (next.has(name)) next.delete(name);
            else next.add(name);
            return next;
        });
    }, []);

    return (
        <div className="px-4 py-3 sm:px-5 sm:py-4">
            <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Users size={15} className="text-slate-500" />
                    Sold today by seller
                    {sellers.length > 0 && (
                        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {sellers.length}
                        </span>
                    )}
                </h2>

                {error && today && (
                    <span className="text-xs font-medium text-red-600">Couldn't refresh</span>
                )}
            </div>

            {!today ? (
                error ? (
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
                        <span>Today's sales could not be loaded.</span>
                        <button
                            type="button"
                            onClick={onRetry}
                            className={`${BTN_SECONDARY} h-8 px-3 text-xs`}
                        >
                            <RefreshCw size={13} />
                            Try again
                        </button>
                    </div>
                ) : (
                    <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                        <Loader2 size={14} className="animate-spin" />
                        Loading today's sales…
                    </p>
                )
            ) : sellers.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No items sold yet today.</p>
            ) : (
                <ul className="mt-3 grid max-h-[22rem] grid-cols-1 items-start gap-3 overflow-y-auto pr-1 md:grid-cols-2 xl:grid-cols-3">
                    {sellers.map((seller) => (
                        <SellerBlock
                            key={seller.name}
                            seller={seller}
                            isCollapsed={collapsed.has(seller.name)}
                            onToggle={toggleSeller}
                            onSelect={onSelect}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}

function SellerBlock({
    seller,
    isCollapsed,
    onToggle,
    onSelect,
}: {
    seller: SellerGroup;
    isCollapsed: boolean;
    onToggle: (name: string) => void;
    onSelect: (key: string) => void;
}) {
    const count = seller.items.length;
    const initial = seller.name.charAt(0).toUpperCase() || "?";
    const listId = `seller-items-${seller.name.replace(/\W+/g, "-")}`;

    return (
        <li className="min-w-0 rounded-xl border border-slate-200 bg-white">
            <button
                type="button"
                onClick={() => onToggle(seller.name)}
                aria-expanded={!isCollapsed}
                aria-controls={listId}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50 ${FOCUS} focus-visible:ring-inset focus-visible:ring-offset-0`}
            >
                <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700"
                >
                    {initial}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">
                    {seller.name}
                </span>
                <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {count.toLocaleString("en-PK")} {count === 1 ? "item" : "items"}
                </span>
                <ChevronDown
                    size={15}
                    className={`shrink-0 text-slate-400 transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                />
            </button>

            {!isCollapsed && (
                <ul id={listId} className="divide-y divide-slate-100 border-t border-slate-100">
                    {seller.items.map((entry) => (
                        <li key={entry.key}>
                            <button
                                type="button"
                                onClick={() => onSelect(entry.key)}
                                title="View item details"
                                className={`flex w-full items-center gap-2 px-3 py-2 text-left transition hover:bg-indigo-50/50 ${FOCUS} focus-visible:ring-inset focus-visible:ring-offset-0`}
                            >
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-medium text-slate-800">
                                        {itemTitle(entry.item)}
                                    </span>
                                    <span className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                                        <span className="truncate font-mono">{itemCodeText(entry.item)}</span>
                                        <span className="flex shrink-0 items-center gap-1">
                                            <Clock size={11} aria-hidden="true" />
                                            {timeText(entry.sale.createdAt)}
                                        </span>
                                    </span>
                                </span>
                                <ChevronRight size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </li>
    );
}

/* ------------------------------------------------------------------ */
/* COMPONENTS: item details dialog (opened from the stats card)        */
/* ------------------------------------------------------------------ */

/** Only render images from safe sources (http(s), same-site path, data image). */
const SAFE_IMAGE = /^(https?:\/\/|\/(?!\/)|data:image\/)/i;

function ItemThumb({ src, alt }: { src?: string | null; alt: string }) {
    const [failed, setFailed] = useState(false);
    if (!src || failed || !SAFE_IMAGE.test(src)) return null;

    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-20 w-20 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover"
        />
    );
}

function DialogSection({
    icon,
    title,
    children,
}: {
    icon: React.ReactNode;
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <span className="text-slate-500">{icon}</span>
                {title}
            </h3>
            {children}
        </section>
    );
}

function TodayItemDialog({
    entry,
    onClose,
}: {
    entry: TodayItem;
    onClose: () => void;
}) {
    const { sale, item } = entry;

    const remaining = Number(sale.finalTotal || 0);
    const phone = sale.customer?.phone?.trim() || "";
    const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;

    const hasSubDetails =
        (item.diamondDetails?.length || 0) > 0 ||
        (item.stoneDetails?.length || 0) > 0 ||
        Boolean(item.beadDetails);

    return (
        <Modal title="Item details" onClose={onClose} wide>
            {/* Header (fixed) */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-start gap-3">
                    <ItemThumb src={item.imageUrl} alt={itemTitle(item)} />
                    <div className="min-w-0">
                        <h2 className="break-words text-lg font-semibold text-slate-900">
                            {itemTitle(item)}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono">{itemCodeText(item)}</span>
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
                        <p className="mt-2 text-xs font-medium text-slate-500">Item total</p>
                        <p className="text-xl font-semibold text-slate-900">{money(item.itemTotal)}</p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    title="Close"
                    className={`rounded-lg p-2 text-slate-500 hover:bg-slate-100 ${FOCUS}`}
                >
                    <X size={18} />
                </button>
            </div>

            {/* Body (scrolls) */}
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
                <DialogSection icon={<UserRound size={16} />} title="Customer">
                    <dl className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2">
                        <ItemMetric
                            icon={<UserRound size={14} />}
                            label="Name"
                            value={sale.customer?.name || "Unknown customer"}
                        />
                        <div className="min-w-0">
                            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                                <Phone size={14} />
                                Contact
                            </dt>
                            <dd className="mt-1 break-words text-sm font-semibold text-slate-900">
                                {telHref ? (
                                    <a
                                        href={telHref}
                                        className={`rounded text-indigo-700 underline-offset-2 hover:underline ${FOCUS}`}
                                    >
                                        {phone}
                                    </a>
                                ) : (
                                    "No phone"
                                )}
                            </dd>
                        </div>
                    </dl>
                </DialogSection>

                <DialogSection icon={<ReceiptText size={16} />} title="Bill">
                    <dl className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
                        <ItemMetric icon={<ReceiptText size={14} />} label="Bill number" value={sale.billSerialNumber} />
                        <ItemMetric icon={<Clock size={14} />} label="Billing time" value={dateText(sale.createdAt)} />
                        <ItemMetric icon={<UserRound size={14} />} label="Seller" value={sale.sellerName?.trim() || "—"} />
                        <ItemMetric icon={<Package size={14} />} label="Order number" value={sale.orderNumber || "—"} />
                        <div className="min-w-0">
                            <dt className="text-xs font-medium text-slate-500">Payment status</dt>
                            <dd className="mt-1">
                                <StatusBadge remaining={remaining} />
                            </dd>
                        </div>
                    </dl>

                    <dl className="mt-3 grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                        <BillValue
                            label="Total discount"
                            value={money(Number(sale.extraDiscount || 0) + Number(sale.discount || 0))}
                        />
                        <BillValue label="Exchange value" value={money(sale.exchangeValue)} />
                        <BillValue label="Advance paid" value={money(sale.advancePaid)} />
                        <BillValue
                            label={remaining < 0 ? "Overpaid" : "Remaining"}
                            value={money(Math.abs(remaining))}
                        />
                    </dl>
                </DialogSection>

                <DialogSection icon={<Gem size={16} />} title="Item">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
                        <ItemMetric icon={<Scale size={14} />} label="Net weight" value={`${numeric(item.netWeight)} g`} />
                        <ItemMetric icon={<Layers3 size={14} />} label="Wastage" value={`${numeric(item.wastagePercent, 2)}%`} />
                        <ItemMetric icon={<Coins size={14} />} label="Wastage weight" value={`${numeric(item.wastageGram)} g`} />
                        <ItemMetric icon={<Hammer size={14} />} label="Making" value={money(item.making)} />
                        <ItemMetric icon={<Gem size={14} />} label="Stones total" value={money(item.stonesTotal)} />
                        <ItemMetric icon={<UserRound size={14} />} label="Worker" value={item.workerName || "—"} />
                        <ItemMetric icon={<Wallet size={14} />} label="Item advance" value={money(item.advance)} />
                        <ItemMetric icon={<Wallet size={14} />} label="Item discount" value={money(item.discount)} />
                    </dl>

                    {hasSubDetails && (
                        <div className="mt-3 space-y-4 rounded-lg border border-slate-200 bg-white p-4">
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
                </DialogSection>
            </div>

            {/* Footer (fixed) */}
            <div className="flex shrink-0 justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
                <button type="button" onClick={onClose} className={`${BTN_SECONDARY} ${BTN_SIZE_LG}`}>
                    Close
                </button>
            </div>
        </Modal>
    );
}

/* ------------------------------------------------------------------ */
/* COMPONENTS: filters, pagination, states                             */
/* ------------------------------------------------------------------ */

export function FiltersBar({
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

export function Pagination({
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

export function ErrorState({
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

export function EmptyState({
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
    onViewBill: (sale: Sale) => void;
    onReturnItem: (sale: Sale, item: SoldItem) => void;
    onDeleteItem: (sale: Sale, item: SoldItem) => void;
}

/* Desktop table row (+ expandable detail row) */
function InvoiceRow({ sale, isOpen, onToggle, onEdit, onDelete, onPrint, onViewBill, onReturnItem, onDeleteItem }: InvoiceItemProps) {
    const remaining = Number(sale.finalTotal || 0);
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

                <td className="px-4 py-4 text-center align-middle">
                    <button
                        type="button"
                        onClick={() => onViewBill(sale)}
                        aria-label={`View bill ${sale.billSerialNumber}`}
                        title="View bill"
                        className={`${BTN_SECONDARY} h-10 w-10 px-0`}
                    >
                        <Eye size={18} />
                    </button>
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
export const MemoInvoiceRow = memo(InvoiceRow);

/* Tablet / mobile card */
function InvoiceCard({ sale, isOpen, onToggle, onEdit, onDelete, onPrint, onViewBill, onReturnItem, onDeleteItem }: InvoiceItemProps) {
    const remaining = Number(sale.finalTotal || 0);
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
                    <div className="flex min-w-0 items-center">
                        <dt className="sr-only">Bill view</dt>
                        <dd className="w-full">
                            <button
                                type="button"
                                onClick={() => onViewBill(sale)}
                                aria-label={`View bill ${sale.billSerialNumber}`}
                                className={`${BTN_SECONDARY} h-10 w-full px-3`}
                            >
                                <Eye size={16} />
                                View bill
                            </button>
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
export const MemoInvoiceCard = memo(InvoiceCard);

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

/* ------------------------------------------------------------------ */
/* COMPONENTS: bill view dialog (view only, nothing is printed)        */
/* ------------------------------------------------------------------ */

/** One diamond / stone / bead line under an item in the bill view. */
function BillSubLine({ label, row }: { label: string; row: Detail }) {
    const parts = [
        row.name || label,
        row.weight != null && row.weight !== "" ? `${numeric(row.weight)} g` : null,
        row.quantity != null ? `Qty ${row.quantity}` : null,
    ].filter(Boolean);

    return (
        <li className="flex items-start justify-between gap-3 text-xs text-slate-500">
            <span className="min-w-0 break-words">
                <span className="font-medium text-slate-600">{label}:</span> {parts.join(" · ")}
            </span>
            <span className="shrink-0 font-medium text-slate-600">{money(row.price)}</span>
        </li>
    );
}

export function BillViewDialog({ sale, onClose }: { sale: Sale; onClose: () => void }) {
    const items = sale.items || [];
    const activeItems = items.filter((item) => !isReturned(item));
    const returnedCount = items.length - activeItems.length;

    const itemsTotal = activeItems.reduce((sum, item) => sum + toNumber(item.itemTotal), 0);
    const totalDiscount = toNumber(sale.discount) + toNumber(sale.extraDiscount);
    const remaining = toNumber(sale.finalTotal);

    const phone = sale.customer?.phone?.trim() || "";

    return (
        <Modal title={`Bill ${sale.billSerialNumber}`} onClose={onClose} wide>
            {/* Header (fixed) */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-slate-900">Bill view</h2>
                        <StatusBadge remaining={remaining} />
                    </div>
                    <p className="mt-0.5 break-words text-sm text-slate-500">{sale.billSerialNumber}</p>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    title="Close"
                    className={`rounded-lg p-2 text-slate-500 hover:bg-slate-100 ${FOCUS}`}
                >
                    <X size={18} />
                </button>
            </div>

            {/* Body (scrolls) */}
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto bg-slate-50 px-4 py-5 sm:px-6">
                <article className="space-y-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                    {/* Bill and customer */}
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
                        <ItemMetric icon={<ReceiptText size={14} />} label="Bill number" value={sale.billSerialNumber} />
                        <ItemMetric icon={<Clock size={14} />} label="Billing time" value={dateText(sale.createdAt)} />
                        <ItemMetric icon={<Package size={14} />} label="Order number" value={sale.orderNumber || "—"} />
                        <ItemMetric icon={<UserRound size={14} />} label="Customer" value={sale.customer?.name || "Unknown customer"} />
                        <ItemMetric icon={<Phone size={14} />} label="Contact" value={phone || "No phone"} />
                        <ItemMetric icon={<UserRound size={14} />} label="Seller" value={sale.sellerName?.trim() || "—"} />
                    </dl>

                    {/* Items */}
                    <section aria-label="Items on this bill">
                        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <Gem size={16} className="text-slate-500" />
                            Items
                            <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                {items.length}
                            </span>
                        </h3>

                        {items.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                                No item details were saved for this bill.
                            </div>
                        ) : (
                            <div className="overflow-x-auto rounded-lg border border-slate-200">
                                <table className="w-full min-w-[680px] border-collapse text-left">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50">
                                            <th className={`${TH} w-12`}>#</th>
                                            <th className={TH}>Item</th>
                                            <th className={`${TH} text-right`}>Net weight</th>
                                            <th className={`${TH} text-right`}>Wastage</th>
                                            <th className={`${TH} text-right`}>Making</th>
                                            <th className={`${TH} text-right`}>Stones</th>
                                            <th className={`${TH} text-right`}>Total</th>
                                        </tr>
                                    </thead>

                                    {items.map((item, index) => {
                                        const returned = isReturned(item);
                                        const hasSub =
                                            (item.diamondDetails?.length || 0) > 0 ||
                                            (item.stoneDetails?.length || 0) > 0 ||
                                            Boolean(item.beadDetails);
                                        const muted = returned ? "text-red-700" : "text-slate-900";

                                        return (
                                            <tbody
                                                key={item.id}
                                                className={`border-b border-slate-100 last:border-b-0 ${returned ? "bg-red-50/60" : ""}`}
                                            >
                                                <tr>
                                                    <td className="px-4 py-3 align-top text-sm text-slate-500">
                                                        {String(index + 1).padStart(2, "0")}
                                                    </td>
                                                    <td className="px-4 py-3 align-top">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className={`break-words text-sm font-semibold ${muted}`}>
                                                                {itemTitle(item)}
                                                            </p>
                                                            {returned && (
                                                                <span className="rounded-full border border-red-200 bg-white px-2 py-0.5 text-xs font-semibold text-red-700">
                                                                    Returned
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                                                            <span className="font-mono">{itemCodeText(item)}</span>
                                                            {item.metal && <span>{item.metal}</span>}
                                                            {item.carat && <span>{item.carat}</span>}
                                                        </p>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right align-top text-sm text-slate-700">
                                                        {numeric(item.netWeight)} g
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right align-top text-sm text-slate-700">
                                                        {numeric(item.wastagePercent, 2)}%
                                                        <span className="block text-xs text-slate-500">
                                                            {numeric(item.wastageGram)} g
                                                        </span>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right align-top text-sm text-slate-700">
                                                        {money(item.making)}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right align-top text-sm text-slate-700">
                                                        {money(item.stonesTotal)}
                                                    </td>
                                                    <td
                                                        className={`whitespace-nowrap px-4 py-3 text-right align-top text-sm font-semibold ${returned ? "text-red-700 line-through" : "text-slate-900"}`}
                                                    >
                                                        {money(item.itemTotal)}
                                                    </td>
                                                </tr>

                                                {hasSub && (
                                                    <tr>
                                                        <td />
                                                        <td colSpan={6} className="px-4 pb-3 pr-4">
                                                            <ul className="space-y-1 border-l-2 border-slate-100 pl-3">
                                                                {(item.diamondDetails || []).map((row, i) => (
                                                                    <BillSubLine key={row.id ?? `d${i}`} label="Diamond" row={row} />
                                                                ))}
                                                                {(item.stoneDetails || []).map((row, i) => (
                                                                    <BillSubLine key={row.id ?? `s${i}`} label="Stone" row={row} />
                                                                ))}
                                                                {item.beadDetails && (
                                                                    <BillSubLine label="Bead" row={item.beadDetails} />
                                                                )}
                                                            </ul>
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        );
                                    })}
                                </table>
                            </div>
                        )}

                        {returnedCount > 0 && (
                            <p className="mt-2 text-xs font-medium text-red-600">
                                {returnedCount} returned item(s) are not counted in the bill total.
                            </p>
                        )}
                    </section>

                    {/* Totals */}
                    <section aria-label="Bill totals" className="flex sm:justify-end">
                        <dl className="w-full divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm sm:max-w-sm">
                            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                                <dt className="text-slate-600">Items total</dt>
                                <dd className="font-semibold text-slate-900">{money(itemsTotal)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                                <dt className="text-slate-600">Discount</dt>
                                <dd className="font-semibold text-slate-900">{money(totalDiscount)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                                <dt className="text-slate-600">Exchange value</dt>
                                <dd className="font-semibold text-slate-900">{money(sale.exchangeValue)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                                <dt className="text-slate-600">Advance paid</dt>
                                <dd className="font-semibold text-slate-900">{money(sale.advancePaid)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-4 bg-slate-50 px-4 py-3">
                                <dt className="font-semibold text-slate-900">
                                    {remaining < 0 ? "Overpaid" : remaining === 0 ? "Balance" : "Remaining"}
                                </dt>
                                <dd
                                    className={`text-base font-semibold ${remaining > 0 ? "text-red-700" : "text-emerald-700"}`}
                                >
                                    {money(Math.abs(remaining))}
                                </dd>
                            </div>
                        </dl>
                    </section>
                </article>
            </div>

            {/* Footer (fixed) */}
            <div className="flex shrink-0 justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
                <button type="button" onClick={onClose} className={`${BTN_SECONDARY} ${BTN_SIZE_LG}`}>
                    Close
                </button>
            </div>
        </Modal>
    );
}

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

export function ConfirmDeleteDialog({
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

export function ConfirmActionDialog({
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

export function EditBillModal({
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
