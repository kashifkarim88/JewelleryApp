import type { ApiResult, UpdateSalePayload } from "../types/salesHistory.types";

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

export const deleteSale = (bill: string) =>
    request(billUrl(bill), { method: "DELETE" });

export const updateSale = (bill: string, payload: UpdateSalePayload) =>
    request(billUrl(bill), { method: "PUT", body: JSON.stringify(payload) });

const itemUrl = (bill: string, itemId: string) =>
    `${billUrl(bill)}/items/${encodeURIComponent(itemId)}`;

export const returnItem = (bill: string, itemId: string) =>
    request(itemUrl(bill, itemId), {
        method: "PATCH",
        body: JSON.stringify({ status: "returned" }),
    });

export const deleteItem = (bill: string, itemId: string) =>
    request(itemUrl(bill, itemId), { method: "DELETE" });


/* ------------------------------------------------------------------ */
/* CLIENT CACHE: stale-while-revalidate, validated with ETag           */
/*                                                                    */
/* Lives at module level, so it survives leaving and re-entering this  */
/* page. On a visit we show the cached copy instantly, then ask the    */
/* server "has anything changed?" (If-None-Match). Unchanged -> tiny   */
/* 304 reply and no re-render. Changed -> full reply replaces the copy.*/
/* ------------------------------------------------------------------ */

export interface CacheEntry {
    etag: string | null;
    result: ApiResult;
}

const CACHE_LIMIT = 40; // distinct page/filter combinations kept in memory
const salesCache = new Map<string, CacheEntry>();

export const cacheGet = (key: string) => {
    const entry = salesCache.get(key);
    if (entry) {
        // Mark as most recently used.
        salesCache.delete(key);
        salesCache.set(key, entry);
    }
    return entry;
};

export const cacheSet = (key: string, entry: CacheEntry) => {
    salesCache.delete(key);
    salesCache.set(key, entry);
    while (salesCache.size > CACHE_LIMIT) {
        const oldest = salesCache.keys().next().value;
        if (oldest === undefined) break;
        salesCache.delete(oldest);
    }
};

export const clearSalesHistoryCache = () => salesCache.clear();

export const pageCount = (result: ApiResult) =>
    Math.max(1, Number(result.pagination?.totalPages) || 1);

export async function fetchSales(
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
