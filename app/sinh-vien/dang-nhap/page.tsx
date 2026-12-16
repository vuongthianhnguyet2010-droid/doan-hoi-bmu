
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import AuthLayout from "@/app/components/AuthLayout";

export default function LoginPage() {
  const router = useRouter();

  const [mssv, setMssv] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");

  // ĐĂNG NHẬP SINH VIÊN BẰNG MSSV
  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/sinh-vien/dang-nhap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mssv: mssv.trim(),
          password,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Đăng nhập không thành công.");
        return;
      }

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: result.access_token,
        refresh_token: result.refresh_token,
      });

      if (sessionError) {
        setError("Không thể tạo phiên đăng nhập. Vui lòng thử lại.");
        return;
      }

      router.push("/sinh-vien");
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  // GỬI EMAIL KHÔI PHỤC MẬT KHẨU
  async function handleForgotPassword(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setForgotLoading(true);
    setForgotError("");
    setForgotMessage("");

    try {
      const response = await fetch("/api/sinh-vien/quen-mat-khau", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: forgotEmail.trim().toLowerCase(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setForgotError(
          result.message || "Không thể gửi yêu cầu. Vui lòng thử lại."
        );
        return;
      }

      setForgotMessage(
        result.message ||
          "Nếu email BMU có tài khoản sinh viên hợp lệ, hệ thống sẽ gửi liên kết khôi phục đến email đó. Vui lòng kiểm tra hộp thư và thư mục Spam."
      );
    } catch {
      setForgotError("Không thể kết nối máy chủ.");
    } finally {
      setForgotLoading(false);
    }
  }

  return (
    <AuthLayout
      activeTab="student"
      footer={
        <>
          Chưa có tài khoản?{" "}
          <Link href="/sinh-vien/dang-ky">Đăng ký ngay</Link>
        </>
      }
    >
      {forgotMode ? (
        // GIAO DIỆN QUÊN MẬT KHẨU
        <form
          onSubmit={handleForgotPassword}
          className="auth-form"
        >
          <h2 className="auth-heading">QUÊN MẬT KHẨU</h2>

          <p style={{ textAlign: "center", marginBottom: 20 }}>
            Nhập địa chỉ email BMU để nhận liên kết khôi phục mật khẩu.
          </p>

          <label>Địa chỉ email BMU</label>

          <input
            type="email"
            required
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder="Nhập email @bmu.edu.vn"
            autoComplete="email"
            pattern="^[^\s@]+@bmu\.edu\.vn$"
            title="Vui lòng nhập email có đuôi @bmu.edu.vn"
          />

          {forgotError && (
            <p className="auth-error">{forgotError}</p>
          )}

          {forgotMessage && (
            <p
              style={{
                color: "#15803d",
                fontSize: 14,
                lineHeight: 1.6,
                marginBottom: 15,
              }}
            >
              {forgotMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={forgotLoading}
            className="auth-submit"
          >
            {forgotLoading
              ? "ĐANG GỬI EMAIL..."
              : "GỬI EMAIL KHÔI PHỤC"}
          </button>

          <button
            type="button"
            className="auth-forgot"
            onClick={() => {
              setForgotMode(false);
              setForgotError("");
              setForgotMessage("");
            }}
          >
            ← Quay lại đăng nhập
          </button>
        </form>
      ) : (
        // GIAO DIỆN ĐĂNG NHẬP
        <form onSubmit={handleLogin} className="auth-form">
          <label>Mã số sinh viên</label>

          <input
            type="text"
            value={mssv}
            onChange={(e) => setMssv(e.target.value)}
            placeholder="Nhập mã số sinh viên"
            autoComplete="username"
            required
          />

          <label>Mật khẩu</label>

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu"
            autoComplete="current-password"
            required
          />

          {error && <p className="auth-error">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="auth-submit"
          >
            {loading ? "ĐANG ĐĂNG NHẬP..." : "ĐĂNG NHẬP"}
          </button>

          <button
            type="button"
            className="auth-forgot"
            onClick={() => {
              setForgotEmail("");
              setForgotMode(true);
              setForgotError("");
              setForgotMessage("");
            }}
          >
            Quên mật khẩu?
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
