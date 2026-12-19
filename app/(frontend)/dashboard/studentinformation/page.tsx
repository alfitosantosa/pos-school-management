"use client";

import { useGetStudents } from "@/app/(hooks)/hooks/Users/useStudents";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { StudentInfoProfile } from "@/app/(types)/types/student-information";
import Loading from "@/components/loading";
import StudentInformationView from "@/components/student-information/StudentInformationView";
import { useSession } from "@/lib/authClients";
import { isIncomeTreasurerRole, isSystemAdminRole } from "@/lib/roleAccess";
import { unauthorized } from "next/navigation";
import * as React from "react";

export default function StudentInformationPage() {
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;
  const { data: userData, isLoading: isLoadingUserData } =
    useGetUserByIdBetterAuth(userId as string);
  const userRole = userData?.role?.name;
  const { data: students = [], isLoading: isLoadingStudents } =
    useGetStudents();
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

  return (
    <StudentInformationView
      students={list}
      isLoadingStudents={isLoadingStudents}
      branchLabel="Seluruh Branch"
    />
  );
}
