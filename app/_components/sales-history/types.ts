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

export interface Sale {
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
