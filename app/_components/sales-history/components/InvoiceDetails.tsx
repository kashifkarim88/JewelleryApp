import { Gem, Wallet } from "lucide-react";
import type { Sale } from "../types";
import { money } from "../utils";
import BillValue from "./BillValue";
import SoldItemCard from "./SoldItemCard";

export default function InvoiceDetails({ sale }: { sale: Sale }) {
    const itemCount = sale.items?.length || 0;

    return (
        <div className="border-t border-indigo-200 bg-gradient-to-b from-indigo-50/70 via-slate-50 to-white p-4 sm:p-5">
            {/* Bill payment summary */}
            <div className="mb-5 overflow-hidden rounded-xl border border-blue-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-blue-100 bg-blue-50 px-3 py-3">
                    <Wallet size={16} className="text-blue-600" />
                    <h3 className="text-sm font-bold text-blue-950">Bill payment summary</h3>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-blue-50/40 p-3 sm:grid-cols-4">
                    <BillValue
                        label="Total Discount"
                        value={money(Number(sale.extraDiscount || 0) + Number(sale.discount || 0))}
                    />
                    <BillValue label="Exchange value" value={money(sale.exchangeValue)} />
                    <BillValue label="Advance paid" value={money(sale.advancePaid)} />
                </div>
            </div>

            {/* Items header */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-3">
                <div className="flex items-center gap-2">
                    <Gem size={16} className="text-violet-600" />
                    <h3 className="text-sm font-bold text-violet-950">Items in this invoice</h3>
                </div>

                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200">
                    {itemCount} recorded
                </span>
            </div>

            {itemCount ? (
                <div className="space-y-3">
                    {sale.items.map((item, index) => (
                        <SoldItemCard key={item.id} item={item} index={index} />
                    ))}
                </div>
            ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-400">
                    No item details were saved for this bill.
                </div>
            )}
        </div>
    );
}
