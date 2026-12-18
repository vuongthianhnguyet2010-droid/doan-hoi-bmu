
"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";

type Program = {
  id: string;
  ten_chuong_trinh: string;
  mo_ta: string | null;
  ngay_bat_dau: string | null;
  ngay_ket_thuc: string | null;
  ngay_cap_gcn: string | null;
  don_vi_to_chuc: string | null;
  so_quyet_dinh: string | null;
  trang_thai: "draft" | "published" | "closed";
  so_luong_sinh_vien: number;
};

const emptyForm = {
  ten_chuong_trinh: "",
  don_vi_to_chuc: "",
  so_quyet_dinh: "",
  ngay_cap_gcn: "",
};

function normalizeUnit(value: string | null) {
  if (!value) return "";

  const normalized = value.toLowerCase();

  if (normalized.includes("đoàn")) return "Đoàn Thanh niên";
  if (normalized.includes("hội")) return "Hội Sinh viên";

  return "";
}

export default function AdminPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [programs, setPrograms] = useState<Program[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const [showCreatePanel, setShowCreatePanel] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");

  // Tìm kiếm và lọc chương trình
  const [searchTerm, setSearchTerm] = useState("");
  const [unitFilter, setUnitFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  // ==========================================
  // KHỞI TẠO VÀ KIỂM TRA QUẢN TRỊ VIÊN
  // ==========================================

  useEffect(() => {
    async function init() {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;

      if (!accessToken) {
        router.replace("/admin/login");
        return;
      }

      try {
        const response = await fetch("/api/admin/kiem-tra", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        const result = await response.json();

        if (!response.ok) {
          setError(result.message || "Không có quyền quản trị.");
          setLoading(false);
          return;
        }

        setToken(accessToken);
        await loadPrograms(accessToken);
      } catch {
        setError("Không thể kết nối máy chủ.");
        setLoading(false);
      }
    }

    init();
  }, [router]);

  // ==========================================
  // TẢI DANH SÁCH CHƯƠNG TRÌNH
  // ==========================================

  async function loadPrograms(accessToken: string) {
    try {
      const response = await fetch("/api/admin/chuong-trinh", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Không tải được chương trình.");
      } else {
        setPrograms(result.programs || []);
        setError("");
      }
    } catch {
      setError("Không thể tải danh sách chương trình.");
    }

    setLoading(false);
  }

  // ==========================================
  // LÀM MỚI DANH SÁCH
  // ==========================================

  async function handleRefresh() {
    if (!token || refreshing) return;

    setRefreshing(true);
    await loadPrograms(token);
    setRefreshing(false);
  }

  // ==========================================
  // LỌC DANH SÁCH CHƯƠNG TRÌNH
  // ==========================================

  const filteredPrograms = programs.filter((program) => {
    const keyword = searchTerm.trim().toLowerCase();

    const matchesSearch =
      !keyword ||
      program.ten_chuong_trinh.toLowerCase().includes(keyword) ||
      (program.so_quyet_dinh || "").toLowerCase().includes(keyword);

    const matchesUnit =
      unitFilter === "all" ||
      normalizeUnit(program.don_vi_to_chuc) === unitFilter;

    return matchesSearch && matchesUnit;
  });

  // ==========================================
  // XEM TRƯỚC PDF TỰ ĐỘNG
  // ==========================================

  useEffect(() => {
    if (
      !showCreatePanel ||
      !token ||
      !form.ten_chuong_trinh.trim() ||
      !form.don_vi_to_chuc ||
      !form.ngay_cap_gcn
    ) {
      setPreviewUrl(null);
      setPreviewLoading(false);
      setPreviewError("");
      return;
    }

    const controller = new AbortController();
    let currentUrl: string | null = null;
    let cancelled = false;

    setPreviewUrl(null);
    setPreviewLoading(true);
    setPreviewError("");

    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(
          "/api/admin/chuong-trinh/xem-truoc",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              ten_chuong_trinh: form.ten_chuong_trinh,
              don_vi_to_chuc: form.don_vi_to_chuc,
              so_quyet_dinh: form.so_quyet_dinh,
              ngay_cap_gcn: form.ngay_cap_gcn,
            }),
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          const result = await response.json().catch(() => ({}));

          throw new Error(
            result.message || "Không thể tạo bản xem trước."
          );
        }

        const blob = await response.blob();

        if (cancelled) return;

        currentUrl = URL.createObjectURL(blob);
        setPreviewUrl(currentUrl);
        setPreviewLoading(false);
      } catch (err) {
        if (cancelled) return;

        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        setPreviewError(
          err instanceof Error
            ? err.message
            : "Không thể tải bản xem trước PDF."
        );

        setPreviewLoading(false);
      }
    }, 600);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timeout);

      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [
    showCreatePanel,
    token,
    form.ten_chuong_trinh,
    form.don_vi_to_chuc,
    form.so_quyet_dinh,
    form.ngay_cap_gcn,
  ]);

  // ==========================================
  // ĐĂNG XUẤT
  // ==========================================

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  }

  // ==========================================
  // MỞ KHU VỰC TẠO HOẠT ĐỘNG
  // ==========================================

  function handleOpenCreate() {
    setShowCreatePanel(true);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==========================================
  // ĐÓNG KHU VỰC TẠO HOẠT ĐỘNG
  // ==========================================

  function handleCloseCreate() {
    setShowCreatePanel(false);
    setPreviewUrl(null);
    setPreviewError("");
    setPreviewLoading(false);
  }

  // ==========================================
  // CHỈNH SỬA CHƯƠNG TRÌNH
  // ==========================================

  function handleEdit(program: Program) {
    setEditingId(program.id);
    setShowCreatePanel(true);

    setForm({
      ten_chuong_trinh: program.ten_chuong_trinh || "",
      don_vi_to_chuc: normalizeUnit(program.don_vi_to_chuc),
      so_quyet_dinh: program.so_quyet_dinh || "",
      ngay_cap_gcn: program.ngay_cap_gcn || "",
    });

    setMessage("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==========================================
  // ĐẶT LẠI FORM
  // ==========================================

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setPreviewUrl(null);
    setPreviewError("");
  }

  // ==========================================
  // THÊM / CẬP NHẬT CHƯƠNG TRÌNH
  // ==========================================

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.ten_chuong_trinh.trim()) {
      setError("Vui lòng nhập tên chương trình.");
      return;
    }

    if (!form.don_vi_to_chuc) {
      setError("Vui lòng chọn đơn vị tổ chức.");
      return;
    }

    if (!form.ngay_cap_gcn) {
      setError("Vui lòng chọn ngày cấp giấy chứng nhận.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/chuong-trinh", {
        method: editingId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          editingId
            ? { id: editingId, ...form }
            : form
        ),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Không lưu được chương trình.");
        return;
      }

      setMessage(
        editingId
          ? "Đã cập nhật chương trình thành công."
          : "Đã thêm chương trình thành công."
      );

      resetForm();
      setShowCreatePanel(false);

      await loadPrograms(token);
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // XÓA CHƯƠNG TRÌNH
  // ==========================================

  async function handleDelete(program: Program) {
    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn xóa chương trình "${program.ten_chuong_trinh}" không?\n\n` +
        "Các dữ liệu sinh viên tham gia và giấy chứng nhận liên quan đến chương trình cũng sẽ được xóa.\n\n" +
        "Thao tác này không thể hoàn tác!"
    );

    if (!confirmed) return;

    setDeletingId(program.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/chuong-trinh?id=${encodeURIComponent(program.id)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Không thể xóa chương trình.");
        return;
      }

      if (editingId === program.id) {
        resetForm();
        setShowCreatePanel(false);
      }

      setMessage("Đã xóa chương trình thành công.");
      await loadPrograms(token);
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setDeletingId(null);
    }
  }

  // ==========================================
  // TRẠNG THÁI CHƯƠNG TRÌNH
  // ==========================================

  function statusLabel(status: string) {
    if (status === "published") return "Đã xuất bản";
    if (status === "closed") return "Đã đóng";
    return "Bản nháp";
  }

  function statusStyle(status: string): React.CSSProperties {
    if (status === "published") {
      return { color: "#15803d", background: "#dcfce7" };
    }

    if (status === "closed") {
      return { color: "#b91c1c", background: "#fee2e2" };
    }

    return { color: "#92400e", background: "#fef3c7" };
  }

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return <main style={{ padding: 32 }}>Đang tải dữ liệu...</main>;
  }

  if (error && !token) {
    return (
      <main style={{ padding: 32, fontFamily: "Arial, Helvetica, sans-serif" }}>
        <h2>Không thể truy cập</h2>
        <p>{error}</p>
        <button onClick={handleLogout} style={buttonStyle}>
          Đăng xuất
        </button>
      </main>
    );
  }

  // ==========================================
  // GIAO DIỆN
  // ==========================================

  return (
    <main className="admin-page">
      {/* HEADER */}

      <header className="admin-header">
        <div className="header-logos">
          <Image
            src="/logo-doan-hoi-bmu.png"
            alt="Đoàn Thanh niên, BMU và Hội Sinh viên"
            width={421}
            height={88}
            priority
          />
        </div>

        <div className="header-title">
          <h1>HỆ THỐNG QUẢN LÝ HOẠT ĐỘNG</h1>
          <p>TRƯỜNG ĐẠI HỌC Y DƯỢC BUÔN MA THUỘT</p>
        </div>

        <button onClick={handleLogout} className="logout-button">
          ĐĂNG XUẤT
        </button>
      </header>

      <div className="admin-container">
        {/* THANH TIÊU ĐỀ DANH SÁCH */}

        <section className="create-action">
          {!showCreatePanel ? (
            <div className="create-action-content">
              <div className="section-heading">
                <div className="heading-icon">▤</div>
                <div>
                  <h2>Danh sách chương trình</h2>
                  <p>
                    Quản lý và theo dõi các chương trình, hoạt động của Đoàn - Hội
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenCreate}
                className="create-main-button"
              >
                + Tạo hoạt động
              </button>
            </div>
          ) : (
            <div className="create-action-content">
              <div className="section-heading">
                <div className="heading-icon">▤</div>
                <div>
                  <h2>
                    {editingId ? "Chỉnh sửa hoạt động" : "Tạo hoạt động mới"}
                  </h2>
                  <p>
                    Nhập thông tin chương trình và kiểm tra mẫu giấy chứng nhận.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseCreate}
                className="close-create-button"
              >
                Đóng
              </button>
            </div>
          )}
        </section>

        {/* TÌM KIẾM - LỌC - LÀM MỚI */}

        {!showCreatePanel && (
          <section className="toolbar">
            <div className="search-box">
              <span className="toolbar-icon">🔍</span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm chương trình..."
                aria-label="Tìm kiếm chương trình"
              />
            </div>

            <div className="filter-box">
              <span className="toolbar-icon">👥</span>
              <select
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                aria-label="Lọc theo đơn vị"
              >
                <option value="all">Tất cả đơn vị</option>
                <option value="Đoàn Thanh niên">Đoàn Thanh niên</option>
                <option value="Hội Sinh viên">Hội Sinh viên</option>
              </select>
            </div>

            <button
              type="button"
              className="refresh-button"
              onClick={handleRefresh}
              disabled={refreshing}
            >
              <span className={refreshing ? "refresh-icon spinning" : "refresh-icon"}>
                ⟳
              </span>
              {refreshing ? "Đang tải..." : "Làm mới"}
            </button>
          </section>
        )}

        {/* FORM VÀ XEM TRƯỚC GCN */}

        {showCreatePanel && (
          <section className="create-layout">
            <div className="form-panel">
              <h2>
                {editingId
                  ? "Chỉnh sửa chương trình"
                  : "Thêm chương trình mới"}
              </h2>

              <p className="panel-description">
                Nhập thông tin chương trình. Mẫu giấy chứng nhận sẽ tự động
                cập nhật ở khung xem trước.
              </p>

              <form onSubmit={handleSubmit}>
                <label style={labelStyle}>
                  Tên chương trình *
                  <input
                    style={inputStyle}
                    value={form.ten_chuong_trinh}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        ten_chuong_trinh: e.target.value,
                      })
                    }
                    placeholder="Nhập tên chương trình"
                    required
                  />
                </label>

                <label style={labelStyle}>
                  Đơn vị tổ chức *
                  <select
                    style={inputStyle}
                    value={form.don_vi_to_chuc}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        don_vi_to_chuc: e.target.value,
                      })
                    }
                    required
                  >
                    <option value="">-- Chọn đơn vị tổ chức --</option>
                    <option value="Đoàn Thanh niên">
                      Đoàn Thanh niên
                    </option>
                    <option value="Hội Sinh viên">
                      Hội Sinh viên
                    </option>
                  </select>
                </label>

                <label style={labelStyle}>
                  Số quyết định
                  <input
                    style={inputStyle}
                    value={form.so_quyet_dinh}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        so_quyet_dinh: e.target.value,
                      })
                    }
                    placeholder="Nhập số quyết định (có thể để trống)"
                  />
                </label>

                <label style={labelStyle}>
                  Ngày cấp giấy chứng nhận *
                  <input
                    type="date"
                    style={inputStyle}
                    value={form.ngay_cap_gcn}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        ngay_cap_gcn: e.target.value,
                      })
                    }
                    required
                  />
                  <span className="field-hint">
                    Ngày này được sử dụng chung cho giấy chứng nhận của
                    tất cả sinh viên trong chương trình.
                  </span>
                </label>

                {error && <p className="error-message">{error}</p>}
                {message && <p className="success-message">{message}</p>}

                <div className="form-actions">
                  <button
                    type="submit"
                    disabled={saving}
                    style={{
                      ...buttonStyle,
                      opacity: saving ? 0.65 : 1,
                      cursor: saving ? "not-allowed" : "pointer",
                    }}
                  >
                    {saving
                      ? "Đang lưu..."
                      : editingId
                        ? "Lưu thay đổi"
                        : "Thêm chương trình"}
                  </button>

                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        setShowCreatePanel(false);
                      }}
                      style={{
                        ...buttonStyle,
                        background: "#64748b",
                      }}
                    >
                      Hủy chỉnh sửa
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* XEM TRƯỚC PDF */}

            <div className="preview-panel">
              <div className="preview-heading">
                <div>
                  <h2>Xem trước giấy chứng nhận</h2>
                  <p className="panel-description">
                    {form.don_vi_to_chuc
                      ? `Mẫu ${form.don_vi_to_chuc}`
                      : "Chọn đơn vị tổ chức để xem mẫu tương ứng"}
                  </p>
                </div>

                {previewUrl && (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="open-pdf"
                  >
                    Mở PDF
                  </a>
                )}
              </div>

              <div className="preview-container">
                {!form.ten_chuong_trinh.trim() ||
                !form.don_vi_to_chuc ||
                !form.ngay_cap_gcn ? (
                  <div className="preview-placeholder">
                    <div className="placeholder-icon">PDF</div>
                    <strong>Chưa có bản xem trước</strong>
                    <p>
                      Nhập tên chương trình, chọn đơn vị tổ chức và ngày
                      cấp để tạo bản xem trước giấy chứng nhận.
                    </p>
                  </div>
                ) : previewLoading ? (
                  <div className="preview-placeholder">
                    <div className="preview-spinner" />
                    <strong>Đang tạo giấy chứng nhận...</strong>
                    <p>Vui lòng chờ trong giây lát.</p>
                  </div>
                ) : previewError ? (
                  <div className="preview-placeholder">
                    <div className="placeholder-error">!</div>
                    <strong>Không thể tạo bản xem trước</strong>
                    <p>{previewError}</p>
                  </div>
                ) : previewUrl ? (
                  <iframe
                    key={previewUrl}
                    src={previewUrl}
                    title="Xem trước giấy chứng nhận"
                    className="pdf-frame"
                  />
                ) : (
                  <div className="preview-placeholder">
                    Đang chuẩn bị bản xem trước...
                  </div>
                )}
              </div>

              <p className="preview-note">
                Bản xem trước sử dụng mẫu PDF thực tế. Tên sinh viên và
                lớp đang được hiển thị bằng dữ liệu minh họa.
              </p>
            </div>
          </section>
        )}

        {/* THÔNG BÁO */}

        {error && token && <p className="page-error">{error}</p>}
        {message && <p className="page-success">{message}</p>}

        {/* DANH SÁCH CHƯƠNG TRÌNH */}

        <section className="program-list">
          {filteredPrograms.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">▤</div>
              <h3>
                {programs.length === 0
                  ? "Chưa có chương trình nào"
                  : "Không tìm thấy chương trình phù hợp"}
              </h3>
              <p>
                {programs.length === 0
                  ? "Các chương trình được tạo sẽ hiển thị tại đây."
                  : "Thử thay đổi từ khóa tìm kiếm hoặc đơn vị lọc."}
              </p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="program-table">
                <thead>
                  <tr>
                    {[
                      "Tên chương trình",
                      "Số QĐ",
                      "Ngày cấp GCN",
                      "Đơn vị",
                      "Trạng thái",
                      "Số sinh viên",
                      "Thao tác",
                    ].map((item) => (
                      <th key={item}>{item}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {filteredPrograms.map((program) => (
                    <tr key={program.id}>
                      <td>
                        <strong>{program.ten_chuong_trinh}</strong>
                      </td>

                      <td>{program.so_quyet_dinh || "—"}</td>

                      <td>{program.ngay_cap_gcn || "—"}</td>

                      <td>{program.don_vi_to_chuc || "—"}</td>

                      <td>
                        <span
                          style={{
                            ...statusStyle(program.trang_thai),
                            display: "inline-block",
                            padding: "4px 9px",
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {statusLabel(program.trang_thai)}
                        </span>
                      </td>

                      <td>
                        <strong className="student-count">
                          {program.so_luong_sinh_vien || 0}
                        </strong>
                        {" sinh viên"}
                      </td>

                      <td>
                        <div className="table-actions">
                          <button
                            onClick={() =>
                              router.push(
                                `/admin/chuong-trinh/${program.id}`
                              )
                            }
                            className="action-detail"
                          >
                            Chi tiết
                          </button>

                          <button
                            onClick={() =>
                              router.push(
                                `/admin/chuong-trinh/${program.id}/sinh-vien`
                              )
                            }
                            className="action-student"
                          >
                            Sinh viên
                          </button>

                          <button
                            onClick={() => handleEdit(program)}
                            className="action-edit"
                          >
                            Sửa
                          </button>

                          <button
                            onClick={() => handleDelete(program)}
                            disabled={deletingId === program.id}
                            className="action-delete"
                          >
                            {deletingId === program.id
                              ? "Đang xóa..."
                              : "Xóa"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* CSS GIAO DIỆN */}

      <style jsx>{`
        /* ==========================================
           FONT CHỮ TOÀN BỘ TRANG QUẢN TRỊ
        ========================================== */

        .admin-page,
        .admin-page :global(*) {
          font-family: Arial, Helvetica, sans-serif !important;
        }
        .admin-header h1 {
  font-family: Arial, Helvetica, sans-serif !important;
  font-weight: 700 !important;
  font-style: normal !important;
  letter-spacing: 0 !important;
  text-transform: uppercase;
}

        .admin-page {
          min-height: 100vh;
          background-color: #fffafa;
          background-image: url("/trong-dong-bg.webp");
          background-position: center top;
          background-size: cover;
          background-attachment: fixed;
          color: #242424;
          padding-bottom: 32px;
          font-size: 14px;
        }

        .admin-header {
          min-height: 112px;
          width: 100%;
          display: grid;
          grid-template-columns: minmax(240px, 1fr) minmax(350px, 1.6fr) minmax(145px, 1fr);
          align-items: center;
          gap: 16px;
          padding: 12px 20px;
          background: rgba(255, 255, 255, 0.97);
          border-bottom: 1px solid #eadcdd;
        }

        .header-logos {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          min-width: 0;
        }

        .header-logos img {
          display: block;
          width: 100%;
          max-width: 360px;
          height: auto;
          object-fit: contain;
        }

        .header-title {
          text-align: center;
          min-width: 0;
        }

        .header-title h1 {
          color: #111;
          font-size: clamp(18px, 1.8vw, 27px);
          font-weight: 800;
          line-height: 1.2;
          margin: 0;
        }

        .header-title p {
          color: #bd3038;
          font-size: clamp(12px, 1.2vw, 18px);
          font-weight: 700;
          line-height: 1.3;
          margin: 6px 0 0;
        }

        .logout-button {
          justify-self: end;
          min-width: 145px;
          min-height: 48px;
          padding: 9px 18px;
          border: 1px solid #a91f2a;
          border-radius: 13px;
          background: #fff8f8;
          color: #a91f2a;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .logout-button:hover {
          background: #b51225;
          color: white;
        }

        .admin-container {
          width: calc(100% - 40px);
          max-width: 1320px;
          margin: 32px auto 0;
        }

        .create-action {
          background: rgba(255, 255, 255, 0.96);
          border-radius: 18px;
          padding: 13px 17px;
          margin-bottom: 20px;
          box-shadow: 0 4px 15px rgba(90, 25, 25, 0.045);
        }

        .create-action-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }

        .section-heading {
          display: flex;
          align-items: center;
          gap: 11px;
        }

        .heading-icon {
          width: 46px;
          height: 46px;
          flex: 0 0 46px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: #fff0f1;
          color: #171717;
          font-size: 27px;
        }

        .create-action h2 {
          color: #a51e27;
          font-size: 19px;
          line-height: 1.25;
          margin: 0;
          font-weight: 700;
        }

        .create-action p {
          color: #444;
          font-size: 13px;
          font-style: italic;
          margin: 4px 0 0;
          line-height: 1.4;
        }

        .create-main-button {
          min-height: 43px;
          padding: 8px 19px;
          border: 1px solid #a91f2a;
          border-radius: 12px;
          background: #fff8f8;
          color: #a51e27;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .close-create-button {
          min-height: 43px;
          padding: 8px 19px;
          border: 1px solid #a91f2a;
          border-radius: 12px;
          background: #fff8f8;
          color: #a51e27;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .create-main-button:hover,
        .close-create-button:hover {
          background: #b51225;
          color: white;
        }

        .toolbar {
          display: grid;
          grid-template-columns: minmax(240px, 1.35fr) minmax(210px, 0.9fr) minmax(135px, 0.55fr);
          gap: 20px;
          align-items: center;
          margin-bottom: 25px;
        }

        .search-box,
        .filter-box,
        .refresh-button {
          height: 58px;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0 15px;
          border: 1px solid #b96b70;
          border-radius: 16px;
          background: rgba(255, 255, 255, 0.96);
          box-shadow: 0 2px 8px rgba(90, 25, 25, 0.025);
        }

        .toolbar-icon {
          flex: 0 0 auto;
          font-size: 23px;
          line-height: 1;
        }

        .search-box input,
        .filter-box select {
          width: 100%;
          min-width: 0;
          height: 100%;
          border: 0;
          outline: none;
          background: transparent;
          color: #444;
          font-size: 15px;
        }

        .search-box input::placeholder {
          color: #777;
          opacity: 1;
        }

        .filter-box select {
          cursor: pointer;
        }

        .refresh-button {
          justify-content: center;
          color: #666;
          font-size: 15px;
          cursor: pointer;
          white-space: nowrap;
          transition: all 0.2s ease;
        }

        .refresh-button:hover {
          background: #fff0f1;
          color: #a51e27;
        }

        .refresh-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .refresh-icon {
          color: #b96b52;
          font-size: 29px;
          line-height: 1;
        }

        .spinning {
          animation: spin 0.8s linear infinite;
        }

        .program-list {
          min-height: 400px;
          padding: 22px;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.98);
          box-shadow: 0 4px 18px rgba(90, 25, 25, 0.035);
        }

        .empty-state {
          min-height: 350px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          color: #777;
        }

        .empty-icon {
          width: 62px;
          height: 62px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: #fff0f1;
          color: #b51225;
          font-size: 34px;
          margin-bottom: 12px;
        }

        .empty-state h3 {
          color: #8f0d1d;
          font-size: 18px;
          margin: 0 0 7px;
        }

        .empty-state p {
          color: #777;
          font-size: 13px;
          margin: 0;
        }

        .table-wrapper {
          width: 100%;
          overflow-x: auto;
        }

        .program-table {
          width: 100%;
          min-width: 900px;
          border-collapse: collapse;
          background: white;
        }

        .program-table th {
          padding: 12px 10px;
          color: #8f0d1d;
          background: #fff0f1;
          border-bottom: 1px solid #eadcdd;
          text-align: left;
          font-size: 13px;
          white-space: nowrap;
        }

        .program-table td {
          padding: 12px 10px;
          border-bottom: 1px solid #f0e3e4;
          text-align: left;
          vertical-align: top;
          font-size: 13px;
        }

        .program-table tbody tr:hover {
          background: #fffafa;
        }

        .student-count {
          color: #a51e27;
          font-size: 15px;
        }

        .table-actions {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        .table-actions button {
          padding: 6px 9px;
          border: 0;
          border-radius: 7px;
          color: white;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }

        .action-detail {
          background: #64748b;
        }

        .action-student {
          background: #2563a6;
        }

        .action-edit {
          background: #b7791f;
        }

        .action-delete {
          background: #dc2626;
        }

        .table-actions button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .page-error {
          padding: 10px 13px;
          margin: 0 0 14px;
          border-radius: 9px;
          background: #fff0f0;
          color: #dc2626;
          font-size: 13px;
        }

        .page-success {
          padding: 10px 13px;
          margin: 0 0 14px;
          border-radius: 9px;
          background: #f0fdf4;
          color: #15803d;
          font-size: 13px;
        }

        /* FORM VÀ XEM TRƯỚC */

        .create-layout {
          display: grid;
          grid-template-columns: minmax(300px, 0.85fr) minmax(0, 1.15fr);
          gap: 16px;
          margin: 0 0 20px;
          align-items: stretch;
        }

        .form-panel,
        .preview-panel {
          background: white;
          border: 1px solid #eadcdd;
          border-radius: 15px;
          padding: 19px;
          min-width: 0;
        }

        .form-panel h2,
        .preview-panel h2 {
          color: #8f0d1d;
          margin: 0;
          font-size: 17px;
        }

        .panel-description {
          color: #64748b;
          font-size: 12px;
          line-height: 1.6;
          margin: 7px 0 17px;
        }

        .field-hint {
          display: block;
          color: #64748b;
          font-size: 11px;
          font-weight: 400;
          line-height: 1.5;
          margin-top: 6px;
        }

        .form-actions {
          display: flex;
          gap: 9px;
          flex-wrap: wrap;
          margin-top: 17px;
        }

        .error-message {
          color: #dc2626;
          font-size: 13px;
          margin: 10px 0;
        }

        .success-message {
          color: #15803d;
          font-size: 13px;
          margin: 10px 0;
        }

        .preview-heading {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 10px;
          flex-wrap: wrap;
        }

        .preview-heading .panel-description {
          margin-bottom: 13px;
        }

        .open-pdf {
          color: #8f0d1d;
          font-size: 12px;
          font-weight: 600;
          text-decoration: none;
          border: 1px solid #eadcdd;
          border-radius: 7px;
          padding: 7px 10px;
          white-space: nowrap;
        }

        .open-pdf:hover {
          background: #fff0f1;
        }

        .preview-container {
          width: 100%;
          min-height: 460px;
          height: 500px;
          background: #f8eeee;
          border: 1px solid #eadcdd;
          border-radius: 9px;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pdf-frame {
          display: block;
          width: 100%;
          height: 100%;
          border: 0;
          background: white;
        }

        .preview-placeholder {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 22px;
          color: #64748b;
          width: 100%;
          min-height: 280px;
          box-sizing: border-box;
        }

        .preview-placeholder strong {
          color: #334155;
          font-size: 14px;
          margin-top: 12px;
        }

        .preview-placeholder p {
          font-size: 12px;
          line-height: 1.6;
          max-width: 310px;
          margin-bottom: 0;
        }

        .placeholder-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 50px;
          height: 58px;
          border: 2px solid #94a3b8;
          border-radius: 7px;
          color: #64748b;
          font-size: 14px;
          font-weight: 800;
        }

        .placeholder-error {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: #fee2e2;
          color: #dc2626;
          font-size: 21px;
          font-weight: 700;
        }

        .preview-spinner {
          width: 30px;
          height: 30px;
          border: 4px solid #f5dfe1;
          border-top-color: #b51225;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        .preview-note {
          color: #64748b;
          font-size: 11px;
          line-height: 1.6;
          margin: 10px 0 0;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 260px) {
          .admin-header {
            grid-template-columns: 1fr 1.5fr;
          }

          .logout-button {
            grid-column: 1 / -1;
            justify-self: end;
            min-height: 44px;
          }

          .toolbar {
            gap: 13px;
          }

          .create-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }

        @media (max-width: 350px) {
          .admin-header {
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding: 13px;
          }

          .header-logos {
            width: 100%;
            justify-content: center;
          }

          .header-logos img {
            width: 100%;
            max-width: 300px;
          }

          .header-title h1 {
            font-size: 18px;
          }

          .header-title p {
            font-size: 12px;
          }

          .logout-button {
            width: 100%;
            min-height: 42px;
            font-size: 14px;
          }

          .admin-container {
            width: calc(100% - 24px);
            margin-top: 17px;
          }

          .create-action {
            padding: 13px;
            border-radius: 15px;
            margin-bottom: 15px;
          }

          .create-action-content {
            align-items: stretch;
          }

          .section-heading {
            align-items: flex-start;
          }

          .heading-icon {
            width: 40px;
            height: 40px;
            flex-basis: 40px;
            font-size: 24px;
          }

          .create-action h2 {
            font-size: 17px;
          }

          .create-action p {
            font-size: 12px;
          }

          .create-main-button,
          .close-create-button {
            width: 100%;
            min-height: 42px;
            font-size: 14px;
            border-radius: 11px;
          }

          .toolbar {
            grid-template-columns: 1fr;
            gap: 10px;
            margin-bottom: 16px;
          }

          .search-box,
          .filter-box,
          .refresh-button {
            height: 47px;
            border-radius: 12px;
            padding: 0 12px;
          }

          .toolbar-icon {
            font-size: 20px;
          }

          .search-box input,
          .filter-box select,
          .refresh-button {
            font-size: 13px;
          }

          .refresh-icon {
            font-size: 25px;
          }

          .program-list {
            min-height: 300px;
            padding: 10px;
            border-radius: 15px;
          }

          .empty-state {
            min-height: 270px;
            padding: 12px;
          }

          .empty-state h3 {
            font-size: 15px;
          }

          .empty-state p {
            font-size: 12px;
          }

          .form-panel,
          .preview-panel {
            padding: 14px;
          }

          .form-panel h2,
          .preview-panel h2 {
            font-size: 16px;
          }

          .preview-container {
            height: 400px;
            min-height: 320px;
          }
        }
      `}</style>
    </main>
  );
}

// ==========================================
// STYLE DÙNG CHUNG
// ==========================================

const buttonStyle: React.CSSProperties = {
  background: "#b51225",
  color: "white",
  border: "none",
  padding: "9px 15px",
  borderRadius: 7,
  cursor: "pointer",
  fontWeight: 600,
  fontFamily: "Arial, Helvetica, sans-serif",
  fontSize: 13,
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: 9,
  marginTop: 6,
  border: "1px solid #eadcdd",
  borderRadius: 7,
  boxSizing: "border-box",
  font: "13px Arial, Helvetica, sans-serif",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontWeight: 600,
  fontSize: 13,
  marginBottom: 15,
  fontFamily: "Arial, Helvetica, sans-serif",
};
