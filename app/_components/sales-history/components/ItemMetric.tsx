import React from "react";

export default function ItemMetric({
    icon,
    label,
    value,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
}) {
    return (
        <div className="bg-gradient-to-br from-slate-50 to-indigo-50/60 px-3 py-3">
            <div className="flex items-center gap-1.5 text-slate-400">
                {icon}
                <span className="text-[10px] font-semibold uppercase tracking-wide">
                    {label}
                </span>
            </div>
            <p className="mt-1.5 break-words text-sm font-semibold text-slate-700">{value}</p>
        </div>
    );
}
