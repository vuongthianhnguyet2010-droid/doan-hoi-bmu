
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";

type Student = {
  id: string;
  mssv: string;
  ho_ten: string;
  lop: string | null;
  email: string | null;
};

type Certificate = {
  id: string;
  so_chung_nhan: string | null;
  file_url: string | null;
  trang_thai: string | null;
  ngay_phat_hanh: string | null;
};

type Program = {
  id: string;
  program_id: string;
  ngay_tham_gia: string | null;
  program: {
    ten_chuong_trinh: string;
    mo_ta: string | null;
    ngay_bat_dau: string | null;
    ngay_ket_thuc: string | null;
    don_vi_to_chuc: string | null;
  } | null;
  certificate: Certificate | null;
  trang_thai_gcn: string;
};

const FONT = "Arial, Helvetica, sans-serif";

export default function StudentPage() {
  const router = useRouter();

  const [student, setStudent] = useState<Student | null>(null);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewingId, setViewingId] = useState("");
  const [certificateUrl, setCertificateUrl] = useState("");
const [certificateImageUrl, setCertificateImageUrl] = useState("");
const [certificateTitle, setCertificateTitle] = useState("");
const [certificateOpen, setCertificateOpen] = useState(false);
const [savingCertificate, setSavingCertificate] = useState(false);
const [certificateImageBlob, setCertificateImageBlob] = useState<Blob | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editClass, setEditClass] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [editMessage, setEditMessage] = useState("");

  const [pwOpen, setPwOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMessage, setPwMessage] = useState("");

  useEffect(() => {
    async function loadData() {
      const { data, error: sessionError } = await supabase.auth.getSession();

console.log("========== KIỂM TRA SESSION ==========");
console.log("Session:", data.session);
console.log("Session error:", sessionError);
console.log("Access token:", data.session?.access_token ? "CÓ" : "KHÔNG CÓ");

const token = data.session?.access_token;

      if (!token) {
        router.replace("/sinh-vien/dang-nhap");
        return;
      }

      try {
        const [studentResponse, programResponse] = await Promise.all([
          fetch("/api/sinh-vien/thong-tin", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch("/api/sinh-vien/chuong-trinh", {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const studentResult = await studentResponse.json();
        const programResult = await programResponse.json();

        if (!studentResponse.ok) {
          setError(studentResult.message || "Không tải được hồ sơ sinh viên.");
          return;
        }

        if (!programResponse.ok) {
          setError(
            programResult.message || "Không tải được danh sách chương trình."
          );
          return;
        }

        setStudent(studentResult.student);
        setPrograms(programResult.programs || []);
      } catch {
        setError("Không thể kết nối máy chủ.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [router]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/sinh-vien/dang-nhap");
  }

  function openEditProfile() {
    if (!student) return;

    setEditName(student.ho_ten);
    setEditClass(student.lop || "");
    setEditMessage("");
    setEditOpen(true);
  }

  async function handleUpdateProfile() {
    if (!editName.trim()) {
      setEditMessage("Họ và tên không được để trống.");
      return;
    }

    setEditLoading(true);
    setEditMessage("");

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;

      if (!token) {
        router.replace("/sinh-vien/dang-nhap");
        return;
      }

      const response = await fetch("/api/sinh-vien/cap-nhat-thong-tin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ho_ten: editName.trim(),
          lop: editClass.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setEditMessage(result.message || "Cập nhật thất bại.");
        return;
      }

      setStudent((prev) =>
        prev
          ? {
              ...prev,
              ho_ten: editName.trim(),
              lop: editClass.trim() || null,
            }
          : prev
      );

      setEditOpen(false);
      alert(result.message || "Cập nhật thông tin thành công.");
    } catch {
      setEditMessage("Không thể kết nối máy chủ.");
    } finally {
      setEditLoading(false);
    }
  }

  function openChangePassword() {
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPwMessage("");
    setPwOpen(true);
  }

  async function handleChangePassword() {
    if (!oldPassword || !newPassword || !confirmPassword) {
      setPwMessage("Vui lòng nhập đầy đủ thông tin.");
      return;
    }

    if (newPassword.length < 8) {
      setPwMessage("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwMessage("Mật khẩu xác nhận không khớp.");
      return;
    }

    if (oldPassword === newPassword) {
      setPwMessage("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    setPwLoading(true);
    setPwMessage("");

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;

      if (!token) {
        router.replace("/sinh-vien/dang-nhap");
        return;
      }

      const response = await fetch("/api/sinh-vien/doi-mat-khau", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mat_khau_cu: oldPassword,
          mat_khau_moi: newPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setPwMessage(result.message || "Đổi mật khẩu thất bại.");
        return;
      }

      setPwOpen(false);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");

      alert(result.message || "Đổi mật khẩu thành công.");
    } catch {
      setPwMessage("Không thể kết nối máy chủ.");
    } finally {
      setPwLoading(false);
    }
  }

  
async function handleViewCertificate(participantId: string) {
  if (viewingId) return;

  setViewingId(participantId);

  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    console.log("SESSION CHECK:", {
  hasSession: !!data.session,
  hasToken: !!data.session?.access_token,
  userId: data.session?.user?.id,
});

    if (!token) {
      router.replace("/sinh-vien/dang-nhap");
      return;
    }

    const response = await fetch(
      `/api/sinh-vien/chuong-trinh/${participantId}/giay-chung-nhan`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(
        result?.message || "Không thể tải giấy chứng nhận."
      );
    }

    const imageData = await response.arrayBuffer();

    if (!imageData.byteLength) {
      throw new Error("Ảnh giấy chứng nhận không có dữ liệu.");
    }

    const blob = new Blob([imageData], {
      type: "image/png",
    });

    const objectUrl = URL.createObjectURL(blob);

    const selectedProgram = programs.find(
      (item) => item.id === participantId
    );

    setCertificateTitle(
      selectedProgram?.program?.ten_chuong_trinh ||
        "Giấy chứng nhận"
    );

    setCertificateImageBlob(blob);
    setCertificateUrl(objectUrl);

    const isMobile = /Android|iPhone|iPad|iPod/i.test(
      navigator.userAgent
    );

    if (isMobile) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          if (typeof reader.result === "string") {
            resolve(reader.result);
          } else {
            reject(new Error("Không thể xử lý ảnh GCN."));
          }
        };

        reader.onerror = () => {
          reject(new Error("Không thể đọc ảnh GCN."));
        };

        reader.readAsDataURL(blob);
      });

      setCertificateImageUrl(dataUrl);
    } else {
      // Máy tính giữ nguyên cách hiển thị Blob URL.
      setCertificateImageUrl(objectUrl);
    }

    setCertificateOpen(true);
  } catch (error) {
    console.error("Lỗi xem GCN:", error);

    alert(
      error instanceof Error
        ? error.message
        : "Không thể xem giấy chứng nhận."
    );
  } finally {
    setViewingId("");
  }
}


async function handleSaveCertificateImage() {
  if (!certificateImageBlob || savingCertificate) return;

  setSavingCertificate(true);

  try {
    const safeName = certificateTitle
      .replace(/[\\/:*?"<>|]/g, "")
      .trim()
      .replace(/\s+/g, "-");

    const file = new File(
      [certificateImageBlob],
      `GCN-${safeName || "sinh-vien"}.png`,
      { type: "image/png" }
    );

    const isMobile = /Android|iPhone|iPad|iPod/i.test(
      navigator.userAgent
    );

    if (isMobile) {
      if (
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: certificateTitle,
        });
        return;
      }

      alert(
        "Trình duyệt chưa hỗ trợ chia sẻ ảnh. Vui lòng mở website bằng Chrome trên Android hoặc Safari trên iPhone."
      );
      return;
    }

    // GIỮ NGUYÊN CHỨC NĂNG TẢI ẢNH TRÊN MÁY TÍNH.
    const objectUrl = URL.createObjectURL(certificateImageBlob);
    const link = document.createElement("a");

    link.href = objectUrl;
    link.download = file.name;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return;
    }

    console.error("Lỗi lưu GCN:", error);

    alert(
      error instanceof Error
        ? error.message
        : "Không thể lưu ảnh giấy chứng nhận."
    );
  } finally {
    setSavingCertificate(false);
  }
}


function closeCertificate() {
  if (certificateUrl.startsWith("blob:")) {
    URL.revokeObjectURL(certificateUrl);
  }

  setCertificateImageBlob(null);
  setCertificateImageUrl("");
  setCertificateUrl("");
  setCertificateOpen(false);
}


  const filteredPrograms = programs.filter((item) =>
    item.program?.ten_chuong_trinh
      ?.toLowerCase()
      .includes(searchTerm.trim().toLowerCase())
  );

  if (loading) {
    return (
      <main className="student-loading">
        <div className="loading-spinner" />
        <p>Đang tải thông tin sinh viên...</p>
      </main>
    );
  }

  if (error || !student) {
    return (
      <main className="student-error-page">
        <section className="student-error-card">
          <h2>Không thể truy cập</h2>
          <p>{error || "Không tìm thấy hồ sơ sinh viên."}</p>
          <button onClick={handleLogout} className="student-logout-btn">
            Đăng xuất
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="student-page">
      {/* HEADER */}
      <header className="student-header">
        <div className="student-header-logos">
          <img src="/logo-doan.png" alt="Đoàn Thanh niên" />
          <img src="/logo-bmu.png" alt="Đại học Y Dược BMU" />
          <img src="/logo-hoi-sinh-vien.png" alt="Hội Sinh viên" />
        </div>

        <div className="student-header-title">
          <h1>HỆ THỐNG QUẢN LÝ HOẠT ĐỘNG</h1>
          <p>TRƯỜNG ĐẠI HỌC Y DƯỢC BUÔN MA THUỘT</p>
        </div>

        <button onClick={handleLogout} className="student-logout-btn">
          ĐĂNG XUẤT
        </button>
      </header>

      {/* NỘI DUNG TRANG CHỦ */}
      <div className="student-container">
        <section className="student-main-card">
          <div className="student-welcome">
            <h2>
              <span className="welcome-icon">👋</span>
              Chào mừng bạn đến với hệ thống,
            </h2>
            <div className="welcome-line" />
          </div>

          {/* THÔNG TIN SINH VIÊN */}
          <div className="student-info-grid">
            <div className="student-info-card">
              <span>Họ và tên</span>
              <strong>{student.ho_ten}</strong>
            </div>

            <div className="student-info-card">
              <span>Mã số sinh viên</span>
              <strong>{student.mssv}</strong>
            </div>

            <div className="student-info-card">
              <span>Lớp</span>
              <strong>{student.lop || "Chưa cập nhật"}</strong>
            </div>
          </div>

          {/* CHỨC NĂNG */}
          <div className="student-actions">
            <button onClick={openEditProfile} className="student-action-btn">
              <span className="action-icon">👤</span>
              Thông tin sinh viên
            </button>

            <button
              onClick={openChangePassword}
              className="student-action-btn"
            >
              <span className="action-icon">🔐</span>
              Đổi mật khẩu
            </button>
          </div>

          {/* TÌM KIẾM */}
          <div className="student-search">
            <span>🔍</span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm tên chương trình..."
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Xóa tìm kiếm"
              >
                ×
              </button>
            )}
          </div>

          {/* DANH SÁCH CHƯƠNG TRÌNH */}
          <section className="student-program-section">
            <div className="student-program-heading">
              <div>
                <h2>Chương trình đã tham gia</h2>
                <p>
                  Danh sách các chương trình Đoàn – Hội bạn đã tham gia
                </p>
              </div>

              <span className="program-count">
                {filteredPrograms.length} chương trình
              </span>
            </div>

            {programs.length === 0 ? (
              <div className="student-empty">
                <div className="empty-icon">📋</div>
                <h3>Chưa có chương trình tham gia</h3>
                <p>
                  Các chương trình bạn tham gia sẽ được hiển thị tại đây.
                </p>
              </div>
            ) : filteredPrograms.length === 0 ? (
              <div className="student-empty">
                <div className="empty-icon">🔎</div>
                <h3>Không tìm thấy chương trình</h3>
                <p>Thử tìm kiếm bằng một tên chương trình khác nhé.</p>
              </div>
            ) : (
              <div className="student-program-grid">
                {filteredPrograms.map((item) => (
                  <article className="student-program-card" key={item.id}>
                    <div className="program-card-top">
                      <span className="program-label">
                        CHƯƠNG TRÌNH ĐÃ THAM GIA
                      </span>
                      <span className="program-card-icon">📄</span>
                    </div>

                    <h3>
                      {item.program?.ten_chuong_trinh || "Chương trình"}
                    </h3>

                    {item.program?.mo_ta && (
                      <p className="program-description">
                        {item.program.mo_ta}
                      </p>
                    )}

                    <div className="program-details">
                      <p>
                        <span>📅 Ngày tham gia</span>
                        <strong>{formatDate(item.ngay_tham_gia)}</strong>
                      </p>

                      <p>
                        <span>🏢 Đơn vị tổ chức</span>
                        <strong>
                          {item.program?.don_vi_to_chuc || "Chưa cập nhật"}
                        </strong>
                      </p>
                    </div>

                    <div className="program-certificate">
                      <span className="certificate-title">
                        Trạng thái giấy chứng nhận
                      </span>

                      <div className="certificate-status">
                        <CertificateStatus status={item.trang_thai_gcn} />
                      </div>

                      {item.certificate?.so_chung_nhan && (
                        <p>
                          <strong>Số giấy chứng nhận:</strong>{" "}
                          {item.certificate.so_chung_nhan}
                        </p>
                      )}

                      {item.certificate?.ngay_phat_hanh && (
                        <p>
                          <strong>Ngày phát hành:</strong>{" "}
                          {formatDate(item.certificate.ngay_phat_hanh)}
                        </p>
                      )}

                      {isIssued(item.trang_thai_gcn) &&
  item.certificate?.file_url && (
                          <button
                            onClick={() => handleViewCertificate(item.id)}
                            disabled={viewingId !== ""}
                            className="view-certificate-btn"
                          >
                            {viewingId === item.id
                              ? "Đang mở giấy chứng nhận..."
                              : "Xem giấy chứng nhận"}
                          </button>
                        )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </section>
      </div>
      {/* MODAL XEM VÀ LƯU GIẤY CHỨNG NHẬN */}
{certificateOpen && (
  <div
    className="certificate-viewer-overlay"
    onClick={closeCertificate}
  >
    <div
      className="certificate-viewer"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="certificate-viewer-toolbar">
        <div className="certificate-viewer-title">
          <strong>{certificateTitle}</strong>
          <span>Giấy chứng nhận của bạn</span>
        </div>

        <div className="certificate-viewer-actions">
          <button
            type="button"
            className="certificate-save-btn"
            onClick={handleSaveCertificateImage}
            disabled={savingCertificate || !certificateImageUrl}
          >
            {savingCertificate ? "Đang lưu..." : "↓ Lưu GCN PNG"}
          </button>

          <button
            type="button"
            className="certificate-close-btn"
            onClick={closeCertificate}
            aria-label="Đóng giấy chứng nhận"
          >
            ×
          </button>
        </div>
      </div>

      <div className="certificate-viewer-content">
        {certificateImageUrl ? (
          <img
            src={certificateImageUrl}
            alt="Giấy chứng nhận sinh viên"
            className="certificate-png-image"
            draggable={false}
          />
        ) : (
          <div className="certificate-image-loading">
            Đang tạo ảnh giấy chứng nhận...
          </div>
        )}
      </div>
    </div>
  </div>
)}

      {/* MODAL THÔNG TIN SINH VIÊN */}
      {editOpen && (
        <div
          className="student-modal-overlay"
          onClick={() => !editLoading && setEditOpen(false)}
        >
          <div
            className="student-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="student-modal-heading">
              <div className="modal-icon">👤</div>
              <div>
                <h2>Thông tin sinh viên</h2>
                <p>Cập nhật thông tin cá nhân của bạn</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setEditOpen(false)}
                disabled={editLoading}
              >
                ×
              </button>
            </div>

            <label>Mã số sinh viên</label>
            <input value={student.mssv} disabled />

            <label>Email</label>
            <input value={student.email || ""} disabled />

            <label>Họ và tên</label>
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Nhập họ và tên"
            />

            <label>Lớp</label>
            <input
              value={editClass}
              onChange={(e) => setEditClass(e.target.value)}
              placeholder="Nhập lớp"
            />

            {editMessage && <p className="modal-error">{editMessage}</p>}

            <div className="student-modal-actions">
              <button
                onClick={() => setEditOpen(false)}
                disabled={editLoading}
                className="modal-cancel-btn"
              >
                Hủy
              </button>

              <button
                onClick={handleUpdateProfile}
                disabled={editLoading}
                className="modal-save-btn"
              >
                {editLoading ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐỔI MẬT KHẨU */}
      {pwOpen && (
        <div
          className="student-modal-overlay"
          onClick={() => !pwLoading && setPwOpen(false)}
        >
          <div
            className="student-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="student-modal-heading">
              <div className="modal-icon">🔐</div>
              <div>
                <h2>Đổi mật khẩu</h2>
                <p>Bảo vệ tài khoản của bạn</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setPwOpen(false)}
                disabled={pwLoading}
              >
                ×
              </button>
            </div>

            <label>Mật khẩu hiện tại</label>
            <input
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="Nhập mật khẩu hiện tại"
              autoComplete="current-password"
            />

            <label>Mật khẩu mới</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Tối thiểu 8 ký tự"
              autoComplete="new-password"
            />

            <label>Xác nhận mật khẩu mới</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              autoComplete="new-password"
            />

            {pwMessage && <p className="modal-error">{pwMessage}</p>}

            <div className="student-modal-actions">
              <button
                onClick={() => setPwOpen(false)}
                disabled={pwLoading}
                className="modal-cancel-btn"
              >
                Hủy
              </button>

              <button
                onClick={handleChangePassword}
                disabled={pwLoading}
                className="modal-save-btn"
              >
                {pwLoading ? "Đang xử lý..." : "Đổi mật khẩu"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSS */}
      <style jsx>{`
        :global(.student-page),
        :global(.student-page *),
        :global(.student-modal-overlay),
        :global(.student-modal-overlay *) {
          font-family: Arial, Helvetica, sans-serif !important;
          font-style: normal !important;
          letter-spacing: normal;
          box-sizing: border-box;
        }

        :global(.student-page button),
        :global(.student-page input),
        :global(.student-modal-overlay button),
        :global(.student-modal-overlay input) {
          font-family: Arial, Helvetica, sans-serif !important;
          font-style: normal !important;
        }

        .student-page {
          min-height: 100vh;
          background-color: #fffafa;
          background-image:
            linear-gradient(rgba(255,255,255,.76), rgba(255,255,255,.76)),
            url("/trong-dong-bg.webp");
          background-position: center top;
          background-size: cover;
          background-attachment: fixed;
          color: #222;
          overflow-x: hidden;
        }

        .student-header {
          width: 100%;
          min-height: 118px;
          padding: 10px 22px;
          display: grid;
          grid-template-columns: 440px minmax(0, 1fr) 175px;
          align-items: center;
          gap: 15px;
          background: rgba(255,255,255,.97);
          border-bottom: 1px solid #d8a5a5;
          position: relative;
          z-index: 2;
        }

        .student-header-logos {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 7px;
          min-width: 0;
        }

        .student-header-logos img {
          display: block;
          width: auto;
          height: 70px;
          max-width: 48%;
          object-fit: contain;
        }

        .student-header-logos img:nth-child(2) {
          max-width: 58%;
        }

        .student-header-title {
          text-align: center;
          min-width: 0;
        }

        .student-header-title h1 {
          color: #111;
          font-size: clamp(21px, 2vw, 31px);
          line-height: 1.2;
          font-weight: 700;
          margin: 0;
          white-space: nowrap;
        }

        .student-header-title p {
          color: #b72d36;
          font-size: clamp(15px, 1.4vw, 21px);
          line-height: 1.3;
          font-weight: 700;
          margin: 5px 0 0;
        }

        .student-logout-btn {
          min-height: 45px;
          padding: 10px 18px;
          border: 1.5px solid #a51f27;
          background: #fff8f8;
          color: #a51f27;
          border-radius: 15px;
          font-size: 15px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          transition: .2s ease;
        }

        .student-logout-btn:hover {
          color: white;
          background: #b72d36;
        }

        .student-container {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 32px 28px 50px;
        }

        .student-main-card {
          width: 100%;
          min-height: 0;
          padding: 25px 35px 35px;
          background: rgba(255,255,255,.94);
          border-radius: 25px;
          box-shadow: 0 8px 30px rgba(110,30,30,.08);
        }

        .student-welcome h2 {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 0;
          color: #111;
          font-size: 23px;
          font-weight: 700;
          line-height: 1.4;
        }

        .welcome-icon {
          font-size: 29px;
        }

        .welcome-line {
          width: 85%;
          height: 2px;
          margin: 17px auto 30px;
          background: #222;
        }

        .student-info-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 18px;
        }

        .student-info-card {
          min-height: 112px;
          padding: 17px 20px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 13px;
          background: #fff0f0;
          border-radius: 17px;
          box-shadow: 0 7px 17px rgba(0,0,0,.12);
          min-width: 0;
        }

        .student-info-card span {
          color: #333;
          font-size: 17px;
        }

        .student-info-card strong {
          color: #111;
          font-size: 19px;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .student-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 20px;
          margin-top: 32px;
        }

        .student-action-btn {
          min-width: 245px;
          min-height: 61px;
          padding: 12px 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 13px;
          border: none;
          border-radius: 16px;
          background: #ffe2e3;
          color: #bd3039;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 6px 16px rgba(0,0,0,.12);
          transition: .2s ease;
        }

        .student-action-btn:hover {
          background: #fbd0d2;
          transform: translateY(-2px);
        }

        .action-icon {
          font-size: 23px;
        }

        .student-search {
          width: 100%;
          min-height: 59px;
          margin-top: 43px;
          padding: 0 17px;
          display: flex;
          align-items: center;
          gap: 14px;
          border: 1.5px solid #333;
          border-radius: 50px;
          background: #ffedf2;
        }

        .student-search > span {
          font-size: 25px;
          flex-shrink: 0;
        }

        .student-search input {
          width: 100%;
          min-width: 0;
          height: 52px;
          border: none;
          outline: none;
          background: transparent;
          color: #222;
          font-size: 17px;
        }

        .student-search input::placeholder {
          color: #777;
        }

        .student-search button {
          flex-shrink: 0;
          width: 34px;
          height: 34px;
          border: none;
          border-radius: 50%;
          background: #f5d4d8;
          color: #a51f27;
          font-size: 24px;
          cursor: pointer;
        }

        .student-program-section {
          margin-top: 32px;
        }

        .student-program-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 24px;
        }

        .student-program-heading h2 {
          margin: 0;
          color: #a51f27;
          font-size: 21px;
          font-weight: 700;
        }

        .student-program-heading p {
          margin: 7px 0 0;
          color: #777;
          font-size: 14px;
        }

        .program-count {
          flex-shrink: 0;
          padding: 9px 15px;
          border-radius: 30px;
          background: #fff0f0;
          color: #a51f27;
          font-size: 13px;
          font-weight: 700;
        }

        .student-program-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .student-program-card {
          min-width: 0;
          padding: 19px;
          border: 1px solid #f0d4d4;
          border-radius: 19px;
          background: #fffafa;
          box-shadow: 0 4px 13px rgba(0,0,0,.06);
          transition: .2s ease;
        }

        .student-program-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 8px 20px rgba(0,0,0,.1);
        }

        .program-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .program-label {
          color: #b72d36;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .5px;
        }

        .program-card-icon {
          font-size: 25px;
        }

        .student-program-card h3 {
          margin: 13px 0 10px;
          color: #a51f27;
          font-size: 18px;
          line-height: 1.4;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .program-description {
          color: #666;
          font-size: 14px;
          line-height: 1.6;
          white-space: pre-line;
          overflow-wrap: anywhere;
        }

        .program-details {
          margin-top: 17px;
          padding-top: 12px;
          border-top: 1px solid #f0dddd;
        }

        .program-details p {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          margin: 9px 0;
          font-size: 13px;
        }

        .program-details p span {
          flex-shrink: 0;
          color: #777;
        }

        .program-details p strong {
          color: #333;
          text-align: right;
          overflow-wrap: anywhere;
        }

        .program-certificate {
          margin-top: 17px;
          padding: 16px;
          border: 1px solid #f1dada;
          border-radius: 13px;
          background: white;
        }

        .certificate-title {
          color: #a51f27;
          font-size: 14px;
          font-weight: 700;
        }

        .certificate-status {
          margin: 12px 0;
        }

        .program-certificate p {
          margin: 8px 0;
          color: #555;
          font-size: 13px;
        }

        .status-badge {
          display: inline-block;
          padding: 7px 12px;
          border-radius: 30px;
          font-size: 13px;
          font-weight: 700;
          font-family: Arial, Helvetica, sans-serif !important;
        }

        .status-issued {
          background: #dcfce7;
          color: #166534;
        }

        .status-pending {
          background: #fef3c7;
          color: #92400e;
        }

        .status-revoked {
          background: #fee2e2;
          color: #991b1b;
        }

        .view-certificate-btn {
          width: 100%;
          margin-top: 12px;
          padding: 12px 15px;
          border: none;
          border-radius: 10px;
          background: #b72d36;
          color: white;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
        }

        .view-certificate-btn:hover {
          background: #941e27;
        }

        .view-certificate-btn:disabled {
          opacity: .65;
          cursor: wait;
        }

        .student-empty {
          padding: 40px 20px;
          text-align: center;
          border: 1px dashed #e6bfc2;
          border-radius: 18px;
          background: #fffafa;
        }

        .empty-icon {
          font-size: 40px;
        }

        .student-empty h3 {
          margin: 12px 0 7px;
          color: #a51f27;
          font-size: 17px;
        }

        .student-empty p {
          margin: 0;
          color: #777;
          font-size: 14px;
        }
/* GIAO DIỆN XEM VÀ LƯU GCN */

.certificate-viewer-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(15, 15, 20, 0.78);
}

.certificate-viewer {
  width: 100%;
  max-width: 1200px;
  height: 92vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 20px 70px rgba(0, 0, 0, 0.35);
}

.certificate-viewer-toolbar {
  min-height: 70px;
  padding: 12px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.certificate-viewer-title {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.certificate-viewer-title strong {
  color: #a51f27;
  font-size: 16px;
  overflow-wrap: anywhere;
}

.certificate-viewer-title span {
  color: #777;
  font-size: 12px;
}

.certificate-viewer-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.certificate-save-btn {
  min-height: 42px;
  padding: 10px 19px;
  border: none;
  border-radius: 10px;
  background: #b72d36;
  color: white;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.certificate-save-btn:hover {
  background: #941e27;
}

.certificate-save-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}

.certificate-close-btn {
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 10px;
  background: #f3f3f3;
  color: #444;
  font-size: 27px;
  cursor: pointer;
}

.certificate-viewer-content {
  flex: 1;
  min-height: 0;
  background: #525659;
}

.certificate-png-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
  -webkit-user-drag: none;
}

.certificate-image-loading {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 16px;
}

@media (max-width: 650px) {
  .certificate-viewer-overlay {
    padding: 0;
  }

  .certificate-viewer {
    width: 100%;
    height: 100dvh;
    max-width: none;
    border-radius: 0;
  }

  .certificate-viewer-toolbar {
    min-height: 65px;
    padding: 10px 12px;
    gap: 8px;
  }

  .certificate-viewer-title strong {
    font-size: 13px;
  }

  .certificate-viewer-title span {
    font-size: 11px;
  }

  .certificate-viewer-actions {
    gap: 7px;
  }

  .certificate-save-btn {
    min-height: 39px;
    padding: 9px 12px;
    font-size: 12px;
    white-space: nowrap;
  }

  .certificate-close-btn {
    width: 36px;
    height: 36px;
  }
}
        /* MODAL */

        .student-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 16px;
          background: rgba(25,15,15,.55);
          overflow-y: auto;
        }

        .student-modal {
          width: 100%;
          max-width: 480px;
          max-height: 90vh;
          overflow-y: auto;
          padding: 26px;
          border-radius: 20px;
          background: white;
          box-shadow: 0 20px 60px rgba(0,0,0,.25);
        }

        .student-modal-heading {
          display: flex;
          align-items: center;
          gap: 13px;
          margin-bottom: 23px;
        }

        .modal-icon {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border-radius: 14px;
          background: #fff0f0;
          font-size: 25px;
        }

        .student-modal-heading h2 {
          margin: 0;
          color: #a51f27;
          font-size: 20px;
        }

        .student-modal-heading p {
          margin: 5px 0 0;
          color: #888;
          font-size: 13px;
        }

        .modal-close {
          width: 34px;
          height: 34px;
          margin-left: auto;
          border: none;
          border-radius: 50%;
          background: #f5f5f5;
          color: #555;
          font-size: 23px;
          cursor: pointer;
        }

        .student-modal label {
          display: block;
          margin: 15px 0 7px;
          color: #444;
          font-size: 14px;
          font-weight: 700;
        }

        .student-modal input {
          width: 100%;
          height: 45px;
          padding: 0 13px;
          border: 1px solid #ddd;
          border-radius: 9px;
          outline: none;
          background: white;
          color: #222;
          font-size: 14px;
        }

        .student-modal input:focus {
          border-color: #bd3039;
          box-shadow: 0 0 0 3px rgba(189,48,57,.1);
        }

        .student-modal input:disabled {
          background: #f5f5f5;
          color: #777;
          cursor: not-allowed;
        }

        .modal-error {
          margin: 13px 0 0;
          color: #dc2626;
          font-size: 13px;
        }

        .student-modal-actions {
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 25px;
        }

        .modal-cancel-btn,
        .modal-save-btn {
          min-height: 43px;
          padding: 10px 18px;
          border-radius: 9px;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
        }

        .modal-cancel-btn {
          border: 1px solid #ddd;
          background: white;
          color: #555;
        }

        .modal-save-btn {
          border: 1px solid #a51f27;
          background: #b72d36;
          color: white;
        }

        .modal-save-btn:disabled,
        .modal-cancel-btn:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        /* LOADING VÀ LỖI */

        .student-loading,
        .student-error-page {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: #fffafa;
          color: #555;
        }

        .loading-spinner {
          width: 38px;
          height: 38px;
          border: 4px solid #f3d5d7;
          border-top-color: #b72d36;
          border-radius: 50%;
          animation: student-spin .8s linear infinite;
        }

        @keyframes student-spin {
          to {
            transform: rotate(360deg);
          }
        }

        .student-error-card {
          width: 100%;
          max-width: 450px;
          padding: 30px;
          border-radius: 18px;
          background: white;
          text-align: center;
          box-shadow: 0 5px 25px rgba(0,0,0,.08);
        }

        .student-error-card h2 {
          color: #a51f27;
        }

        .student-error-card p {
          color: #dc2626;
        }

        /* TABLET */

        @media (max-width: 1100px) {
          .student-header {
            grid-template-columns: 1fr auto;
            min-height: 0;
            padding: 12px 18px;
          }

          .student-header-logos {
            grid-column: 1;
            grid-row: 1;
          }

          .student-header-title {
            grid-column: 1 / -1;
            grid-row: 2;
          }

          .student-header-logos img {
            height: 58px;
          }

          .student-header-title h1 {
            white-space: normal;
            font-size: 23px;
          }

          .student-header-title p {
            font-size: 16px;
          }

          .student-header .student-logout-btn {
            grid-column: 2;
            grid-row: 1;
          }

          .student-container {
            padding: 25px 20px 40px;
          }

          .student-main-card {
            padding: 23px;
          }

          .student-info-grid {
            gap: 15px;
          }

          .student-info-card {
            padding: 17px;
            min-height: 100px;
          }
        }

        /* ĐIỆN THOẠI */

        @media (max-width: 650px) {
          .student-page {
            background-attachment: scroll;
          }

          .student-header {
            display: flex;
            flex-direction: column;
            gap: 9px;
            padding: 12px;
          }

          .student-header-logos {
            width: 100%;
            justify-content: center;
            gap: 8px;
          }

          .student-header-logos img {
            height: 48px;
            max-width: 28%;
          }

          .student-header-logos img:nth-child(2) {
            max-width: 40%;
          }

          .student-header-title {
            width: 100%;
            order: 2;
          }

          .student-header-title h1 {
            font-size: 18px;
            white-space: normal;
          }

          .student-header-title p {
            font-size: 12px;
          }

          .student-header .student-logout-btn {
            order: 3;
            min-height: 37px;
            padding: 9px 20px;
            border-radius: 12px;
            font-size: 12px;
          }

          .student-container {
            padding: 15px 11px 30px;
          }

          .student-main-card {
            padding: 18px 13px 23px;
            border-radius: 17px;
          }

          .student-welcome h2 {
            align-items: flex-start;
            gap: 7px;
            font-size: 17px;
          }

          .welcome-icon {
            font-size: 25px;
          }

          .welcome-line {
            width: 90%;
            margin: 17px auto 23px;
          }

          .student-info-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }

          .student-info-card {
            min-height: 78px;
            padding: 12px 15px;
            gap: 7px;
            border-radius: 15px;
          }

          .student-info-card span {
            font-size: 13px;
          }

          .student-info-card strong {
            font-size: 16px;
          }

          .student-actions {
            display: grid;
            grid-template-columns: 1fr;
            gap: 12px;
            margin-top: 22px;
          }

          .student-action-btn {
            width: 100%;
            min-width: 0;
            min-height: 49px;
            padding: 11px 15px;
            border-radius: 14px;
            font-size: 15px;
          }

          .action-icon {
            font-size: 21px;
          }

          .student-search {
            min-height: 49px;
            margin-top: 25px;
            padding: 0 13px;
            gap: 9px;
            border-radius: 30px;
          }

          .student-search > span {
            font-size: 23px;
          }

          .student-search input {
            height: 45px;
            font-size: 13px;
          }

          .student-program-section {
            margin-top: 30px;
          }

          .student-program-heading {
            align-items: flex-start;
            flex-direction: column;
            gap: 10px;
            margin-bottom: 17px;
          }

          .student-program-heading h2 {
            font-size: 18px;
          }

          .student-program-heading p {
            font-size: 13px;
            line-height: 1.5;
          }

          .program-count {
            padding: 7px 12px;
            font-size: 12px;
          }

          .student-program-grid {
            grid-template-columns: 1fr;
            gap: 14px;
          }

          .student-program-card {
            padding: 17px;
            border-radius: 15px;
          }

          .student-program-card h3 {
            font-size: 16px;
          }

          .program-details p {
            font-size: 12px;
          }

          .program-certificate {
            padding: 13px;
          }

          .student-empty {
            padding: 32px 15px;
          }

          .student-modal {
            padding: 20px 17px;
            border-radius: 16px;
          }

          .student-modal-heading h2 {
            font-size: 18px;
          }

          .student-modal-actions {
            display: grid;
            grid-template-columns: 1fr 1fr;
          }

          .modal-cancel-btn,
          .modal-save-btn {
            padding: 10px 8px;
          }
        }

        @media (max-width: 360px) {
          .student-header-logos img {
            height: 44px;
          }

          .student-header-title h1 {
            font-size: 16px;
          }

          .student-header-title p {
            font-size: 11px;
          }

          .student-main-card {
            padding: 17px 12px 22px;
          }

          .student-info-card strong {
            font-size: 15px;
          }

          .student-action-btn {
            font-size: 14px;
          }

          .student-search input {
            font-size: 12px;
          }
        }
      `}</style>
    </main>
  );
}

function isIssued(status: string) {
  return ["da_phat_hanh", "đã phát hành"].includes(
    (status || "").toLowerCase().trim()
  );
}

function CertificateStatus({ status }: { status: string }) {
  const normalized = (status || "").toLowerCase().trim();

  let className = "status-badge status-pending";
  let label = "Đang chờ phát hành";

  if (isIssued(normalized)) {
    className = "status-badge status-issued";
    label = "✓ Đã phát hành";
  } else if (
    ["da_thu_hoi", "đã thu hồi", "thu_hoi"].includes(normalized)
  ) {
    className = "status-badge status-revoked";
    label = "Đã thu hồi";
  }

  return <span className={className}>{label}</span>;
}

function formatDate(value: string | null) {
  if (!value) return "Chưa cập nhật";

  return new Date(
    value + (value.length === 10 ? "T00:00:00" : "")
  ).toLocaleDateString("vi-VN");
}
