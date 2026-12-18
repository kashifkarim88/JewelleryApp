import type { CartItem, ClientProfile } from "../../../utils/types";
import type { MoneyValue, Sale, SoldItem } from "../types/salesHistory.types";

export const money = (value: MoneyValue) =>
    `Rs. ${Number(value || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

export const numeric = (value: MoneyValue, digits = 3) =>
    value === null || value === undefined || value === ""
        ? "—"
        : Number(value).toLocaleString("en-PK", {
            maximumFractionDigits: digits,
        });

export const isReturned = (item: { status?: string | null }) =>
    String(item.status ?? "").toLowerCase() === "returned";

/** Items that still count on the bill (everything not returned). */
export const soldItems = (sale: Sale) => (sale.items || []).filter((item) => !isReturned(item));

export const dateText = (value: string) =>
    new Date(value).toLocaleString("en-PK", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });

/** Time only, e.g. "03:42 pm". Falls back to a dash for an invalid date. */
export const timeText = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" });
};

/** Today's date as YYYY-MM-DD in the device's local time (what <input type="date"> uses). */
export const todayString = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/** Display name of an item, used in lists and dialogs. */
export const itemTitle = (item: SoldItem) =>
    item.categoryName || item.description || "Jewellery item";

export const itemCodeText = (item: SoldItem) => item.itemCode || item.productCode || "No item code";

export const toNumber = (value: MoneyValue) => {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
};

export function saleToPrintData(sale: Sale): {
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
