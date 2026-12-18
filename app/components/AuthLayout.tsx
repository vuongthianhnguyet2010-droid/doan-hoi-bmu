
import Image from "next/image";
import Link from "next/link";
import { ReactNode } from "react";

type Props = {
  activeTab: "student" | "admin";
  children: ReactNode;
  footer?: ReactNode;
};

export default function AuthLayout({
  activeTab,
  children,
  footer,
}: Props) {
  return (
    <main className="auth-screen">
      <div className="auth-drum-background" />

      <div className="auth-content">
        <div className="auth-logos">
          <Image
            src="/logo-doan-hoi-bmu.png"
            alt="Đoàn Thanh niên - BMU - Hội Sinh viên"
            width={421}
            height={88}
            priority
          />
        </div>

        <section className="auth-card">
          <h1 className="auth-title">
            HỆ THỐNG QUẢN LÝ HOẠT ĐỘNG BMU
          </h1>

          <h2 className="auth-heading">ĐĂNG NHẬP</h2>

          <div className="auth-tabs">
            <Link
              href="/sinh-vien/dang-nhap"
              className={`auth-tab ${
                activeTab === "student" ? "selected" : ""
              }`}
            >
              Sinh viên
            </Link>

            <Link
              href="/admin/login"
              className={`auth-tab ${
                activeTab === "admin" ? "selected" : ""
              }`}
            >
              Quản trị viên
            </Link>
          </div>

          {children}

          {footer && (
            <div className="auth-footer">{footer}</div>
          )}
        </section>
      </div>

      <div className="auth-waves" aria-hidden="true">
        <div className="auth-wave auth-wave-light" />
        <div className="auth-wave auth-wave-red" />
        <div className="auth-wave auth-wave-dark" />
      </div>
    </main>
  );
}
