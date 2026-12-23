"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type SimStatus =
  | "idle"
  | "creating"
  | "pending"
  | "proof_uploaded"
  | "awaiting_review"
  | "paid"
  | "rejected"
  | "expired"
  | "cancelled";

export interface SimulatedOrder {
  orderId: string;
  requestId?: string;
  studentId: string;
  itemIds: string[];
  total: number;
  bankAccountId: string;
  bankLabel?: string;
  channel: "SIM_VA" | "SIM_QR" | "SIM_TRANSFER";
  status: SimStatus;
  expiresAt: string;
  createdAt: string;
}

interface SimulatedPaymentState {
  order: SimulatedOrder | null;
  createOrder: (input: {
    orderId?: string;
    studentId: string;
    itemIds: string[];
    total: number;
    bankAccountId: string;
    bankLabel?: string;
    channel?: SimulatedOrder["channel"];
  }) => SimulatedOrder;
  attachRequest: (requestId: string) => void;
  setStatus: (status: SimStatus) => void;
  setOrder: (order: SimulatedOrder | null) => void;
  reset: () => void;
}

const newOrderId = () =>
  `SIM-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

export const useSimulatedPaymentStore = create<SimulatedPaymentState>()(
  persist(
    (set) => ({
      order: null,
      createOrder: (input) => {
        const now = new Date();
        const order: SimulatedOrder = {
          orderId: input.orderId ?? newOrderId(),
          studentId: input.studentId,
          itemIds: input.itemIds,
          total: input.total,
          bankAccountId: input.bankAccountId,
          bankLabel: input.bankLabel,
          channel: input.channel ?? "SIM_TRANSFER",
          status: "pending",
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        };
        set({ order });
        return order;
      },
      attachRequest: (requestId) =>
        set((state) =>
          state.order ? { order: { ...state.order, requestId } } : state,
        ),
      setStatus: (status) =>
        set((state) => (state.order ? { order: { ...state.order, status } } : state)),
      setOrder: (order) => set({ order }),
      reset: () => set({ order: null }),
    }),
    { name: "rahmaniyah-simulated-payment" },
  ),
);
