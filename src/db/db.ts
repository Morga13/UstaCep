import Dexie, { type Table } from "dexie";
import type {
  Customer,
  Part,
  Payment,
  Reminder,
  ServiceRecord,
  Setting,
} from "../types";

export class UstaCepDB extends Dexie {
  customers!: Table<Customer, string>;
  parts!: Table<Part, string>;
  services!: Table<ServiceRecord, string>;
  payments!: Table<Payment, string>;
  reminders!: Table<Reminder, string>;
  settings!: Table<Setting, string>;

  constructor(name = "ustacep") {
    super(name);
    this.version(1).stores({
      customers: "id, name, phone, createdAt",
      parts: "id, name, code, category, stock, updatedAt",
      services: "id, customerId, date, createdAt",
      payments: "id, customerId, serviceId, date, createdAt",
      reminders: "id, customerId, dueDate, done",
      settings: "key",
    });
  }
}

export const db = new UstaCepDB();

/** Testlerde temiz veritabani olusturmak icin. */
export function createDB(name: string): UstaCepDB {
  return new UstaCepDB(name);
}
