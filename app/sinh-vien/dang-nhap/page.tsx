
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
      </form>
    </AuthLayout>
  );
}
