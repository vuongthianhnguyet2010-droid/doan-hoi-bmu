
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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

export async function GET(
  request: NextRequest,
  context: {
    params: Promise<{ participantId: string }>;
  }
) {
  try {
    // KIỂM TRA ĐĂNG NHẬP
    const authorization = request.headers.get("Authorization");

    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!token) {
      return NextResponse.json(
        { message: "Chưa đăng nhập." },
        { status: 401 }
      );
    }

    const { data: authData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { message: "Phiên đăng nhập không hợp lệ." },
        { status: 401 }
      );
    }

    const { participantId } = await context.params;

    // TÌM HỒ SƠ SINH VIÊN
    const { data: student, error: studentError } =
      await adminClient
        .from("students")
        .select("id")
        .eq("auth_user_id", authData.user.id)
        .maybeSingle();

    if (studentError || !student) {
      return NextResponse.json(
        { message: "Không tìm thấy hồ sơ sinh viên." },
        { status: 404 }
      );
    }

    // KIỂM TRA QUYỀN XEM GCN
    const { data: participant, error: participantError } =
      await adminClient
        .from("danhsachsinhvienthamgiachuongtrinh")
        .select("id")
        .eq("id", participantId)
        .eq("student_id", student.id)
        .maybeSingle();

    if (participantError || !participant) {
      return NextResponse.json(
        {
          message: "Bạn không có quyền xem giấy chứng nhận này.",
        },
        { status: 403 }
      );
    }

    // LẤY GIẤY CHỨNG NHẬN
    const { data: certificate, error: certificateError } =
      await adminClient
        .from("giaychungnhan")
        .select("file_png_url, trang_thai")
        .eq("participant_id", participantId)
        .maybeSingle();

    if (certificateError || !certificate) {
      return NextResponse.json(
        { message: "Chưa tìm thấy giấy chứng nhận." },
        { status: 404 }
      );
    }

    // KIỂM TRA TRẠNG THÁI
    if (
      !["da_phat_hanh", "đã phát hành"].includes(
        (certificate.trang_thai || "").toLowerCase().trim()
      )
    ) {
      return NextResponse.json(
        {
          message:
            "Giấy chứng nhận chưa được phát hành hoặc đã thu hồi.",
        },
        { status: 403 }
      );
    }

    // KIỂM TRA FILE PNG
    if (!certificate.file_png_url) {
      return NextResponse.json(
        {
          message:
            "Giấy chứng nhận chưa có ảnh PNG. Vui lòng liên hệ quản trị viên cấp lại GCN.",
        },
        { status: 404 }
      );
    }

    // TẢI ẢNH PNG TRỰC TIẾP TỪ SUPABASE
    const { data: imageFile, error: imageError } =
      await adminClient.storage
        .from(BUCKET)
        .download(certificate.file_png_url);

    if (imageError || !imageFile) {
      console.error("Lỗi tải ảnh GCN:", imageError);

      return NextResponse.json(
        { message: "Không thể tải ảnh giấy chứng nhận." },
        { status: 500 }
      );
    }

    const imageBuffer = await imageFile.arrayBuffer();

    // TRẢ DỮ LIỆU ẢNH PNG
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": 'inline; filename="giay-chung-nhan.png"',
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("STUDENT CERTIFICATE ERROR:", error);

    return NextResponse.json(
      { message: "Đã xảy ra lỗi máy chủ." },
      { status: 500 }
    );
  }
}
