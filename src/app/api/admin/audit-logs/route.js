import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const exportMode = searchParams.get("export") === "1";
    const actionFilter = String(searchParams.get("actionType") || "ALL").trim().toUpperCase();
    const search = String(searchParams.get("search") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
    const limit = exportMode
      ? 5000
      : Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20) || 20));
    const offset = exportMode ? 0 : (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (actionFilter && actionFilter !== "ALL") {
      if (actionFilter === "OTHER") {
        conditions.push(`action_type NOT IN ('INSERT', 'UPDATE', 'DELETE')`);
      } else {
        params.push(actionFilter);
        conditions.push(`UPPER(action_type) = $${params.length}`);
      }
    }

    if (search) {
      params.push(`%${search.toLowerCase()}%`);
      const pIdx = params.length;
      conditions.push(`(LOWER(table_name) LIKE $${pIdx} OR LOWER(changed_by) LIKE $${pIdx} OR LOWER(action_type) LIKE $${pIdx})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const [countRes, logsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM audit_logs ${whereClause}`, params),
      query(
        `SELECT id, table_name, record_id, action_type, changed_by, created_at
         FROM audit_logs
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
        [...params, limit, offset]
      ),
    ]);

    const totalCount = Number(countRes.rows[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(totalCount / limit));

    return NextResponse.json({
      success: true,
      auditLogs: logsRes.rows,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/audit-logs error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat audit log: " + error.message },
      { status: 500 }
    );
  }
}
