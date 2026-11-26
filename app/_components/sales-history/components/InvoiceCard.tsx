import React, { memo } from "react";
import { ChevronDown, ChevronUp, Phone, ReceiptText, UserRound } from "lucide-react";
import type { Sale } from "../types";
import { dateText, money } from "../utils";
import InvoiceDetails from "./InvoiceDetails";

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
}: {
    sale: Sale;
    isOpen: boolean;
    onToggle: (id: string) => void;
}) {
    const remaining = Number(sale.finalTotal || 0);
    const hasOutstanding = remaining > 0; // positive = customer still owes money
    const status = getStatus(remaining);
    const itemCount = sale.items?.length || 0;

    return (
        <article
            className={`overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${
                isOpen
                    ? "border-slate-400 shadow-lg shadow-slate-200/70 ring-2 ring-slate-200"
                    : "border-slate-200/80 shadow-sm hover:border-slate-300 hover:shadow-md"
            }`}
        >
            <button
                type="button"
                onClick={() => onToggle(sale.billSerialNumber)}
                aria-expanded={isOpen}
                className={`grid w-full grid-cols-1 gap-4 p-4 text-left transition-colors sm:p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(150px,0.8fr)_minmax(230px,1fr)_auto] lg:items-center ${
                    isOpen ? "bg-slate-100/90" : "bg-white hover:bg-slate-50"
                }`}
            >
                {/* Invoice number and date */}
                <div className="flex min-w-0 items-center gap-3">
                    <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                            isOpen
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
            {isOpen && <InvoiceDetails sale={sale} />}
        </article>
    );
}

// memo: collapsed cards don't re-render when another card is toggled.
export default memo(InvoiceCard);
