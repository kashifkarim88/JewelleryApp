
"use client";

import React, { useMemo } from "react";
import { useGoldStore } from "../hooks/useGoldStore";
import type { CartItem, ClientProfile } from "../utils/types";
import {
    calculatePageFinancialSummaries,
    paginateCartItems,
    processCartItems,
} from "../utils/invoiceCalculations";
import { formatCurrency } from "../utils/invoiceUtils";
import { InvoicePageHeader } from "./_billing/Invoice/InvoicePageHeader";
import { InvoiceItemsTable } from "./_billing/Invoice/InvoiceItemsTable";
import { InvoicePageSummary } from "./_billing/Invoice/InvoicePageSummary";

interface PrintInvoiceProps {
    customer: ClientProfile;
    cart: CartItem[];
    discount: number;
    exchangeValue: number;
    advance: number;
    finalTotal: number;
    billSerialNumber: string;
    orderNumber: string;
    mode?: "print" | "preview";
    invoiceDate?: string;
}

export const PrintInvoice = ({
    customer,
    cart,
    exchangeValue,
    advance,
    finalTotal,
    discount,
    billSerialNumber,
    orderNumber,
    mode = "print",
    invoiceDate,
}: PrintInvoiceProps) => {
    const {
        rate21ct,
        rate24ct,
        rate22ct,
        rate20ct,
        rate18ct,
        rate14ct,
        ratePalladium,
        rateSilver,
        ratePlatinum,
    } = useGoldStore();

    const rateLookup = useMemo(
        (): Record<string, number> => ({
            "24k": Number(rate24ct) || 0,
            "24ct": Number(rate24ct) || 0,
            "22k": Number(rate22ct) || 0,
            "22ct": Number(rate22ct) || 0,
            "21k": Number(rate21ct) || 0,
            "21ct": Number(rate21ct) || 0,
            "20k": Number(rate20ct) || 0,
            "20ct": Number(rate20ct) || 0,
            "18k": Number(rate18ct) || 0,
            "18ct": Number(rate18ct) || 0,
            "14k": Number(rate14ct) || 0,
            "14ct": Number(rate14ct) || 0,
            palladium: Number(ratePalladium) || 0,
            silver: Number(rateSilver) || 0,
            platinum: Number(ratePlatinum) || 0,
        }),
        [
            rate21ct,
            rate24ct,
            rate22ct,
            rate20ct,
            rate18ct,
            rate14ct,
            ratePalladium,
            rateSilver,
            ratePlatinum,
        ]
    );

    const getItemRate = (item: CartItem): number => {
        const caratKey = item.carat
            ? String(item.carat).toLowerCase().trim()
            : "";

        const metalKey = item.metal
            ? String(item.metal).toLowerCase().trim()
            : "";

        if (metalKey === "palladium" || caratKey === "palladium")
            return Number(ratePalladium) || 0;

        if (metalKey === "silver" || caratKey === "silver")
            return Number(rateSilver) || 0;

        if (metalKey === "platinum" || caratKey === "platinum")
            return Number(ratePlatinum) || 0;

        if (rateLookup[caratKey]) return rateLookup[caratKey];
        if (rateLookup[metalKey]) return rateLookup[metalKey];

        if (caratKey.includes("24")) return Number(rate24ct) || 0;
        if (caratKey.includes("22")) return Number(rate22ct) || 0;
        if (caratKey.includes("21")) return Number(rate21ct) || 0;
        if (caratKey.includes("20")) return Number(rate20ct) || 0;
        if (caratKey.includes("18")) return Number(rate18ct) || 0;
        if (caratKey.includes("14")) return Number(rate14ct) || 0;

        return 0;
    };

    const processedCartItems = useMemo(
        () => processCartItems(cart),
        [cart]
    );

    const cartPages = useMemo(
        () => paginateCartItems(processedCartItems, 2),
        [processedCartItems]
    );

    const pageFinancialSummaries = useMemo(
        () =>
            calculatePageFinancialSummaries(
                cartPages,
                advance,
                discount,
                exchangeValue
            ),
        [cartPages, advance, discount, exchangeValue]
    );

    const formattedDate = useMemo(() => {
        const parsed = invoiceDate ? new Date(invoiceDate) : new Date();

        const safeDate = Number.isNaN(parsed.getTime())
            ? new Date()
            : parsed;

        return safeDate.toLocaleString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        });
    }, [invoiceDate]);

    return (
        <div
            className={`invoice-print-root ${mode === "preview"
                    ? "invoice-preview"
                    : "invoice-print-only"
                }`}
        >
            <style
                dangerouslySetInnerHTML={{
                    __html: `
                    /* SCREEN PREVIEW */

                    .invoice-preview {
                        display: block;
                        width: 100%;
                        background: #fff;
                        color: #000;
                    }

                    .invoice-preview .print-container {
                        position: relative;
                        width: 181mm;
                        max-width: 100%;
                        margin: 0 auto;
                        box-sizing: border-box;
                    }

                    .invoice-preview .print-page {
                        min-height: 264mm;
                        padding-top: 3.9cm;
                        box-sizing: border-box;
                    }

                    .invoice-print-only {
                        display: none;
                    }

                    /* PRINT STYLES */

                    @media print {

                        @page {
                            size: 20.1cm 26.4cm;
                            margin: 0mm;
                        }

                        html,
                        body {
                            margin: 0 !important;
                            padding: 0 !important;
                            background: #fff !important;
                        }

                        /* Hide everything initially */

                        body * {
                            visibility: hidden !important;
                        }

                        /* SALES HISTORY PRINT */

                        body.printing-sales-history-invoice
                        .invoice-print-root {
                            display: none !important;
                        }

                        /* Show only the selected Sales History invoice */

                        body.printing-sales-history-invoice
                        #sales-history-invoice-preview
                        > .invoice-print-root.invoice-preview {
                            display: block !important;
                            visibility: visible !important;
                            position: absolute !important;
                            left: 0 !important;
                            top: 0 !important;
                            width: 100% !important;
                            background: #fff !important;
                            color: #000 !important;
                            z-index: 2147483647 !important;
                        }

                        body.printing-sales-history-invoice
                        #sales-history-invoice-preview
                        > .invoice-print-root.invoice-preview * {
                            visibility: visible !important;
                        }

                        /* NORMAL BILLING PRINT */

                        body:not(.printing-sales-history-invoice)
                        .invoice-print-root {
                            display: none !important;
                        }

                        body:not(.printing-sales-history-invoice)
                        .invoice-print-only {
                            display: block !important;
                            visibility: visible !important;
                            position: absolute !important;
                            left: 0 !important;
                            top: 0 !important;
                            width: 100% !important;
                            background: #fff !important;
                            color: #000 !important;
                            z-index: 2147483647 !important;
                        }

                        body:not(.printing-sales-history-invoice)
                        .invoice-print-only * {
                            visibility: visible !important;
                        }

                        /* INVOICE CONTAINER POSITIONING */

                        .invoice-print-root .print-container {
                            position: relative !important;
                            left: auto !important;
                            top: auto !important;
                            width: 181mm !important;
                            max-width: none !important;
                            margin: 0 0 0 10mm !important;
                            box-sizing: border-box !important;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }

                        /* Remove screen-only bottom padding */

                        .invoice-print-root .print-container > div {
                            padding-bottom: 0 !important;
                        }

                        /* PAGE BREAKS */

                        .invoice-print-root .print-page:not(:last-child) {
                            page-break-after: always !important;
                            break-after: page !important;
                        }

                        .invoice-print-root .print-page:last-child {
                            page-break-after: auto !important;
                            break-after: auto !important;
                        }

                        .invoice-print-root .print-page {
                            position: relative;
                            width: 100%;
                            box-sizing: border-box;
                            padding-top: 3.9cm;
                        }

                        .invoice-print-root tr {
                            page-break-inside: avoid !important;
                            break-inside: avoid !important;
                        }
                    }
                `,
                }}
            />

            <div className="print-container font-sans text-[9.5px] leading-tight text-zinc-800 antialiased select-none">
                <div className="relative z-10 flex w-full flex-col pb-[10mm]">
                    {cartPages.map((pageItems, pageIdx) => (
                        <div
                            key={pageIdx}
                            className="print-page flex min-h-0 w-full flex-col space-y-2"
                        >
                            <InvoicePageHeader
                                customer={customer}
                                pageItems={pageItems}
                                billSerialNumber={billSerialNumber}
                                formattedDate={formattedDate}
                                getItemRate={getItemRate}
                                orderNumber={orderNumber}
                                formatCurrency={formatCurrency}
                            />

                            <InvoiceItemsTable
                                pageItems={pageItems}
                                pageIdx={pageIdx}
                                formatCurrency={formatCurrency}
                            />

                            <InvoicePageSummary
                                summary={pageFinancialSummaries[pageIdx]}
                            />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export type { CartItem, ClientProfile } from "../utils/types";
