import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

// Next.js 15: params is a Promise. On Next.js 14 use:
//   { params }: { params: { billSerialNumber: string } }
// and remove the `await` before params.
type Ctx = { params: Promise<{ billSerialNumber: string }> };

const fail = (message: string, status = 400) =>
    NextResponse.json({ success: false, message }, { status });

const D = (value: unknown) => new Prisma.Decimal((value as any) ?? 0);

/* ------------------------------------------------------------------ */
/* DELETE /api/sales-history/:billSerialNumber                         */
/* ------------------------------------------------------------------ */
export async function DELETE(_request: NextRequest, { params }: Ctx) {
    const { billSerialNumber } = await params;

    try {
        // Items + diamond/stone/bead rows are removed by onDelete: Cascade.
        const result = await prisma.bill.deleteMany({
            where: { billSerialNumber },
        });

        if (result.count === 0) return fail("Bill not found.", 404);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Delete bill error:", error);

        // P2003 = foreign key constraint (a child table has no cascade)
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2003"
        ) {
            return fail(
                "This bill has linked records that block deletion. Add onDelete: Cascade to the bill item relations.",
                409
            );
        }

        return fail("Failed to delete bill.", 500);
    }
}

/* ------------------------------------------------------------------ */
/* PUT /api/sales-history/:billSerialNumber                            */
/* ------------------------------------------------------------------ */
export async function PUT(request: NextRequest, { params }: Ctx) {
    const { billSerialNumber } = await params;

    try {
        const body = await request.json();

        const customerName = String(body.customerName ?? "").trim();
        const customerPhone = String(body.customerPhone ?? "").trim();

        const amounts = [
            body.discount,
            body.extraDiscount,
            body.exchangeValue,
            body.advancePaid,
        ].map(Number);

        if (
            !customerName ||
            amounts.some((n) => !Number.isFinite(n) || n < 0)
        ) {
            return fail("Invalid data.");
        }

        const [discount, extraDiscount, exchangeValue, advancePaid] =
            amounts.map((n) => new Prisma.Decimal(n));

        const bill = await prisma.bill.findFirst({
            where: { billSerialNumber },
            include: { customer: true },
        });

        if (!bill) return fail("Bill not found.", 404);

        // Remaining = items - discounts - exchange - advance, so each change
        // moves the stored remaining balance by the same amount.
        const finalTotal = D(bill.finalTotal)
            .plus(
                D(bill.discount)
                    .plus(D(bill.extraDiscount))
                    .minus(discount)
                    .minus(extraDiscount)
            )
            .plus(D(bill.exchangeValue).minus(exchangeValue))
            .plus(D(bill.advancePaid).minus(advancePaid));

        await prisma.$transaction(async (tx) => {
            // NOTE: this renames the customer on ALL of their bills.
            if (bill.customer) {
                await tx.customer.update({
                    where: { id: bill.customer.id },
                    data: { name: customerName, phone: customerPhone },
                });
            }

            await tx.bill.updateMany({
                where: { billSerialNumber },
                data: {
                    discount,
                    extraDiscount,
                    exchangeValue,
                    advancePaid,
                    finalTotal,
                },
            });
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Update bill error:", error);

        // P2002 = unique constraint (e.g. phone number already used)
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            return fail("Another customer already uses this phone number.", 409);
        }

        return fail("Failed to update bill.", 500);
    }
}