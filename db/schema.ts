import { pgTable, serial, text, timestamp, date } from "drizzle-orm/pg-core";

export const followups = pgTable("followups", {
  id: serial().primaryKey(),
  userId: text("user_id").notNull(),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  company: text("company"),
  notes: text("notes"),
  status: text("status").notNull().default("new_lead"),
  priority: text("priority").notNull().default("medium"),
  nextContactDate: date("next_contact_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
