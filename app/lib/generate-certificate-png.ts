
import { pdf } from "pdf-to-img";

export async function generateCertificatePng(
  pdfBytes: Uint8Array
): Promise<Buffer> {
  const document = await pdf(Buffer.from(pdfBytes), {
    scale: 2,
  });

  const pages: Buffer[] = [];

  for await (const page of document) {
    pages.push(Buffer.from(page));
    break; // Chỉ lấy trang đầu tiên
  }

  if (!pages.length) {
    throw new Error("Không thể chuyển PDF thành ảnh PNG.");
  }

  return pages[0];
}
