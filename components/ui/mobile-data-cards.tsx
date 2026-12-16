"use client";

import { flexRender, type Table as TanStackTable } from "@tanstack/react-table";
import * as React from "react";

/** Mobile card list for a TanStack table. Same cells as the table, no horizontal scroll. */
export function MobileDataCards<TData>({
  table,
  labels,
  className,
}: {
  table: TanStackTable<TData>;
  labels?: Record<string, string>;
  className?: string;
}) {
  const rows = table.getRowModel().rows;
  if (!rows.length) return null;

  return (
    <div className={className}>
      <div className="divide-y">
        {rows.map((row) => (
          <div key={row.id} className="space-y-2.5 px-3 py-3">
            {row
              .getVisibleCells()
              .filter((cell) => cell.column.id !== "select")
              .map((cell) => (
                <div key={cell.id} className="flex items-start justify-between gap-3 text-sm">
                  <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {labels?.[cell.column.id] ?? cell.column.columnDef.header?.toString() ?? cell.column.id}
                  </span>
                  <div className="min-w-0 text-right break-words">{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
