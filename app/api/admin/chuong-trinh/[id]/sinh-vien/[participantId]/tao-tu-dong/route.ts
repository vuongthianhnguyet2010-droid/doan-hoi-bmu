
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { generateCertificatePdf } from "@/app/lib/generate-certificate-pdf"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

const authClient = createClient(supabaseUrl, publishableKey);

const adminClient = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const BUCKET = "giay-chung-nhan";

function getTodayLocalDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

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

export async function POST(
  request: NextRequest,
  context: {
    params: Promise<{ id: string; participantId: string }>;
  }
) {
  let uploadedPath = "";
  let uploadedPngPath = "";
  let currentStep = "Bắt đầu tạo giấy chứng nhận";

  try {
    // 1. Kiểm tra quyền quản trị
    currentStep = "Kiểm tra quyền quản trị";

    if (!(await checkAdmin(request))) {
      return NextResponse.json(
        { message: "Bạn không có quyền quản trị." },
        { status: 403 }
      );
    }

    const { id: programId, participantId } = await context.params;
    const body = await request.json().catch(() => ({}));

    const requestedDate =
      typeof body.ngay_phat_hanh === "string"
        ? body.ngay_phat_hanh.trim()
        : "";

    // 2. Lấy thông tin sinh viên tham gia chương trình
    currentStep = "Lấy thông tin sinh viên tham gia chương trình";

    const { data: participant, error: participantError } =
      await adminClient
        .from("danhsachsinhvienthamgiachuongtrinh")
        .select("id, student_id, program_id")
        .eq("id", participantId)
        .eq("program_id", programId)
        .maybeSingle();

    if (participantError) throw participantError;

    if (!participant) {
      return NextResponse.json(
        { message: "Không tìm thấy sinh viên trong chương trình." },
        { status: 404 }
      );
    }

    // 3. Lấy thông tin sinh viên
    currentStep = "Lấy thông tin sinh viên";

    const { data: student, error: studentError } =
      await adminClient
        .from("students")
        .select("id, ho_ten, lop, mssv")
        .eq("id", participant.student_id)
        .maybeSingle();

    if (studentError) throw studentError;

    if (!student) {
      return NextResponse.json(
        { message: "Không tìm thấy thông tin sinh viên." },
        { status: 404 }
      );
    }

    // 4. Lấy thông tin chương trình
    currentStep = "Lấy thông tin chương trình";

    const { data: program, error: programError } =
      await adminClient
        .from("quanlycacchuongtrinhdoanhoi")
        .select("*")
        .eq("id", programId)
        .maybeSingle();

    if (programError) throw programError;

    if (!program) {
      return NextResponse.json(
        { message: "Không tìm thấy chương trình." },
        { status: 404 }
      );
    }

    // 5. Xác định đơn vị tổ chức
    const donVi = String(program.don_vi_to_chuc || "")
      .trim()
      .toLowerCase();

    const isDoan = donVi.includes("đoàn");

    if (!isDoan && !donVi.includes("hội")) {
      throw new Error("Đơn vị tổ chức không hợp lệ.");
    }

    // 6. Xác định ngày cấp
    const programIssueDate = String(program.ngay_cap_gcn || "").trim();

    const issueDate =
      programIssueDate || requestedDate || getTodayLocalDate();

    if (!isValidDate(issueDate)) {
      return NextResponse.json(
        { message: "Ngày cấp GCN không hợp lệ." },
        { status: 400 }
      );
    }

    const soQuyetDinh = String(program.so_quyet_dinh || "").trim();

    // 7. Kiểm tra GCN đã tồn tại
    currentStep = "Kiểm tra giấy chứng nhận hiện có";

    const { data: existing, error: existingError } =
      await adminClient
        .from("giaychungnhan")
        .select("id, file_url, file_png_url, so_chung_nhan, trang_thai")
        .eq("participant_id", participantId)
        .maybeSingle();

    if (existingError) throw existingError;

    // 8. Lấy số chứng nhận
    currentStep = "Lấy số chứng nhận";

    let soChungNhan = existing?.so_chung_nhan || "";

    if (!soChungNhan) {
      const { data: counter, error: counterError } =
        await adminClient.rpc("tang_so_giay_chung_nhan", {
          p_program_id: programId,
        });

      if (counterError) throw counterError;

      if (typeof counter !== "number") {
        throw new Error("Không lấy được số chứng nhận.");
      }

      soChungNhan = isDoan
        ? `${counter}-QĐ/ĐTN`
        : `${String(counter).padStart(3, "0")}-QĐ/HSV-${programId.slice(0, 6)}`;
    }

    // 9. Kiểm tra trùng số chứng nhận
    currentStep = "Kiểm tra số chứng nhận trùng lặp";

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

    // 10. Tạo PDF
    currentStep = "Đang tạo file PDF";

    const pdfBytes = await generateCertificatePdf({
      donVi: String(program.don_vi_to_chuc || ""),
      tenChuongTrinh: String(program.ten_chuong_trinh || ""),
      soQuyetDinh,
      ngayCap: issueDate,
      hoTen: String(student.ho_ten || ""),
      lop: String(student.lop || ""),
    });

    if (!pdfBytes || pdfBytes.length === 0) {
      throw new Error("File PDF được tạo nhưng không có dữ liệu.");
    }

    // 11. Chuyển PDF thành PNG
    currentStep = "Đang chuyển PDF thành ảnh PNG";

    const { generateCertificatePng } = await import(
  "@/app/lib/generate-certificate-png"
);

const pngBytes = await generateCertificatePng(
  new Uint8Array(pdfBytes)
);

    if (!pngBytes || pngBytes.length === 0) {
      throw new Error("Không tạo được dữ liệu ảnh PNG.");
    }

    console.log(
      "Đã tạo PNG thành công:",
      pngBytes.length,
      "bytes"
    );

    // 12. Tạo tên file
    currentStep = "Chuẩn bị tên file";

    const safeName = String(student.ho_ten || "sinh-vien")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");

    const filePrefix =
      `${programId}/${participantId}/${Date.now()}-${safeName}`;

    uploadedPath = `${filePrefix}.pdf`;
    uploadedPngPath = `${filePrefix}.png`;

    // 13. Upload PDF
    currentStep = "Đang tải PDF lên Supabase Storage";

    const { error: uploadError } = await adminClient.storage
      .from(BUCKET)
      .upload(uploadedPath, pdfBytes, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) throw uploadError;

    console.log("Đã upload PDF:", uploadedPath);

    // 14. Upload PNG
    currentStep = "Đang tải PNG lên Supabase Storage";

    const { error: uploadPngError } = await adminClient.storage
      .from(BUCKET)
      .upload(uploadedPngPath, pngBytes, {
        contentType: "image/png",
        upsert: false,
      });

    if (uploadPngError) throw uploadPngError;

    console.log("Đã upload PNG:", uploadedPngPath);

    // 15. Lưu đường dẫn PDF và PNG vào database
    currentStep = "Đang lưu đường dẫn GCN vào cơ sở dữ liệu";

    const certificateData = {
      participant_id: participantId,
      so_chung_nhan: soChungNhan,
      file_url: uploadedPath,
      file_png_url: uploadedPngPath,
      trang_thai: "da_phat_hanh",
      ngay_phat_hanh: issueDate,
    };

    if (existing) {
      const { error: updateError } = await adminClient
        .from("giaychungnhan")
        .update(certificateData)
        .eq("id", existing.id);

      if (updateError) throw updateError;
    } else {
      const { error: insertError } = await adminClient
        .from("giaychungnhan")
        .insert(certificateData);

      if (insertError) throw insertError;
    }

    // 16. Xóa file cũ sau khi đã lưu thành công
    currentStep = "Dọn dẹp file GCN cũ";

    const oldFiles = [
      existing?.file_url,
      existing?.file_png_url,
    ].filter(
      (path): path is string =>
        !!path &&
        path !== uploadedPath &&
        path !== uploadedPngPath
    );

    if (oldFiles.length > 0) {
      const { error: removeError } = await adminClient.storage
        .from(BUCKET)
        .remove(oldFiles);

      if (removeError) {
        console.error("Không xóa được file GCN cũ:", removeError);
      }
    }

    console.log("Cấp GCN thành công:", {
      participantId,
      uploadedPath,
      uploadedPngPath,
    });

    return NextResponse.json({
      message: "Tạo giấy chứng nhận thành công.",
      so_chung_nhan: soChungNhan,
      so_quyet_dinh: soQuyetDinh,
      ngay_phat_hanh: issueDate,
      file_url: uploadedPath,
      file_png_url: uploadedPngPath,
    });
  } catch (error) {
    console.error("Auto certificate error tại bước:", currentStep);
    console.error("Chi tiết lỗi:", error);

    // Xóa file mới nếu quá trình tạo GCN thất bại
    const uploadedFiles = [
      uploadedPath,
      uploadedPngPath,
    ].filter(Boolean);

    if (uploadedFiles.length > 0) {
      const { error: removeError } = await adminClient.storage
        .from(BUCKET)
        .remove(uploadedFiles);

      if (removeError) {
        console.error("Không xóa được file vừa upload:", removeError);
      }
    }

    const errorMessage =
      error instanceof Error
        ? error.message
        : String(error);

    return NextResponse.json(
      {
        message: "Không thể tạo giấy chứng nhận tự động.",
        step: currentStep,
        detail: errorMessage,
      },
      { status: 500 }
    );
  }
}
