export type StudentInfoProfile = {
  id: string;
  name: string;
  email?: string | null;
  nisn?: string | null;
  nik?: string | null;
  gender?: string | null;
  birthPlace?: string | null;
  birthDate?: string | null;
  address?: string | null;
  parentPhone?: string | null;
  status?: string | null;
  enrollmentDate?: string | null;
  graduationDate?: string | null;
  academicYear?: { year?: string | null } | null;
  class?: { name?: string | null } | null;
  major?: { name?: string | null } | null;
  tahfidzGroup?: { name?: string | null } | null;
};

export type StudentInfoPaymentItem = {
  id: string;
  paymentId?: string | null;
  paymentTypeId: string;
  name: string;
  skuType: string;
  month: string;
  year: string;
  quantity: string;
  amount: string;
  subtotal: string;
  isPaid: boolean;
  createdAt: string;
  paymentType?: { name?: string | null; owner?: string | null } | null;
  PaymentType?: { name?: string | null; owner?: string | null } | null;
  payment?: {
    id?: string;
    receiptNumber?: string | null;
    paymentDate?: string | null;
    status?: string | null;
  } | null;
};

export type StudentInfoPayment = {
  id: string;
  receiptNumber: string;
  amount: string;
  status: string;
  month: string;
  paymentDate: string;
  transferDate?: string | null;
  dueDate?: string | null;
  createdAt: string;
  bankRef?: string | null;
  notes?: string | null;
  accountBank?: {
    accountBank?: string | null;
    accountName?: string | null;
    accountNumber?: string | null;
  } | null;
  createdBy?: { name?: string | null } | null;
  paymentTransaction?: {
    transactionId?: string | null;
    orderId?: string | null;
    transactionStatus?: string | null;
    paymentType?: string | null;
    transactionTime?: string | null;
  } | null;
};

export type StudentInfoExportData = {
  student: StudentInfoProfile;
  billingItems: StudentInfoPaymentItem[];
  payments: StudentInfoPayment[];
  generatedAt: string;
};
