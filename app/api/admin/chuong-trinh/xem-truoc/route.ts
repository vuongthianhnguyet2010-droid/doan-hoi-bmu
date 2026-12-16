
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { generateCertificatePdf } from "@/app/lib/generate-certificate-pdf";


const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY!;

const authClient = createClient(supabaseUrl, supabasePublishableKey);

const adminClient = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function checkAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!token) return false;

  const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) return false;

  const { data: admin, error: adminError } = await adminClient
    .from("quantrivien")
    .select("id")
    .eq("id", data.user.id)
    .maybeSingle();

  return !adminError && !!admin;
}

export async function POST(request: NextRequest) {
  try {
    if (!(await checkAdmin(request))) {
      return NextResponse.json(
        { message: "Bạn không có quyền quản trị." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const tenChuongTrinh = String(body.ten_chuong_trinh || "").trim();
    const donVi = String(body.don_vi_to_chuc || "").trim();
    const soQuyetDinh = String(body.so_quyet_dinh || "").trim();
    const ngayCap = String(body.ngay_cap_gcn || "").trim();

    if (!tenChuongTrinh || !donVi || !ngayCap) {
      return NextResponse.json(
        { message: "Vui lòng nhập tên chương trình, đơn vị tổ chức và ngày cấp GCN." },
        { status: 400 }
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(ngayCap)) {
      return NextResponse.json(
        { message: "Ngày cấp GCN không hợp lệ." },
        { status: 400 }
      );
    }

    const pdfBytes = await generateCertificatePdf({
      donVi,
      tenChuongTrinh,
      soQuyetDinh,
      ngayCap,
      hoTen: "NGUYỄN VĂN A",
      lop: "Y KHOA 2026A",
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="xem-truoc-gcn.pdf"',
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Preview certificate error:", error);

    return NextResponse.json(
      { message: "Không thể tạo bản xem trước giấy chứng nhận." },
      { status: 500 }
    );
  }
}
