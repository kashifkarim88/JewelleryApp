export default function BillValue({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
            <p className="text-[11px] font-medium text-slate-400">{label}</p>
            <p className="mt-1 break-words text-sm font-bold text-slate-800">{value}</p>
        </div>
    );
}
