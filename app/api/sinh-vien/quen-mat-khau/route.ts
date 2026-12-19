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
      console.error("Thiếu cấu hình Supabase.");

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
      console.error("Lỗi truy vấn sinh viên:", studentError.message);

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

    if (!student || !student.email || !student.auth_user_id) {
      return successResponse;
    }

    // KIỂM TRA VÀ GIỮ CHỖ GỬI EMAIL TRONG 60 GIÂY
    const { data: allowed, error: limitError } =
      await adminClient.rpc("claim_password_reset_slot", {
        p_email: normalizedEmail,
      });

    if (limitError) {
      console.error(
        "Lỗi kiểm tra giới hạn gửi email:",
        limitError.message
      );

      return NextResponse.json(
        { message: "Không thể xử lý yêu cầu lúc này." },
        { status: 500 }
      );
    }

    if (!allowed) {
      const { data: limitRecord, error: recordError } =
        await adminClient
          .from("password_reset_rate_limits")
          .select("last_requested_at")
          .eq("email", normalizedEmail)
          .maybeSingle();

      if (recordError) {
        console.error("Lỗi đọc thời gian gửi email:", recordError.message);

        return NextResponse.json(
          { message: "Không thể kiểm tra thời gian gửi lại." },
          { status: 500 }
        );
      }

      const lastRequestedAt = limitRecord?.last_requested_at
        ? new Date(limitRecord.last_requested_at).getTime()
        : Date.now();

      const elapsedSeconds = Math.floor(
        (Date.now() - lastRequestedAt) / 1000
      );

      const retryAfter = Math.max(1, 60 - elapsedSeconds);

      return NextResponse.json(
        {
          success: false,
          retryAfter,
          message: `Vui lòng chờ ${retryAfter} giây trước khi gửi lại email khôi phục.`,
        },
        { status: 429 }
      );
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