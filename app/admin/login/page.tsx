
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import AuthLayout from "@/app/components/AuthLayout";

export default function AdminLogin() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        setError("Email hoặc mật khẩu không chính xác.");
        return;
      }

      router.push("/admin");
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setForgotLoading(true);
    setForgotError("");
    setForgotMessage("");

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        forgotEmail.trim(),
        {
          redirectTo: `${window.location.origin}/dat-lai-mat-khau`,
        }
      );

      if (error) {
        setForgotError(
          "Không thể gửi email khôi phục. Vui lòng kiểm tra lại email."
        );
        return;
      }

      setForgotMessage(
        "Nếu email thuộc tài khoản đã đăng ký, hệ thống sẽ gửi liên kết khôi phục mật khẩu. Vui lòng kiểm tra hộp thư và thư mục Spam."
      );
    } catch {
      setForgotError("Không thể kết nối máy chủ.");
    } finally {
      setForgotLoading(false);
    }
  }

  return (
    <AuthLayout
      activeTab="admin"
      footer={
        <>
          Bạn là sinh viên?{" "}
          <Link href="/sinh-vien/dang-nhap">
            Đăng nhập tại đây
          </Link>
        </>
      }
    >
      {forgotMode ? (
        <form
          onSubmit={handleForgotPassword}
          className="auth-form"
        >
          <h2 className="auth-heading">QUÊN MẬT KHẨU</h2>

          <p style={{ textAlign: "center", marginBottom: 20 }}>
            Nhập email quản trị viên đã đăng ký để nhận liên kết
            xác thực và đặt lại mật khẩu.
          </p>

          <label>Email quản trị viên</label>

          <input
            type="email"
            required
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder="Nhập email quản trị viên"
            autoComplete="email"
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
              : "GỬI EMAIL XÁC THỰC"}
          </button>

          <button
            type="button"
            className="auth-forgot"
            onClick={() => {
              setForgotMode(false);
              setForgotError("");
              setForgotMessage("");
              setEmail(forgotEmail);
            }}
          >
            ← Quay lại đăng nhập
          </button>
        </form>
      ) : (
        <form onSubmit={handleLogin} className="auth-form">
          <label>Email quản trị viên</label>

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Nhập email quản trị viên"
            autoComplete="username"
          />

          <label>Mật khẩu</label>

          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu"
            autoComplete="current-password"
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
              setForgotEmail(email);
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
