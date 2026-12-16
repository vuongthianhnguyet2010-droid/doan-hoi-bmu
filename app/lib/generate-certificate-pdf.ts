
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import fs from "fs";
import path from "path";

const PAGE_WIDTH = 2000;
const PAGE_HEIGHT = 1414;

const BROWN = rgb(0.42, 0.18, 0.13);
const RED = rgb(0.87, 0.02, 0.15);

type CertificateInput = {
  donVi: string;
  tenChuongTrinh: string;
  soQuyetDinh: string;
  ngayCap: string;
  hoTen: string;
  lop: string;
};

function drawTextTop(
  page: any,
  text: string,
  font: any,
  size: number,
  top: number,
  color: any,
  x?: number
) {
  const width = font.widthOfTextAtSize(text, size);
  const drawX = x !== undefined ? x : (PAGE_WIDTH - width) / 2;

  page.drawText(text, {
    x: drawX,
    y: PAGE_HEIGHT - top - size,
    size,
    font,
    color,
  });
}

function drawCenteredFit(
  page: any,
  text: string,
  font: any,
  maxSize: number,
  minSize: number,
  top: number,
  maxWidth: number,
  color: any
) {
  let size = maxSize;

  while (
    size > minSize &&
    font.widthOfTextAtSize(text, size) > maxWidth
  ) {
    size -= 2;
  }

  drawTextTop(page, text, font, size, top, color);
}

function drawCenteredInArea(
  page: any,
  text: string,
  font: any,
  maxSize: number,
  minSize: number,
  top: number,
  areaX: number,
  areaWidth: number,
  color: any
) {
  let size = maxSize;

  while (
    size > minSize &&
    font.widthOfTextAtSize(text, size) > areaWidth
  ) {
    size -= 2;
  }

  const textWidth = font.widthOfTextAtSize(text, size);
  const x = areaX + (areaWidth - textWidth) / 2;

  drawTextTop(page, text, font, size, top, color, x);
}

function drawImageContain(
  page: any,
  image: any,
  boxX: number,
  boxTop: number,
  boxWidth: number,
  boxHeight: number
) {
  const scale = Math.min(
    boxWidth / image.width,
    boxHeight / image.height
  );

  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;

  const x = boxX + (boxWidth - drawWidth) / 2;

  const y =
    PAGE_HEIGHT -
    boxTop -
    (boxHeight + drawHeight) / 2;

  page.drawImage(image, {
    x,
    y,
    width: drawWidth,
    height: drawHeight,
  });
}

function wrapText(
  text: string,
  font: any,
  size: number,
  maxWidth: number
) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;

    if (
      font.widthOfTextAtSize(test, size) > maxWidth &&
      current
    ) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }

  if (current) lines.push(current);

  return lines;
}

