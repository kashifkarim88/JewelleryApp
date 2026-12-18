"use client";

import { useCallback, useEffect, useState } from "react";
import type { Sale, SoldItem, UpdateSalePayload } from "../types/salesHistory.types";
import { soldItems } from "../utils/salesHistory.helpers";
import { deleteSale, updateSale, returnItem, deleteItem, clearSalesHistoryCache } from "../services/salesHistory.api";
import { useSalesHistory } from "./useSalesHistory";
import { useTodayStats } from "./useTodayStats";

export function useSalesHistoryPage() {
    const {
        sales, loading, refreshing, error, summary,
        search, from, to, page, totalPages, totalBills,
        setSearch, setFrom, setTo, setPage,
        clearFilters, reload, hasFilters,
    } = useSalesHistory();

    const {
        stats: todayStats,
        error: todayError,
        reload: reloadToday,
    } = useTodayStats();

    // Refresh the invoice list and today's numbers together.
    const refreshAll = useCallback(() => {
        reload();
        reloadToday();
    }, [reload, reloadToday]);

    // Only one invoice expanded at a time.
    const [expanded, setExpanded] = useState<string | null>(null);
    const toggle = useCallback(
        (id: string) => setExpanded((prev) => (prev === id ? null : id)),
        []
    );

    const [editing, setEditing] = useState<Sale | null>(null);
    const [deleting, setDeleting] = useState<Sale | null>(null);
    const [printingSale, setPrintingSale] = useState<Sale | null>(null);
    // View-only invoice dialog (no printing).
    const [viewingSale, setViewingSale] = useState<Sale | null>(null);
    const [itemAction, setItemAction] = useState<{
        type: "return" | "delete";
        sale: Sale;
        item: SoldItem;
    } | null>(null);

    // PrintInvoice is rendered first; then the browser print dialog is opened.
    useEffect(() => {
        if (!printingSale) return;

        const handleAfterPrint = () => setPrintingSale(null);
        window.addEventListener("afterprint", handleAfterPrint);

        const timer = window.setTimeout(() => window.print(), 400);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("afterprint", handleAfterPrint);
        };
    }, [printingSale]);

    const openPrint = useCallback((sale: Sale) => {
        // Nothing to print when every item on the bill was returned.
        if ((sale.items?.length || 0) > 0 && soldItems(sale).length === 0) return;
        setPrintingSale(sale);
    }, []);

    const openReturnItem = useCallback(
        (sale: Sale, item: SoldItem) => setItemAction({ type: "return", sale, item }),
        []
    );
    const openDeleteItem = useCallback(
        (sale: Sale, item: SoldItem) => setItemAction({ type: "delete", sale, item }),
        []
    );

    const openEdit = useCallback((sale: Sale) => setEditing(sale), []);
    const openView = useCallback((sale: Sale) => setViewingSale(sale), []);
    const closeView = useCallback(() => setViewingSale(null), []);
    const openDelete = useCallback((sale: Sale) => setDeleting(sale), []);

    const handleSave = async (payload: UpdateSalePayload) => {
        if (!editing) return;
        await updateSale(editing.billSerialNumber, payload);
        clearSalesHistoryCache(); // our own change: never show a stale copy
        setEditing(null);
        refreshAll();
    };

    const handleDelete = async () => {
        if (!deleting) return;
        await deleteSale(deleting.billSerialNumber);
        clearSalesHistoryCache();
        setDeleting(null);
        setExpanded(null);
        reloadToday();

        // Deleted the last bill on this page: step back one page.
        // (If bills vanish elsewhere, the hook also clamps to the last page.)
        if (sales.length === 1 && page > 1) setPage(page - 1);
        else reload();
    };

    const handleItemAction = async () => {
        if (!itemAction) return;
        const { type, sale, item } = itemAction;

        if (type === "return") await returnItem(sale.billSerialNumber, item.id);
        else await deleteItem(sale.billSerialNumber, item.id);

        clearSalesHistoryCache(); // totals changed: never show a stale copy
        setItemAction(null);
        refreshAll();
    };

    // Collapse any open invoice and return to the top when changing page.
    const handlePageChange = useCallback(
        (next: number) => {
            setExpanded(null);
            setPage(next);
            window.scrollTo({ top: 0, behavior: "smooth" });
        },
        [setPage]
    );

    // Show the bar only when there is more than one page and no load error.
    const showPagination = !error && totalPages > 1;

    return {
        sales, loading, refreshing, error, summary, search, from, to, page, totalPages, totalBills,
        setSearch, setFrom, setTo, setPage, clearFilters, reload, hasFilters,
        todayStats, todayError, reloadToday, refreshAll, expanded, toggle,
        editing, setEditing, deleting, setDeleting, printingSale, viewingSale, closeView, itemAction, setItemAction,
        openPrint, openReturnItem, openDeleteItem, openEdit, openView, openDelete,
        handleSave, handleDelete, handleItemAction, handlePageChange, showPagination,
    };
}
