
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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

type ExcelStudent = {
  mssv: string;
  ho_ten: string;
  lop: string | null;
  row_number: number;
};

async function checkAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return false;
  }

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

// Lấy danh sách sinh viên tham gia và thông tin giấy chứng nhận
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await checkAdmin(request))) {
      return NextResponse.json(
        { message: "Bạn không có quyền quản trị." },
        { status: 403 }
      );
    }

    const { id: programId } = await context.params;

    const { data, error } = await adminClient
      .from("danhsachsinhvienthamgiachuongtrinh")
      .select(`
        id,
        student_id,
        ngay_tham_gia,
        students (
          id,
          mssv,
          ho_ten,
          lop
        )
      `)
      .eq("program_id", programId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const participants = data || [];

    if (participants.length === 0) {
      return NextResponse.json({ participants: [] });
    }

    const participantIds = participants.map((item) => item.id);

    const { data: certificates, error: certificateError } =
      await adminClient
        .from("giaychungnhan")
        .select(`
          id,
          participant_id,
          so_chung_nhan,
          file_url,
          trang_thai,
          ngay_phat_hanh,
          created_at
        `)
        .in("participant_id", participantIds)
        .order("created_at", { ascending: false });

    if (certificateError) throw certificateError;

    const certificateMap = new Map<
      string,
      (typeof certificates)[number]
    >();

    (certificates || []).forEach((certificate) => {
      if (
        certificate.participant_id &&
        !certificateMap.has(certificate.participant_id)
      ) {
        certificateMap.set(certificate.participant_id, certificate);
      }
    });

    const result = participants.map((participant) => ({
      ...participant,
      certificate: certificateMap.get(participant.id) || null,
    }));

    return NextResponse.json({
      participants: result,
    });
  } catch (error) {
    console.error("GET participants error:", error);

    return NextResponse.json(
      { message: "Không tải được danh sách sinh viên." },
      { status: 500 }
    );
  }
}

