export type ID = string;

export interface Customer {
  id: ID;
  name: string;
  phone: string;
  phone2?: string;
  address?: string;
  district?: string;
  city?: string;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Part {
  id: ID;
  name: string;
  code?: string;
  category?: string;
  unit: string;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  createdAt: number;
  updatedAt: number;
}

export interface ServicePart {
  partId?: ID;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface ServiceRecord {
  id: ID;
  customerId: ID;
  title: string;
  device?: string;
  date: string; // YYYY-MM-DD
  laborCost: number;
  parts: ServicePart[];
  discount: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export type PaymentMethod = "nakit" | "kart" | "havale" | "diger";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "nakit", label: "Nakit" },
  { value: "kart", label: "Kredi / Banka Kartı" },
  { value: "havale", label: "Havale / EFT" },
  { value: "diger", label: "Diğer" },
];

export interface Payment {
  id: ID;
  customerId: ID;
  serviceId?: ID;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  note?: string;
  createdAt: number;
}

export interface Reminder {
  id: ID;
  customerId?: ID;
  title: string;
  dueDate: string; // YYYY-MM-DD
  note?: string;
  done: 0 | 1;
  createdAt: number;
}

export interface Setting {
  key: string;
  value: string;
}

export interface BackupData {
  app: "ustacep";
  version: 1;
  exportedAt: string;
  customers: Customer[];
  parts: Part[];
  services: ServiceRecord[];
  payments: Payment[];
  reminders: Reminder[];
  settings: Setting[];
}
