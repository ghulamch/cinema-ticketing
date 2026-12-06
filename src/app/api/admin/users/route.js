import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashSecret } from "@/lib/password";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  try {
    const { user: sessionUser, error } = await requireStaff(request, [
      "ADMIN",
      "PETUGAS_BIOSKOP",
      "OFFICER",
    ]);
    if (error) return error;

    const isMaster = sessionUser.role === "ADMIN";
    const branchId = isMaster ? null : Number(sessionUser.cinemaId || 0);
    const { searchParams } = new URL(request.url);
    const roleFilter = String(searchParams.get("role") || "ALL").toUpperCase();
    const search = String(searchParams.get("search") || "").trim();
    const exportMode = searchParams.get("export") === "1";
    const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
    const limit = exportMode
      ? 5000
      : Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20) || 20));
    const offset = exportMode ? 0 : (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (!isMaster) {
      params.push(branchId);
      conditions.push(`u.cinema_id = $${params.length}`);
    }

    if (roleFilter !== "ALL") {
      if (roleFilter === "PETUGAS_BIOSKOP") {
        conditions.push(`u.role IN ('PETUGAS_BIOSKOP', 'OFFICER')`);
      } else {
        params.push(roleFilter);
        conditions.push(`u.role = $${params.length}`);
      }
    }

    if (search) {
      params.push(`%${search.toLowerCase()}%`);
      const pIdx = params.length;
      conditions.push(
        `(LOWER(u.name) LIKE $${pIdx} OR LOWER(u.email) LIKE $${pIdx} OR u.phone_number LIKE $${pIdx})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countBaseWhere = isMaster ? "" : "WHERE u.cinema_id = $1";
    const countBaseParams = isMaster ? [] : [branchId];

    const listParams = [...params, limit, offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const [usersRes, totalFilteredRes, roleCountsRes] = await Promise.all([
      query(
        `SELECT u.id, u.name, u.email, u.phone_number, u.role, u.cinema_id,
                c.name AS cinema_name, u.created_at
         FROM public.users u
         LEFT JOIN cinemas c ON u.cinema_id = c.id
         ${whereClause}
         ORDER BY u.id ASC
         LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
        listParams
      ),
      query(`SELECT COUNT(*)::int AS total FROM public.users u ${whereClause}`, params),
      query(
        `SELECT
           COUNT(*)::int AS all_count,
           COUNT(*) FILTER (WHERE u.role = 'ADMIN')::int AS admin_count,
           COUNT(*) FILTER (WHERE u.role IN ('PETUGAS_BIOSKOP', 'OFFICER'))::int AS branch_admin_count,
           COUNT(*) FILTER (WHERE u.role = 'PETUGAS_OUTLET')::int AS cashier_count,
           COUNT(*) FILTER (WHERE u.role = 'USER')::int AS member_count
         FROM public.users u
         ${countBaseWhere}`,
        countBaseParams
      ),
    ]);

    const totalCount = Number(totalFilteredRes.rows[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(totalCount / limit));
    const rc = roleCountsRes.rows[0] || {};

    return NextResponse.json({
      success: true,
      users: usersRes.rows,
      roleCounts: {
        ALL: Number(rc.all_count || 0),
        ADMIN: Number(rc.admin_count || 0),
        PETUGAS_BIOSKOP: Number(rc.branch_admin_count || 0),
        PETUGAS_OUTLET: Number(rc.cashier_count || 0),
        USER: Number(rc.member_count || 0),
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat daftar pengguna: " + error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { user: sessionUser, error } = await requireStaff(request, [
      "ADMIN",
      "PETUGAS_BIOSKOP",
      "OFFICER",
    ]);
    if (error) return error;

    const body = await request.json();
    const {
      name,
      email,
      phoneNumber,
      password,
      role,
      cinemaId,
    } = body;
    const creatorRole = sessionUser.role;
    const creatorCinemaId = sessionUser.cinemaId;
    const operatorName = sessionUser.name || "Admin";

    if (!name?.trim() || !email?.trim() || !phoneNumber?.trim() || !password?.trim() || !role) {
      return NextResponse.json(
        { success: false, error: "Nama, email, nomor telepon, password, dan role wajib diisi." },
        { status: 400 }
      );
    }

    const isCreatorAdmin = creatorRole === "ADMIN";
    const isCreatorBranchAdmin = creatorRole === "PETUGAS_BIOSKOP" || creatorRole === "OFFICER";

    if (!isCreatorAdmin && !isCreatorBranchAdmin) {
      return NextResponse.json(
        { success: false, error: "Anda tidak memiliki izin menambahkan akun staf." },
        { status: 403 }
      );
    }

    let finalRole = role;
    let finalCinemaId = cinemaId ? Number(cinemaId) : null;

    if (isCreatorBranchAdmin) {
      // Admin cabang hanya boleh membuat akun kasir (PETUGAS_OUTLET) untuk cabangnya sendiri
      if (role !== "PETUGAS_OUTLET") {
        return NextResponse.json(
          { success: false, error: "Admin Cabang hanya dapat menambahkan akun Kasir." },
          { status: 403 }
        );
      }
      if (!creatorCinemaId) {
        return NextResponse.json(
          { success: false, error: "Akun Admin Cabang tidak memiliki cabang bioskop yang valid." },
          { status: 403 }
        );
      }
      finalRole = "PETUGAS_OUTLET";
      finalCinemaId = Number(creatorCinemaId);
    } else {
      const allowedForAdmin = ["ADMIN", "PETUGAS_BIOSKOP", "PETUGAS_OUTLET"];
      if (!allowedForAdmin.includes(finalRole)) {
        return NextResponse.json(
          { success: false, error: "Role akun tidak valid." },
          { status: 400 }
        );
      }
      if (finalRole === "ADMIN") {
        finalCinemaId = null;
      }
    }

    if (finalRole !== "ADMIN" && !finalCinemaId) {
      return NextResponse.json(
        { success: false, error: "Cabang bioskop wajib dipilih untuk akun Admin Cabang atau Kasir." },
        { status: 400 }
      );
    }

    const dupRes = await query(
      "SELECT id FROM public.users WHERE LOWER(email) = LOWER($1) OR phone_number = $2",
      [email.trim(), phoneNumber.trim()]
    );
    if (dupRes.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: "Email atau nomor telepon sudah terdaftar." },
        { status: 409 }
      );
    }

    const insertRes = await query(
      `INSERT INTO public.users (name, email, phone_number, password_hash, role, cinema_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, email, phone_number, role, cinema_id, created_at`,
      [name.trim(), email.trim(), phoneNumber.trim(), hashSecret(password.trim()), finalRole, finalCinemaId]
    );

    const createdUser = insertRes.rows[0];

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('users', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [
        createdUser.id,
        JSON.stringify({
          id: createdUser.id,
          name: createdUser.name,
          email: createdUser.email,
          role: createdUser.role,
          cinema_id: createdUser.cinema_id,
        }),
        operatorName,
      ]
    );

    return NextResponse.json({ success: true, user: createdUser });
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan akun: " + error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const { user: sessionUser, error } = await requireStaff(request, [
      "ADMIN",
      "PETUGAS_BIOSKOP",
      "OFFICER",
    ]);
    if (error) return error;

    const body = await request.json();
    const userId = Number(body.id);
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim();
    const phoneNumber = String(body.phoneNumber || "").trim();
    const password = String(body.password || "").trim();
    const requestedRole = String(body.role || "").trim();
    const requestedCinemaId = body.cinemaId ? Number(body.cinemaId) : null;

    if (!userId || !name || !email || !phoneNumber) {
      return NextResponse.json(
        { success: false, error: "ID, nama, email, dan nomor telepon wajib diisi." },
        { status: 400 }
      );
    }

    if (password && password.length < 6) {
      return NextResponse.json(
        { success: false, error: "Password baru minimal 6 karakter." },
        { status: 400 }
      );
    }

    const targetRes = await query(
      "SELECT id, name, email, phone_number, role, cinema_id FROM public.users WHERE id = $1",
      [userId]
    );
    if (targetRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Akun tidak ditemukan." }, { status: 404 });
    }
    const target = targetRes.rows[0];

    const isCreatorAdmin = sessionUser.role === "ADMIN";
    const isCreatorBranchAdmin =
      sessionUser.role === "PETUGAS_BIOSKOP" || sessionUser.role === "OFFICER";
    const creatorCinemaId = sessionUser.cinemaId;
    const operatorName = sessionUser.name || "Admin";

    let finalRole = target.role;
    let finalCinemaId = target.cinema_id;

    if (isCreatorBranchAdmin) {
      if (target.role !== "PETUGAS_OUTLET") {
        return NextResponse.json(
          { success: false, error: "Admin Cabang hanya dapat mengedit akun Kasir." },
          { status: 403 }
        );
      }
      if (!creatorCinemaId || Number(target.cinema_id) !== Number(creatorCinemaId)) {
        return NextResponse.json(
          { success: false, error: "Tidak dapat mengedit kasir dari cabang lain." },
          { status: 403 }
        );
      }
      finalRole = "PETUGAS_OUTLET";
      finalCinemaId = Number(creatorCinemaId);
    } else if (isCreatorAdmin) {
      if (requestedRole) {
        const allowedRoles = ["ADMIN", "PETUGAS_BIOSKOP", "OFFICER", "PETUGAS_OUTLET", "USER"];
        if (!allowedRoles.includes(requestedRole)) {
          return NextResponse.json({ success: false, error: "Role akun tidak valid." }, { status: 400 });
        }
        if (Number(userId) === Number(sessionUser.id) && requestedRole !== "ADMIN") {
          return NextResponse.json(
            { success: false, error: "Tidak dapat menurunkan role akun Anda sendiri." },
            { status: 400 }
          );
        }
        finalRole = requestedRole;
      }

      if (finalRole === "ADMIN" || finalRole === "USER") {
        finalCinemaId = null;
      } else {
        finalCinemaId = requestedCinemaId || target.cinema_id;
        if (!finalCinemaId) {
          return NextResponse.json(
            { success: false, error: "Cabang bioskop wajib dipilih untuk akun Admin Cabang atau Kasir." },
            { status: 400 }
          );
        }
      }
    }

    const dupRes = await query(
      "SELECT id FROM public.users WHERE (LOWER(email) = LOWER($1) OR phone_number = $2) AND id <> $3",
      [email, phoneNumber, userId]
    );
    if (dupRes.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: "Email atau nomor telepon sudah digunakan akun lain." },
        { status: 409 }
      );
    }

    const updRes = password
      ? await query(
          `UPDATE public.users
           SET name = $1, email = $2, phone_number = $3, role = $4, cinema_id = $5, password_hash = $6
           WHERE id = $7
           RETURNING id, name, email, phone_number, role, cinema_id, created_at`,
          [name, email, phoneNumber, finalRole, finalCinemaId, hashSecret(password), userId]
        )
      : await query(
          `UPDATE public.users
           SET name = $1, email = $2, phone_number = $3, role = $4, cinema_id = $5
           WHERE id = $6
           RETURNING id, name, email, phone_number, role, cinema_id, created_at`,
          [name, email, phoneNumber, finalRole, finalCinemaId, userId]
        );

    const updatedUser = updRes.rows[0];

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('users', $1, 'UPDATE', $2::jsonb, $3::jsonb, $4)`,
      [
        userId,
        JSON.stringify({
          id: target.id,
          name: target.name,
          email: target.email,
          phone_number: target.phone_number,
          role: target.role,
          cinema_id: target.cinema_id,
        }),
        JSON.stringify({
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          phone_number: updatedUser.phone_number,
          role: updatedUser.role,
          cinema_id: updatedUser.cinema_id,
          password_changed: Boolean(password),
        }),
        operatorName,
      ]
    );

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui akun: " + error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const { user: sessionUser, error } = await requireStaff(request, [
      "ADMIN",
      "PETUGAS_BIOSKOP",
      "OFFICER",
    ]);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get("id"));
    const creatorRole = sessionUser.role;
    const creatorCinemaId = sessionUser.cinemaId;
    const operatorName = sessionUser.name || "Admin";

    if (!userId) {
      return NextResponse.json({ success: false, error: "ID akun wajib diisi." }, { status: 400 });
    }
    if (userId === Number(sessionUser.id)) {
      return NextResponse.json(
        { success: false, error: "Tidak dapat menghapus akun yang sedang digunakan login." },
        { status: 400 }
      );
    }

    const isCreatorAdmin = creatorRole === "ADMIN";
    const isCreatorBranchAdmin = creatorRole === "PETUGAS_BIOSKOP" || creatorRole === "OFFICER";

    if (!isCreatorAdmin && !isCreatorBranchAdmin) {
      return NextResponse.json({ success: false, error: "Akses ditolak." }, { status: 403 });
    }

    const targetRes = await query(
      "SELECT id, name, email, role, cinema_id FROM public.users WHERE id = $1",
      [userId]
    );
    if (targetRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Akun tidak ditemukan." }, { status: 404 });
    }

    const target = targetRes.rows[0];

    if (isCreatorBranchAdmin) {
      if (target.role !== "PETUGAS_OUTLET") {
        return NextResponse.json(
          { success: false, error: "Admin Cabang hanya dapat menghapus akun Kasir." },
          { status: 403 }
        );
      }
      if (!creatorCinemaId || Number(target.cinema_id) !== Number(creatorCinemaId)) {
        return NextResponse.json(
          { success: false, error: "Tidak dapat menghapus kasir dari cabang lain." },
          { status: 403 }
        );
      }
    }

    // Ensure bookings.user_id uses ON DELETE SET NULL so booking/revenue history stays intact when user PII is deleted
    await query(`
      DO $$
      DECLARE
        fk_name TEXT;
      BEGIN
        ALTER TABLE bookings ALTER COLUMN user_id DROP NOT NULL;
        FOR fk_name IN
          SELECT conname
          FROM pg_constraint
          WHERE conrelid = 'bookings'::regclass
            AND confrelid = 'public.users'::regclass
            AND contype = 'f'
            AND confdeltype <> 'n'
        LOOP
          EXECUTE format('ALTER TABLE bookings DROP CONSTRAINT %I', fk_name);
        END LOOP;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'bookings'::regclass
            AND confrelid = 'public.users'::regclass
            AND contype = 'f'
            AND confdeltype = 'n'
        ) THEN
          ALTER TABLE bookings
            ADD CONSTRAINT fk_bookings_user_id_users
            FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;
        END IF;
      END $$;
    `);

    await query("DELETE FROM seat_locks WHERE user_id = $1", [userId]).catch(() => {});
    await query("DELETE FROM public.users WHERE id = $1", [userId]);

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('users', $1, 'DELETE', $2::jsonb, '{}'::jsonb, $3)`,
      [userId, JSON.stringify(target), operatorName]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Akun tidak dapat dihapus karena masih terkait dengan data transaksi.",
      },
      { status: 400 }
    );
  }
}
