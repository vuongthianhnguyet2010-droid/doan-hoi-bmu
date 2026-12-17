
"use client";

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

  // Ẩn / hiện khu vực tạo hoạt động
  const [showCreatePanel, setShowCreatePanel] = useState(false);

  // Trạng thái xem trước PDF
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");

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
    return <main style={{ padding: 40 }}>Đang tải dữ liệu...</main>;
  }

  if (error && !token) {
    return (
      <main style={{ padding: 40 }}>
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
      <header className="admin-header">
        <div>
          <h1>QUẢN TRỊ ĐOÀN – HỘI BMU</h1>
          <p>Hệ thống quản lý giấy chứng nhận</p>
        </div>

        <button onClick={handleLogout} style={buttonStyle}>
          Đăng xuất
        </button>
      </header>

      {/* NÚT MỞ KHU VỰC TẠO HOẠT ĐỘNG */}

      <section className="create-action">
        {!showCreatePanel ? (
          <div className="create-action-content">
            <div>
              <h2>Quản lý hoạt động</h2>
              <p>
                Tạo chương trình mới và thiết lập mẫu giấy chứng nhận.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="create-main-button"
            >
              <span className="plus-icon">+</span>
              Tạo hoạt động
            </button>
          </div>
        ) : (
          <div className="create-action-content">
            <div>
              <h2>
                {editingId ? "Chỉnh sửa hoạt động" : "Tạo hoạt động mới"}
              </h2>
              <p>
                Nhập thông tin chương trình và kiểm tra mẫu giấy chứng nhận.
              </p>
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

      {/* ======================================
          FORM VÀ XEM TRƯỚC GCN
      ====================================== */}

      {showCreatePanel && (
        <section className="create-layout">
          {/* CỘT TRÁI: FORM */}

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

              {error && (
                <p className="error-message">{error}</p>
              )}

              {message && (
                <p className="success-message">{message}</p>
              )}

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

          {/* CỘT PHẢI: XEM TRƯỚC PDF */}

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

      {/* ======================================
          DANH SÁCH CHƯƠNG TRÌNH
      ====================================== */}

      <section style={sectionStyle}>
        <h2 style={{ color: "#174783", marginTop: 0 }}>
          Danh sách chương trình ({programs.length})
        </h2>

        {error && token && (
          <p style={{ color: "#dc2626" }}>{error}</p>
        )}

        {message && (
          <p style={{ color: "#15803d" }}>{message}</p>
        )}

        {programs.length === 0 ? (
          <p>Chưa có chương trình nào.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 900,
              }}
            >
              <thead>
                <tr style={{ background: "#eff6ff" }}>
                  {[
                    "Tên chương trình",
                    "Số QĐ",
                    "Ngày cấp GCN",
                    "Đơn vị",
                    "Trạng thái",
                    "Số sinh viên",
                    "Thao tác",
                  ].map((item) => (
                    <th key={item} style={cellStyle}>
                      {item}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {programs.map((program) => (
                  <tr key={program.id}>
                    <td style={cellStyle}>
                      <strong>{program.ten_chuong_trinh}</strong>
                    </td>

                    <td style={cellStyle}>
                      {program.so_quyet_dinh || "—"}
                    </td>

                    <td style={cellStyle}>
                      {program.ngay_cap_gcn || "—"}
                    </td>

                    <td style={cellStyle}>
                      {program.don_vi_to_chuc || "—"}
                    </td>

                    <td style={cellStyle}>
                      <span
                        style={{
                          ...statusStyle(program.trang_thai),
                          display: "inline-block",
                          padding: "5px 10px",
                          borderRadius: 20,
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {statusLabel(program.trang_thai)}
                      </span>
                    </td>

                    <td style={cellStyle}>
                      <strong
                        style={{
                          color: "#174783",
                          fontSize: 16,
                        }}
                      >
                        {program.so_luong_sinh_vien || 0}
                      </strong>
                      {" sinh viên"}
                    </td>

                    <td style={cellStyle}>
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          onClick={() =>
                            router.push(
                              `/admin/chuong-trinh/${program.id}`
                            )
                          }
                          style={smallButtonStyle}
                        >
                          Chi tiết
                        </button>

                        <button
                          onClick={() =>
                            router.push(
                              `/admin/chuong-trinh/${program.id}/sinh-vien`
                            )
                          }
                          style={smallButtonStyle}
                        >
                          Sinh viên
                        </button>

                        <button
                          onClick={() => handleEdit(program)}
                          style={smallButtonStyle}
                        >
                          Sửa
                        </button>

                        <button
                          onClick={() => handleDelete(program)}
                          disabled={deletingId === program.id}
                          style={{
                            ...smallButtonStyle,
                            background: "#dc2626",
                            opacity:
                              deletingId === program.id ? 0.6 : 1,
                            cursor:
                              deletingId === program.id
                                ? "not-allowed"
                                : "pointer",
                          }}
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

      {/* ======================================
          CSS RESPONSIVE
      ====================================== */}

      <style jsx>{`
        .admin-page {
          min-height: 100vh;
          background: #f3f6fb;
          padding: 24px;
          color: #1e293b;
        }

        .admin-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          background: white;
          padding: 24px;
          border-radius: 14px;
        }

        .admin-header h1 {
          color: #174783;
          margin: 0;
          font-size: 25px;
        }

        .admin-header p {
          margin-bottom: 0;
          color: #64748b;
        }

        .create-action {
          background: white;
          border-radius: 14px;
          padding: 22px 24px;
          margin-top: 24px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 3px 12px rgba(15, 23, 42, 0.035);
        }

        .create-action-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 18px;
        }

        .create-action h2 {
          color: #174783;
          font-size: 19px;
          margin: 0;
        }

        .create-action p {
          color: #64748b;
          font-size: 13px;
          margin: 7px 0 0;
          line-height: 1.5;
        }

        .create-main-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 12px 22px;
          border: none;
          border-radius: 9px;
          background: #174783;
          color: white;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 4px 10px rgba(23, 71, 131, 0.16);
          transition: background 0.2s, transform 0.2s;
        }

        .create-main-button:hover {
          background: #103765;
          transform: translateY(-1px);
        }

        .plus-icon {
          font-size: 21px;
          line-height: 1;
          font-weight: 400;
        }

        .close-create-button {
          padding: 10px 18px;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          background: white;
          color: #475569;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s;
        }

        .close-create-button:hover {
          background: #f1f5f9;
        }

        .create-layout {
          display: grid;
          grid-template-columns: minmax(320px, 0.85fr) minmax(
              0,
              1.15fr
            );
          gap: 20px;
          margin-top: 20px;
          align-items: stretch;
        }

        .form-panel,
        .preview-panel {
          background: white;
          border-radius: 14px;
          padding: 24px;
          min-width: 0;
        }

        .form-panel h2,
        .preview-panel h2 {
          color: #174783;
          margin: 0;
          font-size: 20px;
        }

        .panel-description {
          color: #64748b;
          font-size: 13px;
          line-height: 1.6;
          margin: 8px 0 22px;
        }

        .field-hint {
          display: block;
          color: #64748b;
          font-size: 12px;
          font-weight: 400;
          line-height: 1.5;
          margin-top: 7px;
        }

        .form-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 20px;
        }

        .error-message {
          color: #dc2626;
          font-size: 14px;
          margin: 12px 0;
        }

        .success-message {
          color: #15803d;
          font-size: 14px;
          margin: 12px 0;
        }

        .preview-heading {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          flex-wrap: wrap;
        }

        .preview-heading .panel-description {
          margin-bottom: 16px;
        }

        .open-pdf {
          color: #174783;
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 8px 12px;
          white-space: nowrap;
        }

        .open-pdf:hover {
          background: #eff6ff;
        }

        .preview-container {
          width: 100%;
          min-height: 560px;
          height: 620px;
          background: #e8edf4;
          border: 1px solid #dbe2ea;
          border-radius: 10px;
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
          padding: 28px;
          color: #64748b;
          width: 100%;
          min-height: 300px;
          box-sizing: border-box;
        }

        .preview-placeholder strong {
          color: #334155;
          font-size: 15px;
          margin-top: 14px;
        }

        .preview-placeholder p {
          font-size: 13px;
          line-height: 1.6;
          max-width: 330px;
          margin-bottom: 0;
        }

        .placeholder-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 58px;
          height: 68px;
          border: 2px solid #94a3b8;
          border-radius: 8px;
          color: #64748b;
          font-size: 16px;
          font-weight: 800;
        }

        .placeholder-error {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 42px;
          height: 42px;
          border-radius: 50%;
          background: #fee2e2;
          color: #dc2626;
          font-size: 24px;
          font-weight: 700;
        }

        .preview-spinner {
          width: 34px;
          height: 34px;
          border: 4px solid #dbeafe;
          border-top-color: #174783;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        .preview-note {
          color: #64748b;
          font-size: 12px;
          line-height: 1.6;
          margin: 12px 0 0;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 900px) {
          .create-layout {
            grid-template-columns: minmax(0, 1fr);
          }

          .preview-container {
            height: 600px;
          }
        }

        @media (max-width: 600px) {
          .admin-page {
            padding: 12px;
          }

          .admin-header,
          .form-panel,
          .preview-panel {
            padding: 17px;
          }

          .create-action {
            padding: 18px;
          }

          .create-action-content {
            align-items: stretch;
          }

          .create-main-button,
          .close-create-button {
            width: 100%;
          }

          .admin-header h1 {
            font-size: 20px;
          }

          .form-panel h2,
          .preview-panel h2 {
            font-size: 18px;
          }

          .preview-container {
            height: 430px;
            min-height: 350px;
          }
        }
      `}</style>
    </main>
  );
}

// ==========================================
// STYLE DÙNG CHUNG
// ==========================================

const sectionStyle: React.CSSProperties = {
  background: "white",
  padding: 24,
  borderRadius: 14,
  marginTop: 24,
};

const buttonStyle: React.CSSProperties = {
  background: "#174783",
  color: "white",
  border: "none",
  padding: "11px 18px",
  borderRadius: 8,
  cursor: "pointer",
  fontWeight: 600,
};

const smallButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  padding: "7px 12px",
  fontSize: 13,
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: 11,
  marginTop: 7,
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  boxSizing: "border-box",
  font: "inherit",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontWeight: 600,
  marginBottom: 18,
};

const cellStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #e2e8f0",
  textAlign: "left",
  verticalAlign: "top",
};
