import { handlePrismaError } from "@/lib/errorHandlerBackend";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const getAllPaymentItems = await prisma.paymentItems.findMany({
      include: {
        // student: true,
        PaymentType: true,
        payment: true,
        student: {
          include: {
            class: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(getAllPaymentItems);
  } catch (error) {
    return handlePrismaError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      studentId,
      paymentTypeId,
      quantity,
      amount,
      subtotal,
      month,
      name,
      year,
      skuType,
    } = body;
    const createPaymentItems = await prisma.paymentItems.create({
      data: {
        studentId,
        paymentTypeId,
        quantity: Number(quantity),
        amount: Number(amount),
        subtotal: Number(subtotal),
        month,
        name,
        year,
        skuType,
      },
    });

    console.log(
      "[PaymentItems] Created with quantity:",
      createPaymentItems.quantity,
    );

    return NextResponse.json(createPaymentItems);
  } catch (error) {
    return handlePrismaError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      id,
      studentId,
      paymentTypeId,
      quantity,
      amount,
      subtotal,
      month,
      name,
      year,
      skuType,
    } = body;

    // Update payment item
    const updatedPaymentItems = await prisma.paymentItems.update({
      where: {
        id,
      },
      data: {
        studentId,
        paymentTypeId,
        quantity: Number(quantity),
        amount: Number(amount),
        subtotal: Number(subtotal),
        month,
        name,
        year,
        skuType,
      },
    });

    // Jika item memiliki paymentId, hitung ulang total amount di tabel payments
    if (updatedPaymentItems.paymentId) {
      const aggregation = await prisma.paymentItems.aggregate({
        where: {
          paymentId: updatedPaymentItems.paymentId,
        },
        _sum: {
          subtotal: true,
        },
      });

      // Update total amount di tabel payments
      await prisma.payment.update({
        where: {
          id: updatedPaymentItems.paymentId,
        },
        data: {
          amount: aggregation._sum.subtotal || 0,
        },
      });
    }

    return NextResponse.json(updatedPaymentItems);
  } catch (error) {
    return handlePrismaError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { id, ids } = await request.json();
    // Accept both a single `id` and an `ids` array. Never fall through to an
    // empty `where`, which would wipe the whole table.
    const idList: string[] = Array.isArray(ids) ? ids : id ? [id] : [];

    if (idList.length === 0) {
      return NextResponse.json(
        { message: "Tidak ada id yang dikirim" },
        { status: 400 },
      );
    }

    // Ambil paymentId sebelum delete untuk recalculate nanti
    const itemsToDelete = await prisma.paymentItems.findMany({
      where: {
        id: { in: idList },
      },
      select: {
        paymentId: true,
      },
    });

    // Kumpulkan unique paymentIds yang perlu diupdate
    const paymentIds = [
      ...new Set(
        itemsToDelete
          .map((item) => item.paymentId)
          .filter((paymentId): paymentId is string => paymentId !== null),
      ),
    ];

    // Delete items
    const result = await prisma.paymentItems.deleteMany({
      where: {
        id: { in: idList },
      },
    });

    // Recalculate amount untuk setiap payment yang terpengaruh
    for (const paymentId of paymentIds) {
      const aggregation = await prisma.paymentItems.aggregate({
        where: {
          paymentId: paymentId,
        },
        _sum: {
          subtotal: true,
        },
      });

      await prisma.payment.update({
        where: {
          id: paymentId,
        },
        data: {
          amount: aggregation._sum.subtotal || 0,
        },
      });
    }

    return NextResponse.json({
      message: `Deleted ${result.count} payment items`,
      count: result.count,
    });
  } catch (error) {
    return handlePrismaError(error);
  }
}
