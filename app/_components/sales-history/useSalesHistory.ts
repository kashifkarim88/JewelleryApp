import { useCallback, useEffect, useState } from "react";
import type { ApiResult, Sale, Summary } from "./types";

const PAGE_SIZE = 20;

export function useSalesHistory() {
    const [sales, setSales] = useState<Sale[]>([]);
    const [search, setSearchState] = useState("");
    const [from, setFromState] = useState("");
    const [to, setToState] = useState("");
    const [page, setPage] = useState(1);

    const [totalPages, setTotalPages] = useState(1);
    const [totalBills, setTotalBills] = useState(0);
    const [summary, setSummary] = useState<Summary | null>(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Reset to page 1 inside the setters (avoids a second fetch from an effect).
    const setSearch = useCallback((v: string) => {
        setSearchState(v);
        setPage(1);
    }, []);
    const setFrom = useCallback((v: string) => {
        setFromState(v);
        setPage(1);
    }, []);
    const setTo = useCallback((v: string) => {
        setToState(v);
        setPage(1);
    }, []);

    const loadSales = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: String(PAGE_SIZE),
            });
            if (search.trim()) params.set("search", search.trim());
            if (from) params.set("from", from);
            if (to) params.set("to", to);

            const response = await fetch(
                `/api/sales-history?${params.toString()}`,
                { cache: "no-store" }
            );
            const result: ApiResult = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Failed to load sales history.");
            }

            setSales(result.data || []);
            setTotalPages(result.pagination?.totalPages || 1);
            setTotalBills(result.summary?.totalBills || 0);
            setSummary(result.summary || null);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "An unexpected error occurred."
            );
        } finally {
            setLoading(false);
        }
    }, [page, search, from, to]);

    useEffect(() => {
        const timer = window.setTimeout(loadSales, 300);
        return () => window.clearTimeout(timer);
    }, [loadSales]);

    const clearFilters = useCallback(() => {
        setSearchState("");
        setFromState("");
        setToState("");
        setPage(1);
    }, []);

    return {
        sales, loading, error, summary,
        search, from, to, page, totalPages, totalBills,
        setSearch, setFrom, setTo, setPage,
        clearFilters, reload: loadSales,
        hasFilters: Boolean(search || from || to),
    };
}
