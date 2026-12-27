"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiResult, Sale, SellerGroup, TodayItem, TodayStats } from "../types/salesHistory.types";
import { todayString, soldItems, toNumber } from "../utils/salesHistory.helpers";
import { pageCount } from "../services/salesHistory.api";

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

    const perSeller = new Map<string, TodayItem[]>();
    let itemsToday = 0;
    let paidToday = 0;

    for (const sale of bills.values()) {
        // Money received on today's bills. Counted for every bill, even one
        // whose items were all returned, because the payment was still taken.
        paidToday += toNumber(sale.advancePaid);

        const name = sale.sellerName?.trim() || "No seller";

        for (const item of soldItems(sale)) {
            const list = perSeller.get(name) ?? [];
            list.push({ key: `${sale.billSerialNumber}:${item.id}`, sale, item });
            perSeller.set(name, list);
            itemsToday += 1;
        }
    }

    const soldAt = (entry: TodayItem) => new Date(entry.sale.createdAt).getTime() || 0;

    const sellers: SellerGroup[] = Array.from(perSeller, ([name, items]) => ({
        name,
        items: items.sort((a, b) => soldAt(b) - soldAt(a)), // newest first
    })).sort(
        (a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name)
    );

    return { itemsToday, paidToday, sellers };
}

export function useTodayStats() {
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