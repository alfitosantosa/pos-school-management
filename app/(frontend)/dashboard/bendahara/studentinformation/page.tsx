"use client";

import { useGetStudentByIdMajor } from "@/app/(hooks)/hooks/Users/useGetStudentById";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { StudentInfoProfile } from "@/app/(types)/types/student-information";
import Loading from "@/components/loading";
import StudentInformationView from "@/components/student-information/StudentInformationView";
import { useSession } from "@/lib/authClients";
import { isIncomeTreasurerRole, isSystemAdminRole } from "@/lib/roleAccess";
import { AlertCircle } from "lucide-react";
import { unauthorized } from "next/navigation";
import * as React from "react";

export default function StudentInformationPage() {
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;
  const { data: userData, isLoading: isLoadingUserData } =
    useGetUserByIdBetterAuth(userId as string);
  const userRole = userData?.role?.name;
  const userDataMajor = userData?.major;
  const { data: students = [], isLoading: isLoadingStudents } =
    useGetStudentByIdMajor(userDataMajor?.id ?? "");
  const list = React.useMemo(
    () =>
      Array.isArray(students)
        ? (students as unknown as StudentInfoProfile[])
        : [],
    [students],
  );

  if (isPending || isLoadingUserData) return <Loading />;

  if (!isSystemAdminRole(userRole) && !isIncomeTreasurerRole(userRole)) {
    unauthorized();
    return null;
  }

  if (!userDataMajor) {
    return (
      <div className="flex items-center justify-center space-y-6">
        <div className="space-y-2 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
          <p className="font-semibold">Branch belum dikonfigurasi</p>
          <p className="text-sm text-muted-foreground">
            Bendahara belum memiliki branch yang ditugaskan. Hubungi
            administrator.
          </p>
        </div>
      </div>
    );
  }

  return (
    <StudentInformationView
      students={list}
      isLoadingStudents={isLoadingStudents}
      branchLabel={userDataMajor.name}
    />
  );
}
