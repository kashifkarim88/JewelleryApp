// Shared domain and API types for Sales History.

export type MoneyValue = string | number | null | undefined;

export interface Detail {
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

export interface SoldItem {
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

export interface Sale {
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

export interface Summary {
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

export interface ApiResult {
    success: boolean;
    data: Sale[];
    pagination: { totalPages: number; totalBills: number };
    summary: Summary;
    message?: string;
}

/** One diamond / stone / bead row as sent to the server. */
export interface UpdateDetailPayload {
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
export interface UpdateItemPayload {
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

export interface UpdateSalePayload {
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

/** One item sold today, together with the bill it belongs to. */
export interface TodayItem {
    /** Unique key: bill number + item id. */
    key: string;
    sale: Sale;
    item: SoldItem;
}

/** All items one seller sold today (newest first). */
export interface SellerGroup {
    name: string;
    items: TodayItem[];
}

/** Figures for the "today" part of the stats card. */
export interface TodayStats {
    itemsToday: number;
    paidToday: number;
    sellers: SellerGroup[];
}
