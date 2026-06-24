import type { Config, Context } from "@netlify/functions";
import { getUser } from "@netlify/identity";
import { db } from "../../db/index.js";
import { followups } from "../../db/schema.js";
import { eq, and, desc } from "drizzle-orm";

export default async (req: Request, context: Context) => {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = context.params?.id ? parseInt(context.params.id, 10) : null;

  try {
    if (req.method === "GET") {
      const items = await db
        .select()
        .from(followups)
        .where(eq(followups.userId, user.id))
        .orderBy(desc(followups.createdAt));
      return Response.json(items);
    }

    if (req.method === "POST") {
      const body = await req.json();
      if (!body.contactName?.trim()) {
        return Response.json({ error: "Contact name is required" }, { status: 400 });
      }
      const [created] = await db
        .insert(followups)
        .values({
          userId: user.id,
          contactName: body.contactName.trim(),
          contactEmail: body.contactEmail?.trim() || null,
          contactPhone: body.contactPhone?.trim() || null,
          company: body.company?.trim() || null,
          notes: body.notes?.trim() || null,
          status: body.status || "new_lead",
          priority: body.priority || "medium",
          nextContactDate: body.nextContactDate || null,
        })
        .returning();
      return Response.json(created, { status: 201 });
    }

    if (req.method === "PUT" && id) {
      const body = await req.json();
      if (!body.contactName?.trim()) {
        return Response.json({ error: "Contact name is required" }, { status: 400 });
      }
      const [updated] = await db
        .update(followups)
        .set({
          contactName: body.contactName.trim(),
          contactEmail: body.contactEmail?.trim() || null,
          contactPhone: body.contactPhone?.trim() || null,
          company: body.company?.trim() || null,
          notes: body.notes?.trim() || null,
          status: body.status || "new_lead",
          priority: body.priority || "medium",
          nextContactDate: body.nextContactDate || null,
          updatedAt: new Date(),
        })
        .where(and(eq(followups.id, id), eq(followups.userId, user.id)))
        .returning();
      if (!updated) return Response.json({ error: "Not found" }, { status: 404 });
      return Response.json(updated);
    }

    if (req.method === "DELETE" && id) {
      const deleted = await db
        .delete(followups)
        .where(and(eq(followups.id, id), eq(followups.userId, user.id)))
        .returning();
      if (!deleted.length) return Response.json({ error: "Not found" }, { status: 404 });
      return new Response(null, { status: 204 });
    }

    return new Response("Method not allowed", { status: 405 });
  } catch (error) {
    console.error("API error:", error);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
};

export const config: Config = {
  path: ["/api/followups", "/api/followups/:id"],
};
