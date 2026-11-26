
"use client";

import { useState, useTransition, useRef } from "react";
import { useBilling, type CartItem } from "../hooks/useBilling";
import { useGoldStore } from "../hooks/useGoldStore";

export interface StockItem {
    id: string;
    itemCode: string;
    metal?: string;
    carat?: string;
    stoneDetails?: any[];
    diamondDetails?: any[];
    categoryName?: string;
    netWeight?: string | number;
    wastagePercent?: string | number;
    making?: string | number;
    [key: string]: any;
}

export interface RateTarget {
    key:
    | "21K"
    | "24K"
    | "22K"
    | "20K"
    | "18K"
    | "14K"
    | "palladium"
    | "silver"
    | "platinum";
    label: string;
}

/*
 * PrintCartItem extends the normal CartItem.
 * itemTotal and peritemTotal are print-only fields.
 * Your original CartItem type remains unchanged.
 */
export type PrintCartItem = CartItem & {
    itemTotal?: number;
    peritemTotal?: number;
    stonesTotal?: number;
};

export interface PrintConfig {
    items: PrintCartItem[];
    isSingle: boolean;
    billSerialNumber: string;
    orderNumber: string;
}

export function useInvoiceLogic() {
    const billing = useBilling();
    const goldStore = useGoldStore();

    const [editId, setEditId] = useState<string | null>(null);
    const [printData, setPrintData] = useState<PrintConfig | null>(null);
    const [isPending, startTransition] = useTransition();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pendingItem, setPendingItem] = useState<StockItem | null>(null);
    const [tempRate, setTempRate] = useState("");
    const [rateTarget, setRateTarget] = useState<RateTarget | null>(null);

    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [localFetching, setLocalFetching] = useState(false);
    const [isPrinting, setIsPrinting] = useState(false);

    // Manual Order Number state
    const [orderNumber, setOrderNumber] = useState("");

    /*
     * Prevent multiple Print clicks from creating
     * multiple API requests / print dialogs.
     */
    const printLockRef = useRef(false);

    /*
     * Once a print operation succeeds, keep its operation ID.
     */
    const printOperationIdRef = useRef<string | null>(null);

    const showLoader =
        billing.isFetching ||
        localFetching ||
        isPending;

    const checkAndInterceptRate = (
        data: StockItem
    ): RateTarget | null => {
        const metal =
            data.metal?.trim().toLowerCase() || "gold";

        const carat =
            data.carat?.trim().toLowerCase() || "";

        switch (metal) {
            case "palladium":
                if (!goldStore.ratePalladium) {
                    return {
                        key: "palladium",
                        label: "Palladium",
                    };
                }
                break;

            case "silver":
                if (!goldStore.rateSilver) {
                    return {
                        key: "silver",
                        label: "Silver",
                    };
                }
                break;

            case "platinum":
                if (!goldStore.ratePlatinum) {
                    return {
                        key: "platinum",
                        label: "Platinum",
                    };
                }
                break;

            default:
                if (
                    metal === "gold" ||
                    metal.includes("gold")
                ) {
                    if (
                        carat.includes("24") &&
                        !goldStore.rate24ct
                    ) {
                        return {
                            key: "24K",
                            label: "24K Gold",
                        };
                    }

                    if (
                        carat.includes("22") &&
                        !goldStore.rate22ct
                    ) {
                        return {
                            key: "22K",
                            label: "22K Gold",
                        };
                    }

                    if (
                        carat.includes("21") &&
                        !goldStore.rate21ct
                    ) {
                        return {
                            key: "21K",
                            label: "21K Gold",
                        };
                    }

                    if (
                        carat.includes("20") &&
                        !goldStore.rate20ct
                    ) {
                        return {
                            key: "20K",
                            label: "20K Gold",
                        };
                    }

                    if (
                        carat.includes("18") &&
                        !goldStore.rate18ct
                    ) {
                        return {
                            key: "18K",
                            label: "18K Gold",
                        };
                    }

                    if (
                        carat.includes("14") &&
                        !goldStore.rate14ct
                    ) {
                        return {
                            key: "14K",
                            label: "14K Gold",
                        };
                    }
                }

                break;
        }

        return null;
    };

    const insertItemToCart = (itemData: StockItem) => {
        if (
            billing.cart.some(
                (i) => i.itemCode === itemData.itemCode
            )
        ) {
            setErrorMessage(
                `Item code "${itemData.itemCode}" is already in your cart.`
            );

            billing.setItemInput("");

            return;
        }

        const formattedItem: CartItem = {
            ...itemData,

            id:
                itemData.id ||
                `${itemData.itemCode}-${Date.now()}`,

            metal: itemData.metal || "Gold",

            carat: itemData.carat
                ? itemData.carat
                    .replace(/ct/gi, "K")
                    .trim()
                : "21K",

            categoryName:
                itemData.categoryName ||
                "Unknown Category",

            netWeight:
                Number(itemData.netWeight) || 0,

            wastagePercent:
                Number(itemData.wastagePercent) || 0,

            making:
                Number(itemData.making) || 0,

            discount: 0,
            advance: 0,

            stoneDetails:
                itemData.stoneDetails || [],

            diamondDetails:
                itemData.diamondDetails || [],
        };

        startTransition(() => {
            billing.setCart([
                formattedItem,
                ...billing.cart,
            ]);
        });

        billing.setItemInput("");
    };

    const handleAddProduct = async (
        e: React.FormEvent
    ) => {
        e.preventDefault();

        const query =
            billing.itemInput.trim().toUpperCase();

        if (!query) return;

        setLocalFetching(true);
        setErrorMessage(null);

        try {
            const res = await fetch(
                `/api/stocks?itemCode=${encodeURIComponent(
                    query
                )}`
            );

            if (res.status === 404) {
                setErrorMessage(
                    `Stock item matching code "${query}" could not be found.`
                );

                return;
            }

            if (!res.ok) {
                throw Error(
                    `Server returned unexpected error state status: ${res.status}`
                );
            }

            const data: StockItem = await res.json();

            if (
                !data ||
                Object.keys(data).length === 0
            ) {
                setErrorMessage(
                    `Received invalid or corrupted stock object metadata records for "${query}".`
                );

                return;
            }

            const target =
                checkAndInterceptRate(data);

            if (target) {
                setPendingItem(data);
                setRateTarget(target);
                setTempRate("");
                setIsModalOpen(true);

                return;
            }

            insertItemToCart(data);
        } catch (err) {
            console.error(
                "[STOCK_FETCH_EXCEPTION]:",
                err
            );

            setErrorMessage(
                "Network error: Failed to fetch item. Please check your connection or contact IT support."
            );
        } finally {
            setLocalFetching(false);
        }
    };

    const confirmDynamicRate = () => {
        if (
            !tempRate ||
            !rateTarget?.key
        ) {
            return;
        }

        const dynamicRateValue =
            tempRate.trim();

        switch (rateTarget.key) {
            case "21K":
                goldStore.setRate21ct(
                    dynamicRateValue
                );
                break;

            case "24K":
                goldStore.setRate24ct(
                    dynamicRateValue
                );
                break;

            case "22K":
                goldStore.setRate22ct(
                    dynamicRateValue
                );
                break;

            case "20K":
                goldStore.setRate20ct(
                    dynamicRateValue
                );
                break;

            case "18K":
                goldStore.setRate18ct(
                    dynamicRateValue
                );
                break;

            case "14K":
                goldStore.setRate14ct(
                    dynamicRateValue
                );
                break;

            case "palladium":
                goldStore.setRatePalladium(
                    dynamicRateValue
                );
                break;

            case "silver":
                goldStore.setRateSilver(
                    dynamicRateValue
                );
                break;

            case "platinum":
                goldStore.setRatePlatinum(
                    dynamicRateValue
                );
                break;
        }

        if (pendingItem) {
            insertItemToCart(pendingItem);
        }

        closeModal();
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setPendingItem(null);
        setRateTarget(null);
    };

    /*
     * Generate a stable ID for THIS print operation.
     */
    const createPrintOperationId = () => {
        return crypto.randomUUID();
    };

    /*
     * Save billing information to the database,
     * then print.
     */
    const handlePrint = async (
        items: CartItem[],
        isSingle: boolean
    ) => {
        if (printLockRef.current) {
            console.log(
                "[PRINT] Duplicate print click ignored."
            );

            return;
        }

        if (!items || items.length === 0) {
            setErrorMessage(
                "There are no items to print."
            );

            return;
        }

        if (
            !billing.customer.name.trim() ||
            !billing.customer.phone.trim()
        ) {
            setErrorMessage(
                "Please enter customer name and phone number before printing."
            );

            return;
        }

        printLockRef.current = true;
        setIsPrinting(true);

        setErrorMessage(null);

        const printOperationId =
            printOperationIdRef.current ||
            createPrintOperationId();

        printOperationIdRef.current =
            printOperationId;

        // Capture the current Order Number for this bill.
        const currentOrderNumber = orderNumber.trim();

        try {
            /*
             * Keep both total fields in the print data:
             *
             * itemTotal:
             * Used for the single-item invoice calculation.
             *
             * peritemTotal:
             * Used by the item processing / full invoice calculation.
             *
             * Both store the GROSS item amount, before deductions.
             */
            const preparedItems: PrintCartItem[] = items.map((item) => {
                const grossItemTotal =
                    billing.calculateItemGrossPrice(item);

                const stonesTotal =
                    billing.calculateAddons(item);

                return {
                    ...item,

                    itemTotal: grossItemTotal,
                    peritemTotal: grossItemTotal,

                    stonesTotal,
                };
            });

            let billFinalTotal: number;

            let billDiscount: number;
            let billExtraDiscount: number;
            let billExchangeValue: number;
            let billAdvance: number;

            if (isSingle) {
                const singleItem = preparedItems[0];

                billDiscount =
                    Number(singleItem.discount || 0);

                billExtraDiscount = 0;
                billExchangeValue = 0;

                billAdvance =
                    Number(singleItem.advance || 0);

                billFinalTotal = Math.max(
                    0,
                    Math.round(
                        (
                            Number(singleItem.itemTotal || 0) -
                            billDiscount -
                            billAdvance
                        ) * 100
                    ) / 100
                );
            } else {
                billDiscount =
                    Number(billing.itemDiscountsSum) || 0;

                billExtraDiscount =
                    Number(billing.extraDiscount) || 0;

                billExchangeValue =
                    Number(billing.exchangeValue) || 0;

                // Includes item advances and overall advance.
                billAdvance =
                    Number(billing.totalAdvance) || 0;

                billFinalTotal =
                    Number(billing.finalTotal) || 0;
            }

            /*
             * Send billing snapshot to API.
             */
            const response = await fetch(
                "/api/billing",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json",
                    },

                    body: JSON.stringify({
                        printOperationId,

                        // Manual Order Number.
                        orderNumber:
                            currentOrderNumber || null,

                        customer: {
                            name:
                                billing.customer.name.trim(),

                            phone:
                                billing.customer.phone.trim(),
                        },

                        sellerName:
                            billing.customer.seller?.trim() ||
                            null,

                        discount: billDiscount,
                        extraDiscount: billExtraDiscount,
                        exchangeValue: billExchangeValue,
                        advancePaid: billAdvance,
                        finalTotal: billFinalTotal,

                        items: preparedItems,
                    }),
                }
            );

            const result =
                await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.error ||
                    "Failed to save billing information."
                );
            }

            console.log(
                "[PRINT] Bill saved successfully:",
                result.billSerialNumber,
                result.orderNumber
            );

            const savedBillSerialNumber = String(
                result.billSerialNumber ||
                result.bill_serial_number ||
                ""
            );

            /*
             * Save both numbers and prepared items for PrintInvoice.
             */
            setPrintData({
                items: preparedItems,
                isSingle,

                billSerialNumber:
                    savedBillSerialNumber,

                orderNumber:
                    result.orderNumber ??
                    currentOrderNumber,
            });

            setTimeout(() => {
                if (!printLockRef.current) {
                    return;
                }

                window.print();

                setIsPrinting(false);

                printLockRef.current = false;
                printOperationIdRef.current = null;

                if (
                    !isSingle &&
                    items.length > 0
                ) {
                    setTimeout(() => {
                        if (
                            window.confirm(
                                "Invoice generated successfully. Would you like to clear the current bill session parameters?"
                            )
                        ) {
                            billing.clearSession();
                            setErrorMessage(null);
                        }
                    }, 500);
                }
            }, 200);
        } catch (error: any) {
            console.error(
                "[PRINT_ERROR]:",
                error
            );

            printLockRef.current = false;
            setIsPrinting(false);

            printOperationIdRef.current = null;

            setErrorMessage(
                error?.message ||
                "Failed to save invoice. The invoice was NOT printed."
            );
        }
    };

    const handleClearAll = () => {
        if (
            window.confirm(
                "Are you sure you want to drop all active item allocations?"
            )
        ) {
            billing.clearSession();

            setErrorMessage(null);

            printOperationIdRef.current = null;

            printLockRef.current = false;
            setIsPrinting(false);

            setPrintData(null);

            // Clear the Order Number with the bill session.
            setOrderNumber("");
        }
    };

    return {
        billing,

        editId,
        setEditId,

        printData,

        showLoader,
        isPrinting,

        errorMessage,
        setErrorMessage,

        isModalOpen,

        tempRate,
        setTempRate,

        pendingItem,

        rateTarget,

        handleAddProduct,

        confirmDynamicRate,

        closeModal,

        handlePrint,

        handleClearAll,

        // Expose Order Number state to InvoicePage.
        orderNumber,
        setOrderNumber,
    };
}
