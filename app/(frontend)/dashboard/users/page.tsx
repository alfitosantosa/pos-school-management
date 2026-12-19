"use client";

import { useGetClasses } from "@/app/(hooks)/hooks/Classes/useClass";
import { useGetMajors } from "@/app/(hooks)/hooks/Majors/useMajors";
import { useGetRoles } from "@/app/(hooks)/hooks/Roles/useRoles";
import { useGetTahfidzGroup } from "@/app/(hooks)/hooks/TahfidzGroup/useTahfidzGroup";
import {
  useGetUsers,
  useGetUsersPaginated,
} from "@/app/(hooks)/hooks/Users/useUsers";
import { exportUsersToExcel } from "@/app/(action)/createExcel/users/exportUsers";
import { isIncomeTreasurerRole, isSystemAdminRole } from "@/lib/roleAccess";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import unauthorized from "@/app/unauthorized";
import {
  DeleteUserBulkDialog,
  DeleteUserDialog,
  UserData,
  UserFormDialog,
} from "@/components/dialog/DialogUser";
import Loading from "@/components/loading";
import { DataTablePageSize } from "@/components/ui/data-table-page-size";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSession } from "@/lib/authClients";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  PaginationState,
  SortingState,
  useReactTable,
  VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  Download,
  GraduationCap,
  Image as ImageIcon,
  Mail,
  MoreHorizontal,
  Pencil,
  Plus,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import Image from "next/image";
import * as React from "react";

