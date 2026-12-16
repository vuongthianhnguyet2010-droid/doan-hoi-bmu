
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import AuthLayout from "@/app/components/AuthLayout";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [validSession, setValidSession] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Tránh getSession ghi đè kết quả PASSWORD_RECOVERY
  const recoveryDetected = useRef(false);

  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (
        (event === "PASSWORD_RECOVERY" ||
          event === "SIGNED_IN") &&
        session
      ) {
        recoveryDetected.current = true;
        setValidSession(true);
        setChecking(false);
        setError("");
      }

      if (event === "SIGNED_OUT") {
        setValidSession(false);
      }
    });

    async function checkSession() {
      try {
        const { data, error: sessionError } =
          await supabase.auth.getSession();

        if (!mounted) return;

        // Nếu sự kiện khôi phục đã được nhận thì không ghi đè
        if (!recoveryDetected.current) {
          if (sessionError) {
            setError(sessionError.message);
            setValidSession(false);
          } else {
            setValidSession(!!data.session);
          }
        }

        setChecking(false);
      } catch (err) {
        if (!mounted) return;

        setValidSession(false);
        setError(
          err instanceof Error
            ? err.message
            : "Không thể xác thực liên kết."
        );
        setChecking(false);
      }
    }

    checkSession();

    // Kiểm tra lỗi Supabase trả về trên URL
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(
      window.location.hash.replace(/^#/, "")
    );

    const authError =
      params.get("error_description") ||
      params.get("error") ||
      hashParams.get("error_description") ||
      hashParams.get("error");

    if (authError) {
      setError(decodeURIComponent(authError.replace(/\+/g, " ")));
    }

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleUpdatePassword(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Mật khẩu phải có ít nhất 8 ký tự.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError || !sessionData.session) {
        setError(
          "Phiên khôi phục không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu email mới."
        );
        return;
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          password,
        });

      if (updateError) {
        setError(
          updateError.message ||
            "Không thể đổi mật khẩu. Vui lòng thử lại."
        );
        return;
      }

      setMessage(
        "Đổi mật khẩu thành công! Đang chuyển về trang đăng nhập..."
      );

      await supabase.auth.signOut();

      setTimeout(() => {
        router.replace("/sinh-vien/dang-nhap");
      }, 1800);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể kết nối máy chủ."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      activeTab="student"
      footer={
        <>
          Đã có mật khẩu?{" "}
          <Link href="/sinh-vien/dang-nhap">
            Đăng nhập ngay
          </Link>
        </>
      }
    >
      <h2 className="auth-heading">ĐẶT LẠI MẬT KHẨU</h2>

      {checking ? (
        <p style={{ textAlign: "center" }}>
          Đang xác thực liên kết...
        </p>
      ) : !validSession ? (
        <div>
          <p
            className="auth-error"
            style={{
              textAlign: "center",
              lineHeight: 1.6,
            }}
          >
            {error ||
              "Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng thực hiện yêu cầu quên mật khẩu lại."}
          </p>

          <Link
            href="/sinh-vien/dang-nhap"
            className="auth-forgot"
          >
            ← Quay lại đăng nhập
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleUpdatePassword}
          className="auth-form"
        >
          <label>Mật khẩu mới</label>

          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu mới"
            autoComplete="new-password"
          />

          <label>Xác nhận mật khẩu mới</label>

          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Nhập lại mật khẩu mới"
            autoComplete="new-password"
          />

          {error && (
            <p className="auth-error">{error}</p>
          )}

          {message && (
            <p
              style={{
                color: "#15803d",
                marginBottom: 15,
                lineHeight: 1.6,
              }}
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="auth-submit"
          >
            {loading
              ? "ĐANG CẬP NHẬT..."
              : "ĐỔI MẬT KHẨU"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
