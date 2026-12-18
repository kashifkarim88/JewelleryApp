"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ApiResult, Sale, Summary } from "../types/salesHistory.types";
import { cacheGet, cacheSet, fetchSales, pageCount } from "../services/salesHistory.api";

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

    // loading    = nothing to show yet, waiting for the server
    // refreshing = showing cached data while checking for updates
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    // Latest request's controller, so older requests can be cancelled.
    const abortRef = useRef<AbortController | null>(null);
    const lastSearchRef = useRef(search);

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

    const query = useMemo(() => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(PAGE_SIZE),
        });
        if (search.trim()) params.set("search", search.trim());
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        return params.toString();
    }, [page, search, from, to]);

    const showResult = useCallback((result: ApiResult) => {
        setSales(result.data || []);
        setTotalPages(pageCount(result));
        setTotalBills(result.summary?.totalBills || 0);
        setSummary(result.summary || null);
    }, []);

    const load = useCallback(async () => {
        // Only the latest request may update state.
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        const cached = cacheGet(query);
        let redirecting = false;
        setError("");

        if (cached) {
            // Instant render from cache, then verify in the background.
            showResult(cached.result);
            setLoading(false);
            setRefreshing(true);
        } else {
            setLoading(true);
            setRefreshing(false);
        }

        try {
            const { entry, changed } = await fetchSales(query, cached, controller.signal);
            if (controller.signal.aborted) return;

            if (changed) {
                const pages = pageCount(entry.result);

                // The requested page no longer exists (bills deleted elsewhere).
                // Jump to the last valid page; the new `page` triggers a refetch.
                if (page > pages) {
                    redirecting = true;
                    setTotalPages(pages);
                    setPage(pages);
                    return;
                }

                cacheSet(query, entry);
                showResult(entry.result);
            }
        } catch (err) {
            // Superseded or unmounted: a newer request owns the state now.
            if (controller.signal.aborted) return;

            // If we already show cached data, keep it when the background
            // check fails (offline, server hiccup) instead of replacing it
            // with an error screen.
            if (!cached) {
                setError(
                    err instanceof Error ? err.message : "An unexpected error occurred."
                );
            }
        } finally {
            if (!controller.signal.aborted && !redirecting) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [query, page, showResult]);

    // NOTE: takes no arguments on purpose. It is passed straight to onClick
    // handlers, and any parameter would receive the click event.
    const reload = useCallback(() => {
        void load();
    }, [load]);

    useEffect(() => {
        // Debounce only while typing a NEW search. Page changes and cached
        // queries go out immediately.
        const delay =
            !cacheGet(query) && search !== lastSearchRef.current ? 300 : 0;
        lastSearchRef.current = search;

        const timer = window.setTimeout(load, delay);
        return () => {
            window.clearTimeout(timer);
            // Inputs changed (or unmounted): drop the stale in-flight request.
            abortRef.current?.abort();
        };
    }, [load, query, search]);

    // Coming back to the tab: check for changes made by other users/devices.
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === "visible") void load();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
    }, [load]);

    const clearFilters = useCallback(() => {
        setSearchState("");
        setFromState("");
        setToState("");
        setPage(1);
    }, []);

    return {
        sales, loading, refreshing, error, summary,
        search, from, to, page, totalPages, totalBills,
        setSearch, setFrom, setTo, setPage,
        clearFilters, reload,
        hasFilters: Boolean(search || from || to),
    };
}

