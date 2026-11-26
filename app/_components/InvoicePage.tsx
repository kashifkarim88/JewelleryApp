
"use client";

import { useInvoiceLogic, type PrintCartItem } from '../hooks/useInvoiceLogic';
import { SectionHeader } from './_billing/SectionHeader';
import { BillingSummary } from './_billing/BillingSummary';
import { PrintInvoice } from './PrintInvoice';
import DynamicMetalRateModal from './_billing/billingmodels/DynamicMetalRateModal';
import { CustomerSearchSection } from './_billing/invoicemodels/CustomerSearchSection';
import { CartList } from './_billing/invoicemodels/CartList';

export default function InvoicePage() {
    const {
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
        orderNumber,
        setOrderNumber,
    } = useInvoiceLogic();

    const {
        customer,
        setCustomer,
        itemInput,
        setItemInput,
        cart,
        updateItemDetail,
        removeItem,
        calculateItemPrice,
        calculateItemGrossPrice,
        calculateAddons,
        discount,
        extraDiscount,
        setExtraDiscount,
        exchangeValue,
        setExchangeValue,
        advance,
        setAdvance,
        finalTotal,
        updateNestedDetail,
    } = billing;

    /*
     * Use the prepared print items when printing.
     * Otherwise, use the normal cart items.
     */
    const activePrintItems: PrintCartItem[] =
        printData?.items || cart;

    /*
     * Single-item invoice:
     * Only that item's discount is applied.
     *
     * Full invoice:
     * Use the complete invoice discount.
     */
    const printDiscount = printData?.isSingle
        ? Number(activePrintItems[0]?.discount || 0)
        : Number(discount || 0);

    /*
     * Exchange value is only applied to the full invoice.
     */
    const printExchangeValue = printData?.isSingle
        ? 0
        : Number(exchangeValue || 0);

    /*
     * Single-item invoice:
     * Only the selected item's advance.
     *
     * Full invoice:
     * Item advances + overall advance.
     */
    const printAdvance = printData?.isSingle
        ? Number(activePrintItems[0]?.advance || 0)
        : Number(billing.totalAdvance || 0);

    /*
     * Single-item total:
     * Gross itemTotal - its discount - its advance.
     *
     * Full invoice:
     * Use the complete billing finalTotal.
     */
    const printFinalTotal = printData?.isSingle
        ? Math.max(
            0,
            Number(activePrintItems[0]?.itemTotal || 0) -
            Number(activePrintItems[0]?.discount || 0) -
            Number(activePrintItems[0]?.advance || 0)
        )
        : Number(finalTotal || 0);

    return (
        <>
            {isPrinting && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm print:hidden">
                    <div className="w-[320px] rounded-2xl bg-white p-7 shadow-2xl text-center">
                        <div className="mx-auto mb-5 h-14 w-14 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800"></div>

                        <h2 className="text-lg font-bold text-slate-900">
                            Generating Invoice...
                        </h2>

                        <p className="mt-2 text-sm text-slate-500">
                            Please wait while we generate your invoice
                            and prepare it for printing.
                        </p>

                        <div className="mt-5 flex items-center justify-center gap-2 text-xs font-medium text-slate-400">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-slate-500"></span>
                            <span>Processing...</span>
                        </div>
                    </div>
                </div>
            )}

            <PrintInvoice
                customer={customer}
                cart={activePrintItems.map((item) => {
                    /*
                     * Single-item print uses itemTotal.
                     * Full invoice processing uses peritemTotal.
                     *
                     * Both represent the gross item amount.
                     */
                    const gross = printData
                        ? (
                            printData.isSingle
                                ? Number(item.itemTotal ?? 0)
                                : Number(item.peritemTotal ?? 0)
                        )
                        : calculateItemGrossPrice(item);

                    return {
                        ...item,

                        itemTotal: gross,
                        peritemTotal: gross,

                        stonesTotal: calculateAddons(item),
                    };
                })}
                discount={printDiscount}
                exchangeValue={printExchangeValue}
                advance={printAdvance}
                finalTotal={printFinalTotal}
                billSerialNumber={printData?.billSerialNumber || ""}
                orderNumber={printData?.orderNumber || ""}
            />

            <div className="print:hidden min-h-screen bg-[#F8FAFC] p-4 lg:p-8 text-slate-900 antialiased">
                <div className="max-w-[1600px] mx-auto">
                    <SectionHeader />

                    <div className="flex flex-col lg:flex-row gap-6 items-start mt-8">
                        <div className="flex-[3] w-full space-y-6">
                            <CustomerSearchSection
                                customer={customer}
                                setCustomer={setCustomer}
                                itemInput={itemInput}
                                setItemInput={setItemInput}
                                showLoader={showLoader}
                                errorMessage={errorMessage}
                                setErrorMessage={setErrorMessage}
                                onAddProduct={handleAddProduct}
                            />

                            <CartList
                                cart={cart}
                                editId={editId}
                                setEditId={setEditId}
                                updateItemDetail={updateItemDetail}
                                removeItem={removeItem}
                                updateNestedDetail={updateNestedDetail}
                                calculateItemPrice={calculateItemPrice}
                                calculateAddons={calculateAddons}
                                onClearAll={handleClearAll}
                                onPrintSingle={(item) =>
                                    handlePrint([item], true)
                                }
                            />
                        </div>

                        <div className="w-full lg:w-80 sticky top-8 flex-shrink-0">
                            <BillingSummary
                                cart={cart}
                                discount={discount}
                                itemDiscountsSum={billing.itemDiscountsSum}
                                extraDiscount={extraDiscount}
                                setExtraDiscount={setExtraDiscount}
                                exchangeValue={exchangeValue}
                                setExchangeValue={setExchangeValue}
                                advance={advance}
                                setAdvance={setAdvance}
                                finalTotal={finalTotal}
                                orderNumber={orderNumber}
                                setOrderNumber={setOrderNumber}
                                onPrintFull={() =>
                                    handlePrint(cart, false)
                                }
                            />
                        </div>
                    </div>
                </div>
            </div>

            {isModalOpen && rateTarget && (
                <DynamicMetalRateModal
                    isOpen={isModalOpen}
                    tempRate={tempRate}
                    pendingItem={pendingItem}
                    rateLabel={rateTarget.label}
                    setTempRate={setTempRate}
                    onClose={closeModal}
                    onConfirm={confirmDynamicRate}
                />
            )}
        </>
    );
}
