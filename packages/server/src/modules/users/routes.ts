import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppDatabase } from "../../db/connection.js";
import { getSessionUser, hashPassword, normalizeUsername } from "../auth/auth.js";
import { writeAudit } from "../../utils/audit.js";

const createUserSchema = z.object({
  username: z.string().trim().min(3).max(100),
  displayName: z.string().trim().min(1).max(100),
  password: z.string().min(12).max(256),
  role: z.enum(["admin", "member"]),
});

const assignmentsSchema = z.object({
  studentIds: z.array(z.number().int().positive()).max(5000),
}).refine(({ studentIds }) => new Set(studentIds).size === studentIds.length);

export function registerUserRoutes(app: FastifyInstance, db: AppDatabase): void {
  app.addHook("onRequest", async (request, reply) => {
    if (!request.url.startsWith("/api/users")) {
      return;
    }
    const sessionId = request.cookies.nhec_session;
    const user = sessionId ? getSessionUser(db, sessionId) : null;
    if (!user) {
      return reply.code(401).send({ error: "Authentication required" });
    }
    if (user.role !== "admin") {
      return reply.code(403).send({ error: "Administrator role required" });
    }
  });

  app.get("/api/users", async () => {
    const rows = db.prepare(`
      SELECT id, username, display_name AS displayName, role, active, created_at AS createdAt
      FROM users
      ORDER BY username
    `).all();
    return { users: rows };
  });

  app.post("/api/users", async (request, reply) => {
    const parsed = createUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid user details" });
    }
    const username = normalizeUsername(parsed.data.username);
    if (db.prepare("SELECT id FROM users WHERE username = ?").get(username)) {
      return reply.code(409).send({ error: "Username already exists" });
    }
    const passwordHash = await hashPassword(parsed.data.password);
    const result = db.prepare(`
      INSERT INTO users (username, display_name, password_hash, role, active)
      VALUES (?, ?, ?, ?, 1)
    `).run(username, parsed.data.displayName, passwordHash, parsed.data.role);
    const userId = Number(result.lastInsertRowid);
    const sessionId = request.cookies.nhec_session;
    const actor = sessionId ? getSessionUser(db, sessionId) : null;
    writeAudit(db, {
      userId: actor?.id,
      action: "create",
      entityType: "user",
      entityId: String(userId),
      newValue: { username, displayName: parsed.data.displayName, role: parsed.data.role, active: true },
      ipAddress: request.ip,
    });
    return reply.code(201).send({
      user: { id: userId, username, displayName: parsed.data.displayName, role: parsed.data.role, active: true },
    });
  });

  app.put("/api/users/:id/assignments", async (request, reply) => {
    const params = z.object({ id: z.coerce.number().int().positive() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "Invalid user id" });
    }
    const body = assignmentsSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "Invalid student assignments" });
    }

    const studentIds = body.data.studentIds;
    const operation = db.transaction(() => {
      const target = db.prepare("SELECT role, active FROM users WHERE id = ?")
        .get(params.data.id) as { role: string; active: number } | undefined;
      if (!target) {
        return { status: 404 as const, error: "User not found" };
      }
      if (target.role !== "member" || target.active !== 1) {
        return { status: 409 as const, error: "Assignments require an active member account" };
      }

      const validStudents = studentIds.length === 0
        ? []
        : db.prepare(`
            SELECT id FROM students
            WHERE deleted_at IS NULL AND id IN (${studentIds.map(() => "?").join(",")})
          `).all(...studentIds) as Array<{ id: number }>;
      if (validStudents.length !== studentIds.length) {
        return { status: 400 as const, error: "One or more students were not found" };
      }

      const currentAssignments = db.prepare(`
        SELECT id FROM students
        WHERE assigned_member = ? AND deleted_at IS NULL
        ORDER BY id
      `).all(params.data.id) as Array<{ id: number }>;
      const previousStudentIds = currentAssignments.map((row) => row.id);
      const selectedIds = new Set(studentIds);

      const unassign = db.prepare(`
        UPDATE students
        SET assigned_member = NULL, version = version + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND assigned_member = ?
      `);
      for (const studentId of previousStudentIds) {
        if (!selectedIds.has(studentId)) {
          unassign.run(studentId, params.data.id);
        }
      }

      const assign = db.prepare(`
        UPDATE students
        SET assigned_member = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND deleted_at IS NULL
          AND (assigned_member IS NULL OR assigned_member != ?)
      `);
      for (const studentId of studentIds) {
        assign.run(params.data.id, studentId, params.data.id);
      }
      return { status: 200 as const, previousStudentIds };
    })();

    if (operation.status !== 200) {
      return reply.code(operation.status).send({ error: operation.error });
    }

    const sessionId = request.cookies.nhec_session;
    const actor = sessionId ? getSessionUser(db, sessionId) : null;
    writeAudit(db, {
      userId: actor?.id,
      action: "update",
      entityType: "student_assignment",
      entityId: String(params.data.id),
      oldValue: { studentIds: operation.previousStudentIds },
      newValue: { studentIds },
      ipAddress: request.ip,
    });

    return reply.send({ ok: true, assignedStudentIds: studentIds });
  });

  app.patch("/api/users/:id", async (request, reply) => {
    const params = z.object({ id: z.coerce.number().int().positive() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "Invalid user id" });
    }
    const body = z.object({
      displayName: z.string().trim().min(1).max(100).optional(),
      role: z.enum(["admin", "member"]).optional(),
      active: z.boolean().optional(),
    }).safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "Invalid user details" });
    }
    const oldRow = db.prepare(`
      SELECT id, username, display_name AS displayName, role, active
      FROM users WHERE id = ?
    `).get(params.data.id);
    if (!oldRow) {
      return reply.code(404).send({ error: "User not found" });
    }
    db.prepare(`
      UPDATE users
      SET display_name = COALESCE(?, display_name),
          role = COALESCE(?, role),
          active = COALESCE(?, active),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      body.data.displayName ?? null,
      body.data.role ?? null,
      body.data.active === undefined ? null : body.data.active ? 1 : 0,
      params.data.id,
    );
    const sessionId = request.cookies.nhec_session;
    const actor = sessionId ? getSessionUser(db, sessionId) : null;
    writeAudit(db, {
      userId: actor?.id,
      action: "update",
      entityType: "user",
      entityId: String(params.data.id),
      oldValue: oldRow,
      newValue: body.data,
      ipAddress: request.ip,
    });
    return reply.send({ ok: true });
  });
}
