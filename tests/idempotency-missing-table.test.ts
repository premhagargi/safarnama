import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { withIdempotency } from "@/lib/idempotency";
import { publicErrorMessage } from "@/lib/admin/guard";

const missing = () => new Prisma.PrismaClientKnownRequestError("The table `public.IdempotencyKey` does not exist", { code: "P2021", clientVersion: "test" });

describe("before the IdempotencyKey table exists", () => {
  it("still runs the request instead of failing the booking", async () => {
    const prisma = { idempotencyKey: { create: vi.fn().mockRejectedValue(missing()) } };
    const handler = vi.fn().mockResolvedValue(NextResponse.json({ success: true }, { status: 201 }));
    const res = await withIdempotency(
      { prisma: prisma as never, scope: "booking.create", key: "abcdefgh-1234", body: { a: 1 }, required: true },
      handler
    );
    expect(handler).toHaveBeenCalledOnce();
    expect(res.status).toBe(201);
  });

  it("says plainly what the CRM screen needs", () => {
    expect(publicErrorMessage(missing(), "x")).toMatch(/database update/);
  });
});
