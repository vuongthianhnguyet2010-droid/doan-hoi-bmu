
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { message: "Vui lòng nhập địa chỉ email BMU." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@bmu\.edu\.vn$/.test(normalizedEmail)) {
      return NextResponse.json(
        { message: "Vui lòng nhập email có đuôi @bmu.edu.vn." },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const publishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
    const secretKey = process.env.SUPABASE_SECRET_KEY!;

    if (!url || !publishableKey || !secretKey) {
      console.error("Thiếu cấu hình Supabase trong .env.local");

      return NextResponse.json(
        { message: "Máy chủ chưa được cấu hình đầy đủ." },
        { status: 500 }
      );
    }

    const adminClient = createClient(url, secretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data: student, error: studentError } =
      await adminClient
        .from("students")
        .select("email, auth_user_id")
        .ilike("email", normalizedEmail)
        .maybeSingle();

    if (studentError) {
      console.error(
        "Lỗi truy vấn sinh viên:",
        studentError.message
      );

      return NextResponse.json(
        { message: "Không thể kiểm tra thông tin sinh viên." },
        { status: 500 }
      );
    }

    const successResponse = NextResponse.json({
      success: true,
      message:
        "Nếu email BMU có tài khoản sinh viên hợp lệ, hệ thống sẽ gửi liên kết khôi phục đến email đó.",
    });

    if (
      !student ||
      !student.email ||
      !student.auth_user_id
    ) {
      return successResponse;
    }

    const authClient = createClient(url, publishableKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const redirectTo = new URL(
      "/dat-lai-mat-khau",
      request.nextUrl.origin
    ).toString();

    const { error: resetError } =
      await authClient.auth.resetPasswordForEmail(
        student.email,
        { redirectTo }
      );

    if (resetError) {
      console.error(
        "LỖI SUPABASE GỬI EMAIL KHÔI PHỤC:",
        resetError.message
      );

      return NextResponse.json(
        {
          success: false,
          message:
            "Supabase không thể gửi email lúc này. Vui lòng thử lại sau.",
        },
        { status: 502 }
      );
    }

    return successResponse;
  } catch (error) {
    console.error("Lỗi API quên mật khẩu:", error);

    return NextResponse.json(
      { message: "Không thể xử lý yêu cầu lúc này." },
      { status: 500 }
    );
  }
}
