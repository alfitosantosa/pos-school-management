"use client";

import {
  useCreateParentAccount,
  useGetParentAccounts,
  useResetParentAccountPassword,
  useUpdateParentAccount,
  type ParentAccount,
} from "@/hooks/Parent/useParentPayment";
import { useGetUserByIdBetterAuth } from "@/hooks/Users/useUsersByIdBetterAuth";
import Loading from "@/components/common/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSession } from "@/lib/auth/authClients";
import {
  canAccessIncomePage,
  isIncomeTreasurerRole,
} from "@/lib/auth/roleAccess";
import { Search } from "lucide-react";
import { unauthorized } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

function ParentAccountsContent({ canManage }: { canManage: boolean }) {
  const { data, isLoading } = useGetParentAccounts();
  const accounts = React.useMemo(() => data?.accounts ?? [], [data]);
  const students = React.useMemo(() => data?.students ?? [], [data]);
  const createAccount = useCreateParentAccount();
  const updateAccount = useUpdateParentAccount();
  const resetPassword = useResetParentAccountPassword();

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editAccount, setEditAccount] = React.useState<ParentAccount | null>(
    null,
  );
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [relation, setRelation] = React.useState("Ayah");
  const [studentIds, setStudentIds] = React.useState<string[]>([]);
  const [studentSearch, setStudentSearch] = React.useState("");
  const [accountSearch, setAccountSearch] = React.useState("");
  const [resetTarget, setResetTarget] = React.useState<ParentAccount | null>(
    null,
  );
  const [newPassword, setNewPassword] = React.useState("");

  const filteredStudents = React.useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    if (!query) return students;
    return students.filter(
      (student) =>
        student.name.toLowerCase().includes(query) ||
        (student.nisn ?? "").toLowerCase().includes(query) ||
        (student.class?.name ?? "").toLowerCase().includes(query) ||
        (student.major?.name ?? "").toLowerCase().includes(query),
    );
  }, [students, studentSearch]);

  const filteredAccounts = React.useMemo(() => {
    const query = accountSearch.trim().toLowerCase();
    if (!query) return accounts;
    return accounts.filter((account) => {
      const haystack = [
        account.name,
        account.email,
        account.parentPhone,
        account.relation,
        ...(account.children ?? []).map((child) => child.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [accounts, accountSearch]);

  const openCreate = () => {
    setEditAccount(null);
    setName("");
    setEmail("");
    setPassword("");
    setPhone("");
    setRelation("Ayah");
    setStudentIds([]);
    setStudentSearch("");
    setDialogOpen(true);
  };

  const openEdit = (account: ParentAccount) => {
    setEditAccount(account);
    setName(account.name);
    setEmail(account.email ?? "");
    setPassword("");
    setPhone(account.parentPhone ?? "");
    setRelation(account.relation ?? "Ayah");
    setStudentIds(account.studentIds ?? []);
    setStudentSearch("");
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!name.trim()) return toast.error("Nama wajib diisi");
    if (!email.trim()) return toast.error("Email wajib diisi");
    if (studentIds.length === 0) return toast.error("Pilih minimal satu anak");
    try {
      if (editAccount) {
        await updateAccount.mutateAsync({
          id: editAccount.id,
          name: name.trim(),
          email: email.trim(),
          parentPhone: phone.trim(),
          relation,
          studentIds,
        });
        toast.success("Akun orang tua diperbarui");
      } else {
        if (password.trim().length < 8)
          return toast.error("Password minimal 8 karakter");
        await createAccount.mutateAsync({
          name: name.trim(),
          email: email.trim(),
          password: password.trim(),
          parentPhone: phone.trim(),
          relation,
          studentIds,
        });
        toast.success("Akun orang tua dibuat");
      }
      setDialogOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menyimpan akun",
      );
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    if (newPassword.trim().length < 8)
      return toast.error("Password minimal 8 karakter");
    try {
      await resetPassword.mutateAsync({
        id: resetTarget.id,
        password: newPassword.trim(),
      });
      toast.success("Password berhasil direset");
      setResetTarget(null);
      setNewPassword("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal reset password");
    }
  };

  const toggleActive = async (account: ParentAccount) => {
    try {
      await updateAccount.mutateAsync({
        id: account.id,
        name: account.name,
        email: account.email ?? undefined,
        parentPhone: account.parentPhone ?? undefined,
        relation: account.relation ?? undefined,
        isActive: !account.isActive,
      });
      toast.success(
        account.isActive ? "Akun dinonaktifkan" : "Akun diaktifkan",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengubah status");
    }
  };

  if (isLoading) return <Loading />;

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-10 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Akun Orang Tua</h1>
          <p className="text-sm text-muted-foreground">
            Kelola akun orang tua, password, dan anak yang tertaut.
          </p>
        </div>
        {canManage && (
          <Button className="min-h-10 w-full sm:w-auto" onClick={openCreate}>
            Tambah Akun Orang Tua
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Daftar Akun ({filteredAccounts.length})</CardTitle>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={accountSearch}
              onChange={(e) => setAccountSearch(e.target.value)}
              placeholder="Cari nama / email / anak"
              className="pl-8"
              aria-label="Cari akun orang tua"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {filteredAccounts.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center">
              <p className="text-sm font-medium">
                {accountSearch.trim()
                  ? "Akun tidak ditemukan"
                  : "Belum ada akun orang tua"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {accountSearch.trim()
                  ? "Coba kata kunci lain."
                  : "Buat akun agar orang tua bisa memantau dan membayar tagihan anak."}
              </p>
            </div>
          ) : (
            filteredAccounts.map((account) => (
              <div
                key={account.id}
                className="rounded-lg border p-3 md:flex md:items-start md:justify-between md:gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{account.name}</p>
                    <Badge variant={account.isActive ? "default" : "secondary"}>
                      {account.isActive ? "Aktif" : "Nonaktif"}
                    </Badge>
                    {account.relation && (
                      <Badge variant="outline">{account.relation}</Badge>
                    )}
                  </div>
                  <p className="break-words text-xs text-muted-foreground">
                    {account.email ?? "-"} · {account.parentPhone ?? "-"}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(account.children ?? []).length === 0 ? (
                      <span className="text-xs text-muted-foreground">
                        Belum ada anak tertaut.
                      </span>
                    ) : (
                      account.children?.map((child) => (
                        <Badge
                          key={child.id}
                          variant="outline"
                          className="h-auto max-w-full text-left whitespace-normal break-words"
                        >
                          {child.name}
                          {child.class?.name ? ` · ${child.class.name}` : ""}
                          {child.major?.name ? ` · ${child.major.name}` : ""}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>
                {canManage && (
                  <div className="mt-3 flex flex-wrap gap-2 md:mt-0 md:justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-10 flex-1 sm:flex-none md:min-h-8"
                      onClick={() => openEdit(account)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-10 flex-1 sm:flex-none md:min-h-8"
                      onClick={() => {
                        setResetTarget(account);
                        setNewPassword("");
                      }}
                    >
                      Reset Password
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-10 flex-1 sm:flex-none md:min-h-8"
                      disabled={updateAccount.isPending}
                      onClick={() => void toggleActive(account)}
                    >
                      {account.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editAccount ? "Edit Akun Orang Tua" : "Tambah Akun Orang Tua"}
            </DialogTitle>
            <DialogDescription>
              Akun memakai login email dan password. Tautkan anak yang berada di
              unit Anda.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-5 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="parent-name">Nama</Label>
                <Input
                  id="parent-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama orang tua / wali"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="parent-email">Email</Label>
                <Input
                  id="parent-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                />
              </div>
              {!editAccount && (
                <div className="space-y-1">
                  <Label htmlFor="parent-password">
                    Password (min 8 karakter)
                  </Label>
                  <Input
                    id="parent-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="parent-phone">No. HP</Label>
                  <Input
                    id="parent-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Relasi</Label>
                  <Select value={relation} onValueChange={setRelation}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Ayah", "Ibu", "Wali", "Lainnya"].map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="student-search">
                  Anak Tertaut ({studentIds.length})
                </Label>
                {studentIds.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => setStudentIds([])}
                  >
                    Kosongkan
                  </Button>
                )}
              </div>
              <Input
                id="student-search"
                placeholder="Cari nama / NISN / kelas / unit"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
              <div className="max-h-72 space-y-1 overflow-y-auto rounded-md border p-1.5">
                {filteredStudents.map((student) => {
                  const checkboxId = `account-student-${student.id}`;
                  const checked = studentIds.includes(student.id);
                  return (
                    <label
                      key={student.id}
                      htmlFor={checkboxId}
                      className={`flex cursor-pointer items-start gap-2 rounded p-2 text-sm transition ${
                        checked ? "bg-primary/5" : "hover:bg-muted"
                      }`}
                    >
                      <Checkbox
                        id={checkboxId}
                        checked={checked}
                        className="mt-0.5"
                        onCheckedChange={(value) =>
                          setStudentIds((prev) =>
                            value
                              ? [...new Set([...prev, student.id])]
                              : prev.filter((id) => id !== student.id),
                          )
                        }
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {student.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {student.class?.name ?? "-"} ·{" "}
                          {student.major?.name ?? "-"}
                          {student.nisn ? ` · ${student.nisn}` : ""}
                        </span>
                      </span>
                    </label>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <p className="p-4 text-center text-xs text-muted-foreground">
                    Siswa tidak ditemukan.
                  </p>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Centang satu atau lebih anak yang terhubung dengan akun ini.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createAccount.isPending || updateAccount.isPending}
            >
              {createAccount.isPending || updateAccount.isPending
                ? "Menyimpan..."
                : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!resetTarget}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Atur password baru untuk {resetTarget?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="new-password">Password Baru</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
            <p className="text-xs text-muted-foreground">
              Minimal 8 karakter. Sampaikan password baru ke orang tua secara
              aman.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Batal
            </Button>
            <Button
              onClick={handleResetPassword}
              disabled={resetPassword.isPending}
            >
              {resetPassword.isPending ? "Menyimpan..." : "Simpan Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ParentAccountsPage() {
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  if (isPending || isLoading) return <Loading />;
  const roleName = userData?.role?.name;
  if (!canAccessIncomePage(roleName)) {
    unauthorized();
    return null;
  }
  return <ParentAccountsContent canManage={isIncomeTreasurerRole(roleName)} />;
}
