import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashSecret } from "@/lib/password";
import { requireStaff } from "@/lib/session";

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
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR phone_number = $2",
      [email.trim(), phoneNumber.trim()]
    );
    if (dupRes.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: "Email atau nomor telepon sudah terdaftar." },
        { status: 409 }
      );
    }

    const insertRes = await query(
      `INSERT INTO users (name, email, phone_number, password_hash, role, cinema_id)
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
      "SELECT id, name, email, role, cinema_id FROM users WHERE id = $1",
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
            AND confrelid = 'users'::regclass
            AND contype = 'f'
            AND confdeltype <> 'n'
        LOOP
          EXECUTE format('ALTER TABLE bookings DROP CONSTRAINT %I', fk_name);
        END LOOP;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'bookings'::regclass
            AND confrelid = 'users'::regclass
            AND contype = 'f'
            AND confdeltype = 'n'
        ) THEN
          ALTER TABLE bookings
            ADD CONSTRAINT fk_bookings_user_id_users
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
        END IF;
      END $$;
    `);

    await query("DELETE FROM seat_locks WHERE user_id = $1", [userId]).catch(() => {});
    await query("DELETE FROM users WHERE id = $1", [userId]);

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
