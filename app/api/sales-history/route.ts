
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);

        // Pagination
        const page = Math.max(
            1,
            Number(searchParams.get("page")) || 1
        );

        const pageSize = Math.min(
            100,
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

        // Fetch bills and calculate statistics using the same filters
        const [
            bills,
            totalBills,
            totalItems,
            itemTotals,
            billTotals,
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

            prisma.bill.count({ where }),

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

            // Bill-level discounts and advances
            prisma.bill.aggregate({
                where,
                _sum: {
                    discount: true,
                    extraDiscount: true,
                    advancePaid: true,
                    exchangeValue: true,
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

        const itemTotal = itemTotals._sum.itemTotal ?? zero;
        const discount = billTotals._sum.discount ?? zero;
        const extraDiscount = billTotals._sum.extraDiscount ?? zero;
        const advancePaid = billTotals._sum.advancePaid ?? zero;
        const exchangeValue = billTotals._sum.exchangeValue ?? zero;

        const totalSales = itemTotal
            .minus(discount)
            .minus(extraDiscount);

        const outstandingBalance =
            outstandingTotals._sum.finalTotal ?? zero;

        const overpaidCredit = (
            overpaidTotals._sum.finalTotal ?? zero
        ).abs();

        return NextResponse.json({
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
        });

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
