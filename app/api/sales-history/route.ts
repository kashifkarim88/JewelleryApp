import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

// Always evaluate per request; freshness is handled through ETag below.
export const dynamic = "force-dynamic";

// "no-cache" = the client may keep a copy but must revalidate it every time.
const CACHE_HEADERS = { "Cache-Control": "private, no-cache" };

/** True when the client's If-None-Match header matches our current ETag. */
function isNotModified(ifNoneMatch: string | null, etag: string) {
    if (!ifNoneMatch) return false;
    if (ifNoneMatch.trim() === "*") return true;

    const strip = (tag: string) => tag.trim().replace(/^W\//, "");
    return ifNoneMatch.split(",").some((tag) => strip(tag) === strip(etag));
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);

        // Pagination
        const page = Math.max(
            1,
            Number(searchParams.get("page")) || 1
        );

        const pageSize = Math.min(
            20,
            Math.max(1, Number(searchParams.get("pageSize")) || 20)
        );

        const skip = (page - 1) * pageSize;

        // Search
        const search = searchParams.get("search")?.trim() || "";

        // Date filters (YYYY-MM-DD)
        const from = searchParams.get("from");
        const to = searchParams.get("to");

        const where: any = {};

        if (search) {
            where.OR = [
                {
                    billSerialNumber: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    customer: {
                        is: {
                            name: {
                                contains: search,
                                mode: "insensitive",
                            },
                        },
                    },
                },
                {
                    customer: {
                        is: {
                            phone: {
                                contains: search,
                            },
                        },
                    },
                },
                {
                    items: {
                        some: {
                            OR: [
                                {
                                    itemCode: {
                                        contains: search,
                                        mode: "insensitive",
                                    },
                                },
                                {
                                    categoryName: {
                                        contains: search,
                                        mode: "insensitive",
                                    },
                                },
                            ],
                        },
                    },
                },
            ];
        }

        if (from || to) {
            where.createdAt = {};

            if (from) {
                const fromDate = new Date(`${from}T00:00:00.000Z`);

                if (Number.isNaN(fromDate.getTime())) {
                    return NextResponse.json(
                        { success: false, message: "Invalid from date" },
                        { status: 400 }
                    );
                }

                where.createdAt.gte = fromDate;
            }

            if (to) {
                const toDate = new Date(`${to}T23:59:59.999Z`);

                if (Number.isNaN(toDate.getTime())) {
                    return NextResponse.json(
                        { success: false, message: "Invalid to date" },
                        { status: 400 }
                    );
                }

                where.createdAt.lte = toDate;
            }
        }

        /* -------------------------------------------------------------- */
        /* STEP 1: one cheap "fingerprint" query for the filtered set.     */
        /* It also supplies the totals the summary needs, so no extra      */
        /* count/aggregate queries are required later.                     */
        /*                                                                 */
        /* Run BEFORE the data queries on purpose: if a write sneaks in    */
        /* between the two steps, the ETag is older than the data, so the  */
        /* client simply refetches once more. It can never keep stale data.*/
        /* -------------------------------------------------------------- */
        const [stamp, customerStamp] = await Promise.all([
            prisma.bill.aggregate({
                where,
                _count: { _all: true },
                _max: { createdAt: true },
                _sum: {
                    discount: true,
                    extraDiscount: true,
                    advancePaid: true,
                    exchangeValue: true,
                    finalTotal: true,
                },
            }),

            // Bill has no updatedAt, but Customer does. Name/phone edits are
            // saved on the customer row, so its newest updatedAt catches them.
            prisma.customer.aggregate({
                where: { bills: { some: where } },
                _max: { updatedAt: true },
            }),
        ]);

        const etag = `W/"${createHash("sha1")
            .update(
                JSON.stringify({
                    v: 1, // bump to invalidate every client's cached copy
                    page,
                    pageSize,
                    search,
                    from,
                    to,
                    count: stamp._count._all,
                    maxCreated: stamp._max.createdAt?.toISOString() ?? null,
                    customersUpdated: customerStamp._max.updatedAt?.toISOString() ?? null,
                    sums: [
                        stamp._sum.discount,
                        stamp._sum.extraDiscount,
                        stamp._sum.advancePaid,
                        stamp._sum.exchangeValue,
                        stamp._sum.finalTotal,
                    ].map((value) => (value == null ? "0" : value.toString())),
                })
            )
            .digest("hex")}"`;

        // Nothing changed since the client's copy: skip all the heavy queries.
        if (isNotModified(request.headers.get("if-none-match"), etag)) {
            return new NextResponse(null, {
                status: 304,
                headers: { ETag: etag, ...CACHE_HEADERS },
            });
        }

        /* -------------------------------------------------------------- */
        /* STEP 2: load the page and the remaining statistics              */
        /* -------------------------------------------------------------- */
        const [
            bills,
            totalItems,
            itemTotals,
            outstandingTotals,
            overpaidTotals,
            paidBills,
            pendingBills,
        ] = await Promise.all([
            prisma.bill.findMany({
                where,
                orderBy: {
                    createdAt: "desc",
                },
                skip,
                take: pageSize,
                include: {
                    customer: true,
                    items: {
                        orderBy: {
                            createdAt: "asc",
                        },
                        include: {
                            diamondDetails: true,
                            stoneDetails: true,
                            beadDetails: true,
                        },
                    },
                },
            }),

            prisma.billItem.count({
                where: {
                    bill: {
                        is: where,
                    },
                },
            }),

            // Total value of sold items
            prisma.billItem.aggregate({
                where: {
                    bill: {
                        is: where,
                    },
                },
                _sum: {
                    itemTotal: true,
                },
            }),

            // Only positive remaining balances
            prisma.bill.aggregate({
                where: {
                    AND: [
                        where,
                        {
                            finalTotal: {
                                gt: 0,
                            },
                        },
                    ],
                },
                _sum: {
                    finalTotal: true,
                },
            }),

            // Only negative balances (customer overpayments)
            prisma.bill.aggregate({
                where: {
                    AND: [
                        where,
                        {
                            finalTotal: {
                                lt: 0,
                            },
                        },
                    ],
                },
                _sum: {
                    finalTotal: true,
                },
            }),

            // Fully paid or overpaid bills
            prisma.bill.count({
                where: {
                    AND: [
                        where,
                        {
                            finalTotal: {
                                lte: 0,
                            },
                        },
                    ],
                },
            }),

            // Bills with an outstanding balance
            prisma.bill.count({
                where: {
                    AND: [
                        where,
                        {
                            finalTotal: {
                                gt: 0,
                            },
                        },
                    ],
                },
            }),
        ]);

        // Use Decimal arithmetic to avoid floating-point money errors
        const zero = new Prisma.Decimal(0);

        const totalBills = stamp._count._all;

        const itemTotal = itemTotals._sum.itemTotal ?? zero;
        const discount = stamp._sum.discount ?? zero;
        const extraDiscount = stamp._sum.extraDiscount ?? zero;
        const advancePaid = stamp._sum.advancePaid ?? zero;
        const exchangeValue = stamp._sum.exchangeValue ?? zero;

        const totalSales = itemTotal
            .minus(discount)
            .minus(extraDiscount);

        const outstandingBalance =
            outstandingTotals._sum.finalTotal ?? zero;

        const overpaidCredit = (
            overpaidTotals._sum.finalTotal ?? zero
        ).abs();

        return NextResponse.json(
            {
                success: true,

                data: bills,

                pagination: {
                    page,
                    pageSize,
                    totalBills,
                    totalPages: Math.ceil(totalBills / pageSize),
                    hasNextPage: page * pageSize < totalBills,
                    hasPreviousPage: page > 1,
                },

                summary: {
                    totalBills,
                    totalItems,

                    totalSales: totalSales.toFixed(2),

                    totalAdvancePaid: advancePaid.toFixed(2),

                    totalExchangeValue: exchangeValue.toFixed(2),

                    totalRemainingBalance: outstandingBalance.toFixed(2),

                    totalOverpaid: overpaidCredit.toFixed(2),

                    paidBills,
                    pendingBills,
                },
            },
            { headers: { ETag: etag, ...CACHE_HEADERS } }
        );

    } catch (error) {
        console.error("Sales history API error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to fetch sales history",
            },
            { status: 500 }
        );
    }
}