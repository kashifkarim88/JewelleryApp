import { Coins, Hammer, Layers3, Scale, UserRound, Wallet } from "lucide-react";
import type { SoldItem } from "../types";
import { money, numeric } from "../utils";
import ItemMetric from "./ItemMetric";
import ComponentDetails from "./ComponentDetails";

export default function SoldItemCard({
    item,
    index,
}: {
    item: SoldItem;
    index: number;
}) {
    const hasSubDetails =
        (item.diamondDetails?.length || 0) > 0 ||
        (item.stoneDetails?.length || 0) > 0 ||
        Boolean(item.beadDetails);

    return (
        <div className="overflow-hidden rounded-xl border border-violet-200 bg-white shadow-sm shadow-violet-100/70">
            <div className="flex flex-col gap-3 border-b border-violet-100 bg-violet-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-xs font-bold text-white shadow-sm">
                        {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="min-w-0">
                        <p className="font-bold text-slate-900">
                            {item.categoryName || item.description || "Jewellery item"}
                        </p>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="font-mono">
                                {item.itemCode || item.productCode || "No item code"}
                            </span>

                            {item.metal && (
                                <span className="rounded-md bg-sky-100 px-2 py-0.5 font-semibold text-sky-700">
                                    {item.metal}
                                </span>
                            )}

                            {item.carat && (
                                <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                                    {item.carat}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="sm:text-right">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        Item total
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold text-slate-950">
                        {money(item.itemTotal)}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-3 lg:grid-cols-6">
                <ItemMetric icon={<Scale size={14} />} label="Net weight" value={`${numeric(item.netWeight)} g`} />
                <ItemMetric icon={<Layers3 size={14} />} label="Wastage" value={`${numeric(item.wastagePercent, 2)}%`} />
                <ItemMetric icon={<Coins size={14} />} label="Wastage weight" value={`${numeric(item.wastageGram)} g`} />
                <ItemMetric icon={<Hammer size={14} />} label="Making" value={money(item.making)} />
                <ItemMetric icon={<UserRound size={14} />} label="Worker" value={item.workerName || "—"} />
                <ItemMetric icon={<Wallet size={14} />} label="Item advance" value={money(item.advance)} />
            </div>

            {hasSubDetails && (
                <div className="space-y-3 p-4">
                    {!!item.diamondDetails?.length && (
                        <ComponentDetails title="Diamond details" rows={item.diamondDetails} type="diamond" />
                    )}
                    {!!item.stoneDetails?.length && (
                        <ComponentDetails title="Stone details" rows={item.stoneDetails} type="stone" />
                    )}
                    {item.beadDetails && (
                        <ComponentDetails title="Bead details" rows={[item.beadDetails]} type="bead" />
                    )}
                </div>
            )}
        </div>
    );
}
