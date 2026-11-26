import { Gem } from "lucide-react";
import type { Detail } from "../types";
import { money, numeric } from "../utils";

type DetailType = "diamond" | "stone" | "bead";

const STYLES = {
    diamond: {
        border: "border-sky-200",
        header: "border-sky-200 bg-sky-100/80",
        icon: "text-sky-700",
        title: "text-sky-950",
        count: "text-sky-700 ring-sky-200",
        tableHead: "bg-sky-50",
        rowHover: "hover:bg-sky-50/70",
    },
    stone: {
        border: "border-emerald-200",
        header: "border-emerald-200 bg-emerald-100/80",
        icon: "text-emerald-700",
        title: "text-emerald-950",
        count: "text-emerald-700 ring-emerald-200",
        tableHead: "bg-emerald-50",
        rowHover: "hover:bg-emerald-50/70",
    },
    bead: {
        border: "border-amber-200",
        header: "border-amber-200 bg-amber-100/80",
        icon: "text-amber-700",
        title: "text-amber-950",
        count: "text-amber-700 ring-amber-200",
        tableHead: "bg-amber-50",
        rowHover: "hover:bg-amber-50/70",
    },
} as const;

const FALLBACK_NAME: Record<DetailType, string> = {
    diamond: "Diamond",
    stone: "Stone",
    bead: "Bead",
};

const TH = "px-3 py-2.5 text-[10px] font-bold uppercase tracking-wide text-slate-500";

export default function ComponentDetails({
    title,
    rows,
    type,
}: {
    title: string;
    rows: Detail[];
    type: DetailType;
}) {
    const isDiamond = type === "diamond";
    const s = STYLES[type];

    return (
        <section className={`min-w-0 overflow-hidden rounded-xl border bg-white shadow-sm ${s.border}`}>
            <div className={`flex items-center gap-2 border-b px-3 py-2.5 ${s.header}`}>
                <Gem size={14} className={s.icon} />
                <h4 className={`text-xs font-bold uppercase tracking-wide ${s.title}`}>{title}</h4>
                <span className={`ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold ring-1 ${s.count}`}>
                    {rows.length}
                </span>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] border-collapse text-left">
                    <thead>
                        <tr className={`border-b border-slate-200 ${s.tableHead}`}>
                            <th className={TH}>Name</th>
                            <th className={`${TH} text-right`}>Weight</th>
                            <th className={`${TH} text-center`}>Qty</th>
                            {isDiamond && (
                                <>
                                    <th className={`${TH} text-right`}>Rate</th>
                                    <th className={`${TH} text-center`}>Color</th>
                                    <th className={`${TH} text-center`}>Clarity</th>
                                    <th className={`${TH} text-center`}>Cut</th>
                                </>
                            )}
                            <th className={`${TH} text-right`}>Price</th>
                        </tr>
                    </thead>

                    <tbody>
                        {rows.map((row, index) => (
                            <tr
                                key={row.id || index}
                                className={`border-b border-slate-100 last:border-b-0 ${s.rowHover}`}
                            >
                                <td className="px-3 py-3 text-xs font-semibold text-slate-800">
                                    {row.name || FALLBACK_NAME[type]}
                                </td>
                                <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-slate-600">
                                    {numeric(row.weight)} g
                                </td>
                                <td className="px-3 py-3 text-center text-xs text-slate-600">
                                    {row.quantity ?? "—"}
                                </td>
                                {isDiamond && (
                                    <>
                                        <td className="whitespace-nowrap px-3 py-3 text-right text-xs text-slate-600">
                                            {money(row.rate)}
                                        </td>
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">{row.color || "—"}</td>
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">{row.clarity || "—"}</td>
                                        <td className="px-3 py-3 text-center text-xs text-slate-600">{row.cut || "—"}</td>
                                    </>
                                )}
                                <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-slate-800">
                                    {money(row.price)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