// Import hooks
// Import dialog components
// Dashboard Component - Only rendered after role verification
function UserDashboard({ canManage }: { canManage: boolean }) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});

  // Filter selections
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [roleSelection, setRoleSelection] = React.useState<string | null>(null);
  const [classSelection, setClassSelection] = React.useState<string | null>(
    null,
  );
  const [tahfidzGroupSelection, setTahfidzGroupSelection] = React.useState<
    string | null
  >(null);
  const [majorSelection, setMajorSelection] = React.useState<string | null>(
    null,
  );

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = React.useState(false);
  const [editDialogOpen, setEditDialogOpen] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteBulkDialogOpen, setDeleteBulkDialogOpen] = React.useState(false);
  const [selectedUser, setSelectedUser] = React.useState<UserData | null>(null);

  // Debounce search so each keystroke does not hit the API.
  React.useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  // Any filter/sort change invalidates the current page index.
  React.useEffect(() => {
    setPagination((prev) =>
      prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 },
    );
  }, [
    search,
    roleSelection,
    classSelection,
    tahfidzGroupSelection,
    majorSelection,
    sorting,
  ]);

  // Fetch only the current page from the API.
  const {
    data: usersPage,
    isLoading,
    isFetching,
    refetch,
    error,
  } = useGetUsersPaginated({
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
    search: search || undefined,
    role: roleSelection || undefined,
    className: classSelection || undefined,
    major: majorSelection || undefined,
    tahfidzGroup: tahfidzGroupSelection || undefined,
    sortBy: sorting[0]?.id,
    sortDir: sorting[0]?.desc ? "desc" : "asc",
  });

  const usersData = usersPage?.data ?? [];
  const totalUsers = usersPage?.pagination.total ?? 0;
  const pageCount = usersPage?.pagination.pages ?? 0;

  // Deleting the last row of the last page can leave the index out of range.
  React.useEffect(() => {
    if (pageCount > 0 && pagination.pageIndex >= pageCount) {
      setPagination((prev) => ({ ...prev, pageIndex: pageCount - 1 }));
    }
  }, [pageCount, pagination.pageIndex]);

  const { data: classesData, isLoading: isLoadingClasses } = useGetClasses();
  const { data: tahfidzGroupsData, isLoading: isLoadingTahfidzGroups } =
    useGetTahfidzGroup();
  const { data: rolesData, isLoading: isLoadingRoles } = useGetRoles();
  const { data: majorsData, isLoading: isLoadingMajors } = useGetMajors();

  // Define columns with useMemo to prevent recreation
  const baseColumns: ColumnDef<UserData>[] = React.useMemo(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && "indeterminate")
            }
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(!!value)
            }
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label="Select row"
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        accessorKey: "avatarUrl",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              <ImageIcon className="mr-2 h-4 w-4" />
              Avatar
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => {
          const avatarUrl =
            row.original.avatarUrl ||
            "https://icons.veryicon.com/png/o/miscellaneous/rookie-official-icon-gallery/225-default-avatar.png";
          return (
            <Image
              src={avatarUrl}
              alt="Avatar"
              className="w-10 h-10 rounded-full object-cover"
              width={40}
              height={40}
            />
          );
        },
      },
      {
        accessorKey: "name",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              <User className="mr-2 h-4 w-4" />
              Name
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => <div>{row.original.name ?? "-"}</div>,
      },
      {
        accessorKey: "role",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              <Shield className="mr-2 h-4 w-4" />
              Role
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => {
          const role = row.original.role;
          if (!role) {
            return <Badge variant="secondary">-</Badge>;
          }
          return <Badge variant="secondary">{role.name}</Badge>;
        },
      },
      {
        accessorKey: "email",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              <Mail className="mr-2 h-4 w-4" />
              Email
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => {
          const email = row.getValue("email") as string;
          return <div className="lowercase">{email || "-"}</div>;
        },
      },
      {
        accessorKey: "class",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              <BookOpen className="mr-2 h-4 w-4" />
              Kelas
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => {
          const classData = row.original.class;
          return <div>{classData?.name || "-"}</div>;
        },
      },
      {
        accessorKey: "tahfidzGroup",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              <BookOpen className="mr-2 h-4 w-4" />
              Tahfidz Group
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => {
          const tahfidzGroupData = row.original.tahfidzGroup;
          return <div>{tahfidzGroupData?.name || "-"}</div>;
        },
      },
      {
        accessorKey: "major",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              <GraduationCap className="mr-2 h-4 w-4" />
              Branch
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => {
          const major = row.original.major;
          return <div>{major?.name || "-"}</div>;
        },
      },
      {
        accessorKey: "status",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              Status
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => {
          const status = row.original.status as string;
          const getStatusVariant = (status: string) => {
            switch (status?.toLowerCase()) {
              case "active":
                return "default";
              case "inactive":
                return "secondary";
              case "graduated":
                return "outline";
              default:
                return "secondary";
            }
          };

          const getStatusLabel = (status: string) => {
            switch (status?.toLowerCase()) {
              case "active":
                return "Aktif";
              case "inactive":
                return "Tidak Aktif";
              case "graduated":
                return "Lulus";
              default:
                return status || "-";
            }
          };

          return (
            <Badge variant={getStatusVariant(status)}>
              {getStatusLabel(status)}
            </Badge>
          );
        },
      },
      {
        accessorKey: "userId",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
            >
              BetterAuth
              <ArrowUpDown className="ml-2 h-4 w-4" />
            </Button>
          );
        },
        cell: ({ row }) => {
          const userId = row.getValue("userId") as string;

          if (!userId) {
            return <Badge variant="outline">No BetterAuth</Badge>;
          }

          return (
            <div className="flex items-center space-x-2">
              <Badge variant="default">Linked</Badge>
            </div>
          );
        },
      },
      {
        id: "actions",
        enableHiding: false,
        cell: ({ row }) => {
          const userData = row.original;

          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => navigator.clipboard.writeText(userData.id)}
                >
                  Copy ID User
                </DropdownMenuItem>
                {userData.id && (
                  <DropdownMenuItem
                    onClick={() => navigator.clipboard.writeText(userData.id!)}
                  >
                    Copy User ID
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    setSelectedUser(userData);
                    setEditDialogOpen(true);
                  }}
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setSelectedUser(userData);
                    setDeleteDialogOpen(true);
                  }}
                  className="text-red-600"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Hapus
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [setSelectedUser, setEditDialogOpen, setDeleteDialogOpen],
  );

  // Server-side pagination: the table only holds the current page.
  const columns = React.useMemo(
    () =>
      baseColumns.filter(
        (column) =>
          canManage || (column.id !== "select" && column.id !== "actions"),
      ),
    [baseColumns, canManage],
  );

  const { data: allUsers, isFetching: isFetchingAllUsers } = useGetUsers();
  const handleExport = () => {
    void exportUsersToExcel(allUsers ?? []);
  };

  const table = useReactTable({
    data: usersData,
    columns: columns as unknown as ColumnDef<(typeof usersData)[number]>[],
    manualPagination: true,
    manualSorting: true,
    pageCount,
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    state: {
      pagination,
      sorting,
      columnVisibility,
      rowSelection,
    },
  });

  const handleSuccess = React.useCallback(async () => {
    try {
      setRowSelection({});
      setSelectedUser(null);
      await refetch();
    } catch (error) {
      console.error("Error refetching data:", error);
    }
  }, [refetch]);

  // Close dialog handlers
  const handleCloseCreateDialog = React.useCallback(() => {
    setCreateDialogOpen(false);
    setSelectedUser(null);
  }, []);

  const handleCloseEditDialog = React.useCallback(() => {
    setEditDialogOpen(false);
    setSelectedUser(null);
  }, []);

  const handleCloseDeleteDialog = React.useCallback(() => {
    setDeleteDialogOpen(false);
    setSelectedUser(null);
  }, []);

  const handleCloseBulkDeleteDialog = React.useCallback(() => {
    setDeleteBulkDialogOpen(false);
    setRowSelection({});
  }, []);

  const handleBulkDeleteClick = React.useCallback(() => {
    if (table.getSelectedRowModel().rows.length > 0) {
      setDeleteBulkDialogOpen(true);
    }
  }, [table]);

  // Loading state
  if (
    isLoading ||
    isLoadingClasses ||
    isLoadingTahfidzGroups ||
    isLoadingRoles ||
    isLoadingMajors
  ) {
    return <Loading />;
  }

  // Error state
  if (error) {
    return (
      <div className="w-full min-h-screen items-center justify-center h-32">
        <div className="text-center text-red-600">
          <p>Error loading users: {error.message}</p>
          <Button onClick={() => refetch()} className="mt-2">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="">
      <div className="font-bold text-3xl ">Users Menu</div>

      <div className="flex items-start justify-between py-4 gap-4 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Input
            placeholder="Cari nama user..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="max-w-sm"
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                {roleSelection || "Filter Role"}
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setRoleSelection(null)}>
                Semua Role
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {rolesData?.map((role) => (
                <DropdownMenuItem
                  key={role.id}
                  onClick={() => setRoleSelection(role.name)}
                >
                  {role.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                {classSelection || "Filter Kelas"}
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setClassSelection(null)}>
                Semua Kelas
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {classesData?.map((classData) => (
                <DropdownMenuItem
                  key={classData.id}
                  onClick={() => setClassSelection(classData.name)}
                >
                  {classData.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                {tahfidzGroupSelection || "Filter Tahfidz Group"}
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setTahfidzGroupSelection(null)}>
                Semua Tahfidz Group
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {tahfidzGroupsData?.map((tahfidzGroup) => (
                <DropdownMenuItem
                  key={tahfidzGroup.id}
                  onClick={() => setTahfidzGroupSelection(tahfidzGroup.name)}
                >
                  {tahfidzGroup.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                {majorSelection || "Filter Branch"}
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setMajorSelection(null)}>
                Semua Branch
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {majorsData?.map((major) => (
                <DropdownMenuItem
                  key={major.id}
                  onClick={() => setMajorSelection(major.name)}
                >
                  {major.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                Kolom <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => {
                  const getColumnLabel = (columnId: string) => {
                    const labels: Record<string, string> = {
                      avatarUrl: "Avatar",
                      BetterAuthId: "BetterAuth Status",
                      name: "Nama",
                      email: "Email",
                      role: "Role",
                      class: "Kelas",
                      tahfidzGroup: "Tahfidz Group",
                      major: "Branch",
                      status: "Status",
                      user: "BetterAuth",
                    };
                    return labels[columnId] || columnId;
                  };

                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      className="capitalize"
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) =>
                        column.toggleVisibility(!!value)
                      }
                    >
                      {getColumnLabel(column.id)}
                    </DropdownMenuCheckboxItem>
                  );
                })}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="outline"
            onClick={handleExport}
            disabled={isFetchingAllUsers || !allUsers?.length}
          >
            <Download className="mr-2 h-4 w-4" />
            Export Excel
          </Button>

          {canManage && table.getSelectedRowModel().rows.length > 0 && (
            <Button
              variant="destructive"
              onClick={handleBulkDeleteClick}
              className="flex items-center gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Hapus {table.getSelectedRowModel().rows.length} User
            </Button>
          )}

          {canManage ? (
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Tambah User
            </Button>
          ) : null}
        </div>
      </div>

      <div
        className={`rounded-md border transition-opacity ${isFetching ? "opacity-60" : ""}`}
      >
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  Tidak ada data user.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-end space-x-2 py-4">
        <div className="flex flex-1 items-center gap-3 text-sm text-muted-foreground">
          <span>
            {table.getSelectedRowModel().rows.length} dari {totalUsers} baris
            dipilih.
          </span>
          <DataTablePageSize table={table} />
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-sm text-muted-foreground">
            Halaman {pagination.pageIndex + 1} dari {Math.max(pageCount, 1)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Sebelumnya
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Selanjutnya
          </Button>
        </div>
      </div>

      <UserFormDialog
        open={createDialogOpen}
        onOpenChange={handleCloseCreateDialog}
        onSuccess={handleSuccess}
      />
      <UserFormDialog
        open={editDialogOpen}
        onOpenChange={handleCloseEditDialog}
        editData={selectedUser}
        onSuccess={handleSuccess}
      />
      <DeleteUserDialog
        open={deleteDialogOpen}
        onOpenChange={handleCloseDeleteDialog}
        userData={selectedUser}
        onSuccess={handleSuccess}
      />
      <DeleteUserBulkDialog
        open={deleteBulkDialogOpen}
        onOpenChange={handleCloseBulkDeleteDialog}
        userDatas={
          table
            .getSelectedRowModel()
            .rows.map((row) => row.original) as UserData[]
        }
        onSuccess={handleSuccess}
      />
    </div>
  );
}

// Main Component - Handles Authorization
export default function UserDataTable() {
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const { data: userData, isLoading: isLoadingUserData } =
    useGetUserByIdBetterAuth(userId as string);
  const userRole = userData?.role?.name;

  // Show loading while checking authorization
  if (isPending || isLoadingUserData) {
    return <Loading />;
  }

  // Admin: kelola penuh. Bendahara Pemasukan: baca + ekspor data users.
  const isAdmin = isSystemAdminRole(userRole) || userRole === "Admin";
  const canView = isAdmin || isIncomeTreasurerRole(userRole);
  if (!canView) {
    unauthorized();
    return null;
  }

  // Render dashboard only after authorization is confirmed
  return <UserDashboard canManage={isAdmin} />;
}
