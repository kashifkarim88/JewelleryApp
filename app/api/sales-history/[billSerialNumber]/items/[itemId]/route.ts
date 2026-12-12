// app/api/sales-history/[billSerialNumber]/items/[itemId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

// Next.js 15: params is a Promise. On Next.js 14 use a plain object and remove the `await`.
type Ctx = { params: Promise<{ billSerialNumber: string; itemId: string }> };

class HttpError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

const fail = (message: string, status = 400) =>
    NextResponse.json({ success: false, message }, { status });

const isReturned = (item: { status: string | null }) =>
    (item.status ?? "").toLowerCase() === "returned";

function handleError(error: unknown, fallback: string) {
    if (error instanceof HttpError) return fail(error.message, error.status);
    console.error(fallback, error);
    return fail(fallback, 500);
}

/* ------------------------------------------------------------------ */
/* PATCH  { status: "returned" }  -> mark one bill item as returned    */
/* ------------------------------------------------------------------ */
export async function PATCH(request: NextRequest, { params }: Ctx) {
    const { billSerialNumber, itemId } = await params;

    try {
        // TODO: authenticate/authorise here, like your other routes.

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return fail("Invalid data.");
        }
        if (
            typeof body !== "object" ||
            body === null ||
            (body as { status?: unknown }).status !== "returned"
        ) {
            return fail("Invalid data.");
        }

        await prisma.$transaction(async (tx) => {
            // The item must belong to THIS bill.
            const item = await tx.billItem.findFirst({
                where: { id: itemId, billSerialNumber },
                select: { id: true, status: true, itemTotal: true },
            });
            if (!item) throw new HttpError(404, "Item not found.");
            if (isReturned(item)) throw new HttpError(409, "This item is already returned.");

            // Conditional update: two clicks at once can only return the item once.
            const updated = await tx.billItem.updateMany({
                where: {
                    id: itemId,
                    billSerialNumber,
                    OR: [{ status: null }, { status: { not: "returned" } }],
                },
                data: { status: "returned" },
            });
            if (updated.count === 0) throw new HttpError(409, "This item is already returned.");

            // Remaining = items - discounts - exchange - advance, so taking the item
            // off the bill lowers the stored remaining balance by its total.
            // (A negative result means the customer is owed a refund: "Overpaid".)
            await tx.bill.update({
                where: { billSerialNumber },
                data: { finalTotal: { decrement: item.itemTotal } },
            });
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        return handleError(error, "Failed to return item.");
    }
}

/* ------------------------------------------------------------------ */
/* DELETE -> permanently delete a RETURNED item (sub-rows cascade)     */
/* ------------------------------------------------------------------ */
export async function DELETE(_request: NextRequest, { params }: Ctx) {
    const { billSerialNumber, itemId } = await params;

    try {
        // TODO: authenticate/authorise here, like your other routes.

        const item = await prisma.billItem.findFirst({
            where: { id: itemId, billSerialNumber },
            select: { status: true },
        });
        if (!item) return fail("Item not found.", 404);
        if (!isReturned(item)) return fail("Only returned items can be deleted.", 409);

        // The bill total already excludes returned items, so it does not change.
        const result = await prisma.billItem.deleteMany({
            where: { id: itemId, billSerialNumber, status: "returned" },
        });
        if (result.count === 0) return fail("Item not found.", 404);

        return NextResponse.json({ success: true });
    } catch (error) {
        return handleError(error, "Failed to delete item.");
    }
}