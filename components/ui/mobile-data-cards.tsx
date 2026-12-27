"use client";

import {
  flexRender,
  type Row,
  type Table as TanStackTable,
} from "@tanstack/react-table";
import { ChevronDown } from "lucide-react";
import * as React from "react";

const FALLBACK_LABELS: Record<string, string> = {
  expand: "Item",
  actions: "Aksi",
};

const HIDDEN_IN_SUMMARY = new Set(["select", "expand", "actions"]);

/** Mobile card list for a TanStack table. Collapsed by default; tap a row to expand. */
export function MobileDataCards<TData>({
  table,
  labels,
  className,
  summaryColumns,
  renderExpandedRow,
}: {
  table: TanStackTable<TData>;
  labels?: Record<string, string>;
  className?: string;
  summaryColumns?: string[];
  renderExpandedRow?: (row: Row<TData>) => React.ReactNode;
}) {
  const [expandedRows, setExpandedRows] = React.useState<Set<string>>(
    () => new Set(),
  );
  const rows = table.getRowModel().rows;
  if (!rows.length) return null;

  const toggle = (rowId: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  };

  return (
    <div className={className}>
      <div className="divide-y">
        {rows.map((row) => {
          const isExpanded = expandedRows.has(row.id);
          const visibleCells = row
            .getVisibleCells()
            .filter((cell) => cell.column.id !== "select");
          const summaryCells = summaryColumns
            ? visibleCells.filter((cell) =>
                summaryColumns.includes(cell.column.id),
              )
            : visibleCells
                .filter((cell) => !HIDDEN_IN_SUMMARY.has(cell.column.id))
                .slice(0, 2);

          return (
            <div key={row.id}>
              <button
                type="button"
                onClick={() => toggle(row.id)}
                aria-expanded={isExpanded}
                aria-label={isExpanded ? "Tutup detail" : "Buka detail"}
                className="flex w-full items-center gap-3 px-3 py-3 text-left"
              >
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
                />
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                  {summaryCells.length ? (
                    summaryCells.map((cell) => (
                      <div
                        key={cell.id}
                        className="min-w-0 max-w-full truncate text-sm font-medium"
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </div>
                    ))
                  ) : (
                    <span className="truncate text-sm text-muted-foreground">
                      Detail
                    </span>
                  )}
                </div>
              </button>

              {isExpanded ? (
                <div className="space-y-2.5 border-t px-3 py-3">
                  {visibleCells
                    .filter(
                      (cell) =>
                        !(renderExpandedRow && cell.column.id === "expand"),
                    )
                    .map((cell) => (
                      <div
                        key={cell.id}
                        className="flex items-start justify-between gap-3 text-sm"
                      >
                        <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {labels?.[cell.column.id] ??
                            FALLBACK_LABELS[cell.column.id] ??
                            (typeof cell.column.columnDef.header === "string"
                              ? cell.column.columnDef.header
                              : cell.column.id)}
                        </span>
                        <div className="min-w-0 text-right break-words">
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </div>
                      </div>
                    ))}
                  {renderExpandedRow ? (
                    <div className="-mx-3 border-t">
                      {renderExpandedRow(row)}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
