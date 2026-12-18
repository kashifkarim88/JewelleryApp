import type { Detail, SoldItem, Sale, UpdateDetailPayload, UpdateItemPayload, UpdateSalePayload } from "../types/salesHistory.types";
import { soldItems } from "./salesHistory.helpers";

export const num = (v: string | number | null | undefined) => Number(v || 0);

/** Every field is kept as a string while typing; converted on submit. */
export interface DetailForm {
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

export interface ItemForm {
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

export interface BillForm {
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

export type ItemFieldKey = Exclude<
    keyof ItemForm,
    "id" | "code" | "diamondDetails" | "stoneDetails" | "beadDetails"
>;

export const text = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export const toDetailForm = (d: Detail): DetailForm => ({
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

export const toItemForm = (item: SoldItem): ItemForm => ({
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

export const buildForm = (sale: Sale): BillForm => ({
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
export const reqNum = (v: string) => (v.trim() === "" ? 0 : Number(v));
export const optNum = (v: string) => (v.trim() === "" ? null : Number(v));

export const toDetailPayload = (d: DetailForm): UpdateDetailPayload => ({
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

export const toItemPayload = (i: ItemForm): UpdateItemPayload => ({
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

export const isBad = (n: number | null) => n !== null && (!Number.isFinite(n) || n < 0);

/** Returns an error message, or null when the payload is valid. */
export function validatePayload(p: UpdateSalePayload): string | null {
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
