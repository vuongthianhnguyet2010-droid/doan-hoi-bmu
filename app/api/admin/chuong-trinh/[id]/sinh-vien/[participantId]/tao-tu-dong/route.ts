
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { generateCertificatePdf } from "@/app/lib/generate-certificate-pdf";


const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

const authClient = createClient(supabaseUrl, publishableKey);

const adminClient = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const BUCKET = "giay-chung-nhan";

// ==========================================
// NGÀY HIỆN TẠI
// ==========================================

function getTodayLocalDate() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// ==========================================
// KIỂM TRA NGÀY
// ==========================================

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

// ==========================================
// KIỂM TRA QUẢN TRỊ VIÊN
// ==========================================

async function checkAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) return false;

  const token = authorization.slice(7);

  const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) return false;

  const { data: admin, error: adminError } = await adminClient
    .from("quantrivien")
    .select("id")
    .eq("id", data.user.id)
    .maybeSingle();

  return !adminError && !!admin;
}

// ==========================================
// TẠO GCN TỰ ĐỘNG
// ==========================================

export async function POST(
  request: NextRequest,
  context: {
    params: Promise<{ id: string; participantId: string }>;
  }
) {
  let uploadedPath = "";

  try {
    // KIỂM TRA QUYỀN

    if (!(await checkAdmin(request))) {
      return NextResponse.json(
        { message: "Bạn không có quyền quản trị." },
        { status: 403 }
      );
    }

    const { id: programId, participantId } =
      await context.params;

    const body = await request.json().catch(() => ({}));

    const requestedDate =
      typeof body.ngay_phat_hanh === "string"
        ? body.ngay_phat_hanh.trim()
        : "";

    // ==========================================
    // LẤY THÔNG TIN SINH VIÊN THAM GIA
    // ==========================================

    const { data: participant, error: participantError } =
      await adminClient
        .from("danhsachsinhvienthamgiachuongtrinh")
        .select("id, student_id, program_id")
        .eq("id", participantId)
        .eq("program_id", programId)
        .maybeSingle();

    if (participantError || !participant) {
      return NextResponse.json(
        {
          message: "Không tìm thấy sinh viên trong chương trình.",
        },
        { status: 404 }
      );
    }

    // ==========================================
    // LẤY THÔNG TIN SINH VIÊN
    // ==========================================

    const { data: student, error: studentError } =
      await adminClient
        .from("students")
        .select("id, ho_ten, lop, mssv")
        .eq("id", participant.student_id)
        .maybeSingle();

    if (studentError || !student) {
      return NextResponse.json(
        { message: "Không tìm thấy thông tin sinh viên." },
        { status: 404 }
      );
    }

    // ==========================================
    // LẤY THÔNG TIN CHƯƠNG TRÌNH
    // ==========================================

    const { data: program, error: programError } =
      await adminClient
        .from("quanlycacchuongtrinhdoanhoi")
        .select("*")
        .eq("id", programId)
        .maybeSingle();

    if (programError || !program) {
      return NextResponse.json(
        { message: "Không tìm thấy chương trình." },
        { status: 404 }
      );
    }

    // ==========================================
    // XÁC ĐỊNH ĐƠN VỊ
    // ==========================================

    const donVi = String(program.don_vi_to_chuc || "")
      .trim()
      .toLowerCase();

    const isDoan = donVi.includes("đoàn");

    if (!isDoan && !donVi.includes("hội")) {
      throw new Error("Đơn vị tổ chức không hợp lệ.");
    }

    // ==========================================
    // NGÀY CẤP GCN
    // ƯU TIÊN NGÀY CẤP ĐÃ LƯU Ở CHƯƠNG TRÌNH
    // ==========================================

    const programIssueDate = String(
      program.ngay_cap_gcn || ""
    ).trim();

    const issueDate =
      programIssueDate ||
      requestedDate ||
      getTodayLocalDate();

    if (!isValidDate(issueDate)) {
      return NextResponse.json(
        { message: "Ngày cấp GCN không hợp lệ." },
        { status: 400 }
      );
    }

    // ==========================================
    // SỐ QUYẾT ĐỊNH
    // ==========================================

    const soQuyetDinh = String(
      program.so_quyet_dinh || ""
    ).trim();

    // ==========================================
    // KIỂM TRA GCN ĐÃ TỒN TẠI
    // ==========================================

    const { data: existing, error: existingError } =
      await adminClient
        .from("giaychungnhan")
        .select("id, file_url, so_chung_nhan, trang_thai")
        .eq("participant_id", participantId)
        .maybeSingle();

    if (existingError) throw existingError;

    // ==========================================
    // CẤP SỐ GCN NỘI BỘ
    // ==========================================

    let soChungNhan = existing?.so_chung_nhan || "";

    if (!soChungNhan) {
      const { data: counter, error: counterError } =
        await adminClient.rpc(
          "tang_so_giay_chung_nhan",
          { p_program_id: programId }
        );

      if (counterError) throw counterError;

      if (typeof counter !== "number") {
        throw new Error("Không lấy được số chứng nhận.");
      }

      soChungNhan = isDoan
        ? `${counter}-QĐ/ĐTN`
        : `${String(counter).padStart(3, "0")}-QĐ/HSV-${programId.slice(0, 6)}`;
    }

    // ==========================================
    // KIỂM TRA SỐ GCN BỊ TRÙNG
    // ==========================================

    const { data: duplicate, error: duplicateError } =
      await adminClient
        .from("giaychungnhan")
        .select("id")
        .eq("so_chung_nhan", soChungNhan)
        .neq("participant_id", participantId)
        .maybeSingle();

    if (duplicateError) throw duplicateError;

    if (duplicate) {
      return NextResponse.json(
        { message: "Số chứng nhận đã được sử dụng." },
        { status: 409 }
      );
    }

    // ==========================================
    // TẠO PDF BẰNG HÀM DÙNG CHUNG
    // ==========================================

    const pdfBytes = await generateCertificatePdf({
      donVi: String(program.don_vi_to_chuc || ""),
      tenChuongTrinh: String(program.ten_chuong_trinh || ""),
      soQuyetDinh,
      ngayCap: issueDate,
      hoTen: String(student.ho_ten || ""),
      lop: String(student.lop || ""),
    });

    // ==========================================
    // UPLOAD PDF LÊN SUPABASE STORAGE
    // ==========================================

    const safeName = String(
      student.ho_ten || "sinh-vien"
    ).replace(/[^a-zA-Z0-9._-]/g, "_");

    uploadedPath =
      `${programId}/${participantId}/${Date.now()}-${safeName}.pdf`;

    const { error: uploadError } =
      await adminClient.storage
        .from(BUCKET)
        .upload(uploadedPath, pdfBytes, {
          contentType: "application/pdf",
          upsert: false,
        });

    if (uploadError) throw uploadError;

    // ==========================================
    // LƯU DATABASE
    // ==========================================

    const certificateData = {
      participant_id: participantId,
      so_chung_nhan: soChungNhan,
      file_url: uploadedPath,
      trang_thai: "da_phat_hanh",
      ngay_phat_hanh: issueDate,
    };

    let saveError;

    if (existing) {
      const result = await adminClient
        .from("giaychungnhan")
        .update(certificateData)
        .eq("id", existing.id);

      saveError = result.error;
    } else {
      const result = await adminClient
        .from("giaychungnhan")
        .insert(certificateData);

      saveError = result.error;
    }

    if (saveError) throw saveError;

    // ==========================================
    // XÓA FILE GCN CŨ SAU KHI LƯU THÀNH CÔNG
    // ==========================================

    if (
      existing?.file_url &&
      existing.file_url !== uploadedPath
    ) {
      const { error: removeError } = await adminClient.storage
        .from(BUCKET)
        .remove([existing.file_url]);

      if (removeError) {
        console.error("Không xóa được file GCN cũ:", removeError);
      }
    }

    // ==========================================
    // TRẢ KẾT QUẢ
    // ==========================================

    return NextResponse.json({
      message: "Tạo giấy chứng nhận thành công.",
      so_chung_nhan: soChungNhan,
      so_quyet_dinh: soQuyetDinh,
      ngay_phat_hanh: issueDate,
    });
  } catch (error) {
    console.error("Auto certificate error:", error);

    // Nếu upload thành công nhưng lưu database thất bại,
    // xóa file vừa upload để tránh file rác.

    if (uploadedPath) {
      const { error: removeError } = await adminClient.storage
        .from(BUCKET)
        .remove([uploadedPath]);

      if (removeError) {
        console.error("Không xóa được file vừa upload:", removeError);
      }
    }

    return NextResponse.json(
      {
        message: "Không thể tạo giấy chứng nhận tự động.",
      },
      { status: 500 }
    );
  }
}