function formatDate(date: Date) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day} tháng ${month} năm ${year}`;
}

export async function generateCertificatePdf(
  input: CertificateInput
): Promise<Uint8Array> {
  const donVi = input.donVi.trim().toLowerCase();
  const isDoan = donVi.includes("đoàn");

  if (!isDoan && !donVi.includes("hội")) {
    throw new Error("Đơn vị tổ chức không hợp lệ.");
  }

  const [year, month, day] = input.ngayCap.split("-").map(Number);
  const issueDateObject = new Date(year, month - 1, day, 12);

  if (
    issueDateObject.getFullYear() !== year ||
    issueDateObject.getMonth() !== month - 1 ||
    issueDateObject.getDate() !== day
  ) {
    throw new Error("Ngày cấp GCN không hợp lệ.");
  }

  const publicPath = path.join(process.cwd(), "public");
  const fontPath = path.join(publicPath, "fonts");

  const backgroundBytes = fs.readFileSync(
    path.join(
      publicPath,
      isDoan ? "mau-gcn-doan.png" : "mau-gcn-hoi-sinh-vien.png"
    )
  );

  const kyDauBytes = fs.readFileSync(
    path.join(
      publicPath,
      isDoan ? "ky-dau-doan.png" : "ky-dau-hoi.png"
    )
  );

  const logoBytes = fs.readFileSync(
    path.join(
      publicPath,
      isDoan
        ? "logo-doan-hoi-bmu.png"
        : "logo-bmu-hoi-sinh-vien.png"
    )
  );

  const timesRegularBytes = fs.readFileSync(
    path.join(fontPath, "times.ttf")
  );

  const timesItalicBytes = fs.readFileSync(
    path.join(fontPath, "timesi.ttf")
  );

  const timesBoldBytes = fs.readFileSync(
    path.join(fontPath, "timesbd.ttf")
  );

  const timesBoldItalicBytes = fs.readFileSync(
    path.join(fontPath, "timesbi.ttf")
  );

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const timesRegular = await pdfDoc.embedFont(timesRegularBytes);
  const timesItalic = await pdfDoc.embedFont(timesItalicBytes);
  const timesBold = await pdfDoc.embedFont(timesBoldBytes);
  const timesBoldItalic = await pdfDoc.embedFont(timesBoldItalicBytes);

  const background = await pdfDoc.embedPng(backgroundBytes);
  const kyDau = await pdfDoc.embedPng(kyDauBytes);
  const logo = await pdfDoc.embedPng(logoBytes);

  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

  page.drawImage(background, {
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
  });

  // Giữ nguyên vị trí chữ ký và con dấu của mẫu gốc.
  const kyDauWidth = PAGE_WIDTH * 0.325;
  const kyDauLeft = PAGE_WIDTH * 0.5800;
  const kyDauTop = PAGE_HEIGHT * 0.6500;
  const kyDauHeight =
    kyDauWidth * (kyDau.height / kyDau.width);

  page.drawImage(kyDau, {
    x: kyDauLeft,
    y: PAGE_HEIGHT - kyDauTop - kyDauHeight,
    width: kyDauWidth,
    height: kyDauHeight,
  });

  const dateText =
    `Đắk Lắk, ngày ${formatDate(issueDateObject)}`;

  if (isDoan) {
    const logoWidth = 442;
    const logoHeight = 94;
    const logoX = (PAGE_WIDTH - logoWidth) / 2;

    drawImageContain(page, logo, logoX, 85, logoWidth, logoHeight);

    drawCenteredFit(
      page,
      "ĐOÀN THANH NIÊN CỘNG SẢN HỒ CHÍ MINH",
      timesBold, 43, 30, 190, 1750, BROWN
    );

    drawCenteredFit(
      page,
      "TRƯỜNG ĐẠI HỌC Y DƯỢC BUÔN MA THUỘT",
      timesBold, 43, 30, 250, 1750, BROWN
    );

    drawCenteredFit(
      page,
      "CHỨNG NHẬN",
      timesBold, 100, 70, 340, 1500, RED
    );

    drawCenteredFit(
      page,
      `Sinh viên: ${input.hoTen}`,
      timesBoldItalic, 82, 48, 475, 1600, BROWN
    );

    drawCenteredFit(
      page,
      `Chi đoàn: ${input.lop}`,
      timesBoldItalic, 66, 42, 600, 1500, BROWN
    );

    // Không thêm ngày bắt đầu/kết thúc chương trình.
    const activityLines = wrapText(
      input.tenChuongTrinh,
      timesBoldItalic,
      54,
      1750
    );

    activityLines.forEach((line, index) => {
      drawCenteredFit(
        page,
        line,
        timesBoldItalic,
        54, 38, 720 + index * 75, 1750, BROWN
      );
    });

    drawCenteredInArea(
      page,
      dateText,
      timesItalic, 42, 30, 960, 1050, 850, BROWN
    );

    ["TM. BAN CHẤP HÀNH", "BÍ THƯ"].forEach((line, index) => {
      drawCenteredInArea(
        page,
        line,
        timesBold,
        42, 30, 1010 + index * 50, 1050, 850, BROWN
      );
    });

    drawCenteredInArea(
      page,
      "Trịnh Thị Xuân Giang",
      timesBoldItalic,
      44, 30, 1248, 1050, 850, BROWN
    );

    if (input.soQuyetDinh) {
      drawTextTop(
        page,
        `Số: ${input.soQuyetDinh}`,
        timesBold,
        36, 1280, BROWN, 135
      );
    }
  } else {
    const logoWidth = 430;
    const logoHeight = 95;
    const logoX = (PAGE_WIDTH - logoWidth) / 2;

    drawImageContain(page, logo, logoX, 85, logoWidth, logoHeight);

    drawCenteredFit(
      page,
      "HỘI SINH VIÊN VIỆT NAM TRƯỜNG ĐẠI HỌC Y DƯỢC BUÔN MA THUỘT",
      timesBold, 43, 30, 190, 1750, BROWN
    );

    drawCenteredFit(
      page,
      "CHỨNG NHẬN",
      timesBold, 100, 70, 275, 1500, RED
    );

    drawCenteredFit(
      page,
      `Sinh viên: ${input.hoTen}`,
      timesBoldItalic, 82, 48, 420, 1600, BROWN
    );

    drawCenteredFit(
      page,
      `Chi hội: ${input.lop}`,
      timesBoldItalic, 66, 42, 555, 1400, BROWN
    );

    const content =
      `Đã tham gia hoạt động "${input.tenChuongTrinh}"`;

    const contentLines = wrapText(
      content,
      timesItalic,
      54,
      1750
    );

    contentLines.forEach((line, index) => {
      drawCenteredFit(
        page,
        line,
        timesItalic,
        54, 38, 680 + index * 75, 1750, BROWN
      );
    });

    const SIGN_AREA_X = 1050;
    const SIGN_AREA_WIDTH = 850;

    drawCenteredInArea(
      page,
      dateText,
      timesItalic,
      42, 30, 920, SIGN_AREA_X, SIGN_AREA_WIDTH, BROWN
    );

    const signLines = [
      "TM. BAN THƯ KÝ HỘI SINH VIÊN VIỆT NAM",
      "TRƯỜNG ĐẠI HỌC Y DƯỢC BUÔN MA THUỘT",
      "CHỦ TỊCH",
    ];

    signLines.forEach((line, index) => {
      drawCenteredInArea(
        page,
        line,
        timesBold,
        36, 26, 970 + index * 44,
        SIGN_AREA_X, SIGN_AREA_WIDTH, BROWN
      );
    });

    drawCenteredInArea(
      page,
      "Trịnh Thị Xuân Giang",
      timesBoldItalic,
      44, 20, 970 + 260,
      SIGN_AREA_X, SIGN_AREA_WIDTH, BROWN
    );

    drawTextTop(
      page,
      `Số: ${input.soQuyetDinh}`,
      timesBold,
      36, 1280, BROWN, 135
    );
  }

  return await pdfDoc.save();
}