// Thêm sinh viên vào chương trình bằng MSSV hoặc danh sách Excel
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await checkAdmin(request))) {
      return NextResponse.json(
        { message: "Bạn không có quyền quản trị." },
        { status: 403 }
      );
    }

    const { id: programId } = await context.params;
    const body = await request.json();

    const { data: program, error: programError } = await adminClient
      .from("quanlycacchuongtrinhdoanhoi")
      .select("id")
      .eq("id", programId)
      .maybeSingle();

    if (programError || !program) {
      return NextResponse.json(
        { message: "Không tìm thấy chương trình." },
        { status: 404 }
      );
    }

    let studentIds: string[] = [];
    let notFound: string[] = [];
    let created = 0;

    // Các báo cáo riêng dành cho nhập Excel
    const invalidRows: {
      row_number: number;
      mssv: string;
      ho_ten: string;
      reason: string;
    }[] = [];

    const duplicateRows: {
      row_number: number;
      mssv: string;
      ho_ten: string;
    }[] = [];

    const notFoundRows: {
      row_number: number;
      mssv: string;
      ho_ten: string;
    }[] = [];

    const alreadyInProgram: {
      row_number: number;
      mssv: string;
      ho_ten: string;
    }[] = [];

    let totalRows = 0;

    let uniqueStudents: ExcelStudent[] = [];

    // ==========================================
    // TRƯỜNG HỢP NHẬP DANH SÁCH TỪ EXCEL
    // ==========================================
    if (Array.isArray(body.students)) {
      const rawStudents = body.students;
      totalRows = rawStudents.length;

      const seenMssvs = new Set<string>();

      rawStudents.forEach((item: any, index: number) => {
        const rowNumber =
          Number.isInteger(Number(item?.row_number)) &&
          Number(item.row_number) > 0
            ? Number(item.row_number)
            : index + 2;

        const mssv =
          typeof item?.mssv === "string"
            ? item.mssv.trim()
            : "";

        const hoTen =
          typeof item?.ho_ten === "string"
            ? item.ho_ten.trim()
            : "";

        const lop =
          typeof item?.lop === "string"
            ? item.lop.trim()
            : "";

        // Kiểm tra thông tin bắt buộc
        if (!mssv || !hoTen) {
          invalidRows.push({
            row_number: rowNumber,
            mssv,
            ho_ten: hoTen,
            reason:
              !mssv && !hoTen
                ? "Thiếu MSSV và họ tên"
                : !mssv
                  ? "Thiếu MSSV"
                  : "Thiếu họ tên",
          });

          return;
        }

        // Kiểm tra MSSV trùng trong file
        if (seenMssvs.has(mssv)) {
          duplicateRows.push({
            row_number: rowNumber,
            mssv,
            ho_ten: hoTen,
          });

          return;
        }

        seenMssvs.add(mssv);

        uniqueStudents.push({
          mssv,
          ho_ten: hoTen,
          lop: lop || null,
          row_number: rowNumber,
        });
      });

      const mssvs = uniqueStudents.map((item) => item.mssv);

      if (mssvs.length > 0) {
        // Tìm sinh viên đã tồn tại trong hệ thống
        const { data: existingStudents, error: findError } =
          await adminClient
            .from("students")
            .select("id, mssv")
            .in("mssv", mssvs);

        if (findError) throw findError;

        const existingMssvs = new Set(
  (existingStudents || []).map((item) => item.mssv)
);

// Cập nhật họ tên và Chi đoàn/Chi hội cho sinh viên đã tồn tại
const existingStudentMap = new Map(
  (existingStudents || []).map((item) => [
    item.mssv,
    item.id,
  ])
);

for (const item of uniqueStudents) {
  const existingId = existingStudentMap.get(item.mssv);

  if (!existingId) continue;

  const updateData: {
    ho_ten: string;
    lop?: string;
  } = {
    ho_ten: item.ho_ten,
  };

  // Chỉ cập nhật lớp khi Excel có dữ liệu
  if (item.lop) {
    updateData.lop = item.lop;
  }

  const { error: updateError } = await adminClient
    .from("students")
    .update(updateData)
    .eq("id", existingId);

  if (updateError) throw updateError;
}

        // Chỉ tạo sinh viên chưa tồn tại
        const newStudents = uniqueStudents
          .filter((item) => !existingMssvs.has(item.mssv))
          .map((item) => ({
            mssv: item.mssv,
            ho_ten: item.ho_ten,
            lop: item.lop,
          }));

        if (newStudents.length > 0) {
          const { error: insertStudentError } = await adminClient
            .from("students")
            .insert(newStudents);

          if (insertStudentError) throw insertStudentError;

          created = newStudents.length;
        }

        // Lấy lại thông tin và ID sinh viên
        const { data: allStudents, error: allStudentsError } =
          await adminClient
            .from("students")
            .select("id, mssv")
            .in("mssv", mssvs);

        if (allStudentsError) throw allStudentsError;

        const studentMap = new Map<string, string>(
          (allStudents || []).map((item) => [
            item.mssv,
            item.id,
          ])
        );

        const foundMssvs = new Set(studentMap.keys());

        // Thống kê MSSV không tìm thấy
        notFound = mssvs.filter(
          (mssv: string) => !foundMssvs.has(mssv)
        );

        uniqueStudents.forEach((item) => {
          if (!foundMssvs.has(item.mssv)) {
            notFoundRows.push({
              row_number: item.row_number,
              mssv: item.mssv,
              ho_ten: item.ho_ten,
            });
          }
        });

        studentIds = Array.from(studentMap.values());
      }
    } else {
      // ==========================================
      // TRƯỜNG HỢP THÊM SINH VIÊN BẰNG MSSV
      // Giữ nguyên chức năng cũ
      // ==========================================
      const mssvs = (Array.isArray(body.mssvs) ? body.mssvs : [])
        .filter((item: any) => typeof item === "string")
        .map((item: string) => item.trim())
        .filter((item: string) => item !== "")
        .filter(
          (item: string, index: number, arr: string[]) =>
            arr.indexOf(item) === index
        );

      if (mssvs.length === 0) {
        return NextResponse.json(
          { message: "Danh sách MSSV không hợp lệ." },
          { status: 400 }
        );
      }

      const { data: foundStudents, error: studentError } =
        await adminClient
          .from("students")
          .select("id, mssv")
          .in("mssv", mssvs);

      if (studentError) throw studentError;

      const foundMssvs = new Set(
        (foundStudents || []).map((item) => item.mssv)
      );

      notFound = mssvs.filter(
        (mssv: string) => !foundMssvs.has(mssv)
      );

      studentIds = (foundStudents || []).map((item) => item.id);
    }

    // ==========================================
    // KIỂM TRA SINH VIÊN ĐÃ CÓ TRONG CHƯƠNG TRÌNH
    // ==========================================
    let existingIds = new Set<string>();

    if (studentIds.length > 0) {
      const { data: existing, error: existingError } =
        await adminClient
          .from("danhsachsinhvienthamgiachuongtrinh")
          .select("student_id")
          .eq("program_id", programId)
          .in("student_id", studentIds);

      if (existingError) throw existingError;

      existingIds = new Set(
        (existing || []).map((item) => item.student_id)
      );
    }

    // Ghi nhận từng dòng Excel đã có trong chương trình
    if (Array.isArray(body.students) && existingIds.size > 0) {
      const { data: existingStudentRecords, error: recordsError } =
        await adminClient
          .from("students")
          .select("id, mssv")
          .in(
            "mssv",
            uniqueStudents.map((item) => item.mssv)
          );

      if (recordsError) throw recordsError;

      const existingStudentMap = new Map(
        (existingStudentRecords || []).map((item) => [
          item.mssv,
          item.id,
        ])
      );

      uniqueStudents.forEach((item) => {
        const studentId = existingStudentMap.get(item.mssv);

        if (studentId && existingIds.has(studentId)) {
          alreadyInProgram.push({
            row_number: item.row_number,
            mssv: item.mssv,
            ho_ten: item.ho_ten,
          });
        }
      });
    }

    // Lọc những sinh viên chưa tham gia chương trình
    const newIds = studentIds.filter(
      (id) => !existingIds.has(id)
    );

    // Thêm sinh viên vào chương trình
    if (newIds.length > 0) {
      const rows = newIds.map((studentId) => ({
        student_id: studentId,
        program_id: programId,
        ngay_tham_gia: new Date().toISOString().slice(0, 10),
      }));

      const { error: insertError } = await adminClient
        .from("danhsachsinhvienthamgiachuongtrinh")
        .insert(rows);

      if (insertError) throw insertError;
    }

    return NextResponse.json({
      totalRows,
      added: newIds.length,
      created,
      notFound,
      skipped: studentIds.length - newIds.length,
      invalidRows,
      duplicateRows,
      notFoundRows,
      alreadyInProgram,
    });
  } catch (error) {
    console.error("POST participants error:", error);

    return NextResponse.json(
      { message: "Không thể thêm sinh viên. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}

// Xóa sinh viên khỏi chương trình
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await checkAdmin(request))) {
      return NextResponse.json(
        { message: "Bạn không có quyền quản trị." },
        { status: 403 }
      );
    }

    const { id: programId } = await context.params;
    const body = await request.json();
    const participantId = body.participantId;

    if (!participantId) {
      return NextResponse.json(
        { message: "Thiếu thông tin sinh viên." },
        { status: 400 }
      );
    }

    const { data, error } = await adminClient
      .from("danhsachsinhvienthamgiachuongtrinh")
      .delete()
      .eq("id", participantId)
      .eq("program_id", programId)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return NextResponse.json(
        { message: "Không tìm thấy sinh viên trong chương trình." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Đã xóa sinh viên khỏi chương trình.",
    });
  } catch (error) {
    console.error("DELETE participant error:", error);

    return NextResponse.json(
      { message: "Không thể xóa sinh viên." },
      { status: 500 }
    );
  }
}
