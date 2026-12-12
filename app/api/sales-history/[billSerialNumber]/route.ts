import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

// Next.js 15: params is a Promise. On Next.js 14 use:
//   { params }: { params: { billSerialNumber: string } }
// and remove the `await` before params.
type Ctx = { params: Promise<{ billSerialNumber: string }> };

const fail = (message: string, status = 400) =>
    NextResponse.json({ success: false, message }, { status });

const isReturned = (item: { status: string | null }) =>
    (item.status ?? "").toLowerCase() === "returned";

const D = (value: unknown) => new Prisma.Decimal((value as any) ?? 0);

/* ------------------------------------------------------------------ */
/* VALIDATION HELPERS (PUT body is untrusted input)                    */
/* ------------------------------------------------------------------ */

class BadRequest extends Error { }

const bad = (message: string) => new BadRequest(message);

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);

/** Trimmed string. Empty -> null (or error when required). */
function text(
    v: unknown,
    field: string,
    { required = false, max = 200 }: { required?: boolean; max?: number } = {}
): string | null {
    if (v === null || v === undefined || v === "") {
        if (required) throw bad(`${field} is required.`);
        return null;
    }
    if (typeof v !== "string") throw bad(`${field} is invalid.`);
    const value = v.trim();
    if (!value) {
        if (required) throw bad(`${field} is required.`);
        return null;
    }
    if (value.length > max) throw bad(`${field} is too long.`);
    return value;
}

/** Finite number from 0 to 1e12. */
function amount(v: unknown, field: string): number {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1e12) {
        throw bad(`${field} is invalid.`);
    }
    return v;
}

const optAmount = (v: unknown, field: string): number | null =>
    v === null || v === undefined ? null : amount(v, field);

function optInt(v: unknown, field: string): number | null {
    const n = optAmount(v, field);
    if (n !== null && !Number.isInteger(n)) throw bad(`${field} must be a whole number.`);
    return n;
}

function parseRow(raw: unknown, field: string): Record<string, unknown> & { id: string } {
    if (!isRecord(raw)) throw bad(`${field} is invalid.`);
    if (typeof raw.id !== "string" || !raw.id) throw bad(`${field} is missing its id.`);
    return raw as Record<string, unknown> & { id: string };
}

// ItemStone: name, weight, quantity, price
function parseStone(raw: unknown, field: string) {
    const r = parseRow(raw, field);
    return {
        id: r.id,
        data: {
            name: text(r.name, `${field} name`),
            weight: optAmount(r.weight, `${field} weight`),
            quantity: optInt(r.quantity, `${field} quantity`),
            price: optAmount(r.price, `${field} price`),
        },
    };
}

// ItemDiamond: stone fields + rate, color, clarity, cut
function parseDiamond(raw: unknown, field: string) {
    const r = parseRow(raw, field);
    return {
        id: r.id,
        data: {
            name: text(r.name, `${field} name`),
            weight: optAmount(r.weight, `${field} weight`),
            quantity: optInt(r.quantity, `${field} quantity`),
            price: optAmount(r.price, `${field} price`),
            rate: optAmount(r.rate, `${field} rate`),
            color: text(r.color, `${field} color`, { max: 50 }),
            clarity: text(r.clarity, `${field} clarity`, { max: 50 }),
            cut: text(r.cut, `${field} cut`, { max: 50 }),
        },
    };
}

// ItemBead has no name column: weight, quantity, price only
function parseBead(raw: unknown, field: string) {
    const r = parseRow(raw, field);
    return {
        id: r.id,
        data: {
            weight: optAmount(r.weight, `${field} weight`),
            quantity: optInt(r.quantity, `${field} quantity`),
            price: optAmount(r.price, `${field} price`),
        },
    };
}

function parseList<T>(
    raw: unknown,
    field: string,
    parse: (row: unknown, field: string) => T
): T[] {
    if (!Array.isArray(raw) || raw.length > 100) throw bad(`${field} list is invalid.`);
    return raw.map((row, i) => parse(row, `${field} ${i + 1}`));
}

function parseItem(raw: unknown, index: number) {
    const f = `Item ${index + 1}`;
    if (!isRecord(raw)) throw bad(`${f} is invalid.`);
    if (typeof raw.id !== "string" || !raw.id) throw bad(`${f} is missing its id.`);

    return {
        id: raw.id,
        data: {
            categoryName: text(raw.categoryName, `${f} category`),
            description: text(raw.description, `${f} description`),
            metal: text(raw.metal, `${f} metal`, { max: 50 }),
            carat: text(raw.carat, `${f} carat`, { max: 50 }),
            workerName: text(raw.workerName, `${f} worker`),
            netWeight: amount(raw.netWeight, `${f} net weight`),
            wastagePercent: amount(raw.wastagePercent, `${f} wastage`),
            wastageGram: amount(raw.wastageGram, `${f} wastage weight`),
            making: amount(raw.making, `${f} making`),
            stonesTotal: amount(raw.stonesTotal, `${f} stones total`),
            itemTotal: amount(raw.itemTotal, `${f} total`),
            advance: amount(raw.advance, `${f} advance`),
        },
        diamonds: parseList(raw.diamondDetails, `${f} diamond`, parseDiamond),
        stones: parseList(raw.stoneDetails, `${f} stone`, parseStone),
        bead:
            raw.beadDetails === null || raw.beadDetails === undefined
                ? null
                : parseBead(raw.beadDetails, `${f} bead`),
    };
}

function parseBody(body: unknown) {
    if (!isRecord(body)) throw bad("Invalid data.");
    if (!Array.isArray(body.items) || body.items.length > 200) throw bad("Items are invalid.");

    const seen = new Set<string>();
    const items = body.items.map((raw, i) => {
        const item = parseItem(raw, i);
        if (seen.has(item.id)) throw bad("Duplicate item in request.");
        seen.add(item.id);
        return item;
    });

    return {
        customerName: text(body.customerName, "Customer name", { required: true })!,
        customerPhone: text(body.customerPhone, "Phone", { max: 30 }) ?? "",
        sellerName: text(body.sellerName, "Seller"),
        orderNumber: text(body.orderNumber, "Order number", { max: 50 }),
        discount: amount(body.discount, "Discount"),
        extraDiscount: amount(body.extraDiscount, "Extra discount"),
        exchangeValue: amount(body.exchangeValue, "Exchange value"),
        advancePaid: amount(body.advancePaid, "Advance paid"),
        items,
    };
}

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
        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return fail("Invalid data.");
        }

        const input = parseBody(body);

        const bill = await prisma.bill.findFirst({
            where: { billSerialNumber },
            include: {
                customer: true,
                items: {
                    include: {
                        diamondDetails: true,
                        stoneDetails: true,
                        beadDetails: true,
                    },
                },
            },
        });

        if (!bill) return fail("Bill not found.", 404);

        // Ownership: every id sent by the client must already belong to THIS bill.
        const existing = new Map(bill.items.map((item) => [item.id, item]));
        const idsOf = (rows: unknown): Set<string> =>
            new Set(
                (Array.isArray(rows) ? rows : rows ? [rows] : []).map(
                    (r: any) => r.id as string
                )
            );

        for (const item of input.items) {
            const current = existing.get(item.id);
            if (!current) return fail("An item does not belong to this bill.");
            if (isReturned(current)) return fail("Returned items can't be edited.");

            const diamondIds = idsOf(current.diamondDetails);
            const stoneIds = idsOf(current.stoneDetails);
            const beadIds = idsOf(current.beadDetails);

            if (item.diamonds.some((r) => !diamondIds.has(r.id)))
                return fail("A diamond row does not belong to this item.");
            if (item.stones.some((r) => !stoneIds.has(r.id)))
                return fail("A stone row does not belong to this item.");
            if (item.bead && !beadIds.has(item.bead.id))
                return fail("The bead row does not belong to this item.");
        }

        // Totals are computed here from stored values; the client's preview is never trusted.
        // Remaining = items - discounts - exchange - advance, so each change moves
        // the stored remaining balance by the same amount.
        const newItemTotals = new Map(
            input.items.map((item) => [item.id, D(item.data.itemTotal)])
        );
        // Returned items are no longer part of the bill total.
        const soldItems = bill.items.filter((item) => !isReturned(item));
        const oldItemsSum = soldItems.reduce(
            (sum, item) => sum.plus(D(item.itemTotal)),
            D(0)
        );
        const newItemsSum = soldItems.reduce(
            (sum, item) => sum.plus(newItemTotals.get(item.id) ?? D(item.itemTotal)),
            D(0)
        );

        const [discount, extraDiscount, exchangeValue, advancePaid] = [
            input.discount,
            input.extraDiscount,
            input.exchangeValue,
            input.advancePaid,
        ].map((n) => new Prisma.Decimal(n));

        const finalTotal = D(bill.finalTotal)
            .plus(newItemsSum.minus(oldItemsSum))
            .plus(
                D(bill.discount)
                    .plus(D(bill.extraDiscount))
                    .minus(discount)
                    .minus(extraDiscount)
            )
            .plus(D(bill.exchangeValue).minus(exchangeValue))
            .plus(D(bill.advancePaid).minus(advancePaid));

        await prisma.$transaction(
            async (tx) => {
                // NOTE: this renames the customer on ALL of their bills.
                if (bill.customer) {
                    await tx.customer.update({
                        where: { id: bill.customer.id },
                        data: { name: input.customerName, phone: input.customerPhone },
                    });
                }

                for (const item of input.items) {
                    await tx.billItem.update({ where: { id: item.id }, data: item.data });

                    for (const row of item.diamonds) {
                        await tx.itemDiamond.update({ where: { id: row.id }, data: row.data });
                    }
                    for (const row of item.stones) {
                        await tx.itemStone.update({ where: { id: row.id }, data: row.data });
                    }
                    if (item.bead) {
                        await tx.itemBead.update({ where: { id: item.bead.id }, data: item.bead.data });
                    }
                }

                await tx.bill.updateMany({
                    where: { billSerialNumber },
                    data: {
                        sellerName: input.sellerName,
                        orderNumber: input.orderNumber,
                        discount,
                        extraDiscount,
                        exchangeValue,
                        advancePaid,
                        finalTotal,
                    },
                });
            },
            { maxWait: 5000, timeout: 20000 }
        );

        return NextResponse.json({ success: true });
    } catch (error) {
        if (error instanceof BadRequest) return fail(error.message);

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