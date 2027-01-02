import ExcelJS from 'exceljs';
import { getKycQueue } from '../services/csApi';

// Column headers follow "excel format v2.xlsx".
// `unverified: true` columns are checks the database does not store yet, so they stay empty.
// `image: true` columns embed the photo inside that crew member's row.

const IMAGE_MAX_SIDE = 1000;
const IMAGE_BOX = { width: 180, height: 120 };
const IMAGE_COLUMN_WIDTH = 27;
const IMAGE_ROW_HEIGHT = 98;
const IMAGE_CONCURRENCY = 5;

function serviceType(record, vehicle) {
  if (vehicle.shortType === 'AUTO') return '3W';
  if (vehicle.shortType !== '4W') return vehicle.shortType;
  if (record.serviceTier === 'commercial_vehicle') return '4W COMMERCIAL';
  if (record.serviceTier === 'private_vehicle') return '4W PRIVATE';
  return '4W';
}

function ownerName(record, vehicle) {
  if (vehicle.ownerName) return vehicle.ownerName;
  const ownership = String(vehicle.ownershipType || '').toUpperCase();
  if (ownership === 'OWN') return record.fullName;
  if (ownership === 'RENT') return vehicle.rentalAgencyName;
  return '';
}

function capitalize(value) {
  const text = String(value || '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// The API sends dates as "16 Dec 2002"; turn them into real Excel dates
function parseApiDate(value) {
  const match = /^(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-](\d{4})$/i.exec(String(value || '').trim());
  const month = match ? MONTHS.indexOf(match[2].toLowerCase()) : -1;
  return month < 0 ? null : new Date(Date.UTC(Number(match[3]), month, Number(match[1])));
}

function statusText(status) {
  return String(status || '').toLowerCase();
}

const SHEETS = [
  {
    sheetName: 'Personal KYC',
    getRows: (records) =>
      records.filter((r) => r.personalStatus === 'PENDING').map((record) => ({ record })),
    columns: [
      { header: 'crew ID', value: ({ record }) => record.crewId },
      { header: 'kyc status [pending/rejected/approved]', value: ({ record }) => statusText(record.personalStatus) },
      { header: 'full name as per aadhar', value: ({ record }) => record.fullName },
      { header: 'mobile number', value: ({ record }) => record.mobile },
      { header: 'gmail id', value: ({ record }) => record.email },
      { header: 'DoB', date: true, value: ({ record }) => record.dob },
      { header: 'Gender', value: ({ record }) => capitalize(record.gender) },
      { header: 'refered by', value: ({ record }) => record.referredBy },
      { header: 'reffered person status', value: ({ record }) => statusText(record.referredPersonStatus) },
      { header: 'aadhar number', value: ({ record }) => record.personalKyc?.aadhaarNumber },
      { header: 'aadhar card front', image: true, value: ({ record }) => record.personalKyc?.aadhaarFrontUrl },
      { header: 'aadhar status [perfect / not perfect]', unverified: true },
      { header: 'pan card number', value: ({ record }) => record.personalKyc?.panNumber },
      { header: 'pan card front', image: true, value: ({ record }) => record.personalKyc?.panFrontUrl },
      { header: 'pan card status [perfect / not perfect]', unverified: true },
      { header: 'driving license number', value: ({ record }) => record.personalKyc?.dlNumber },
      { header: 'front image', image: true, value: ({ record }) => record.personalKyc?.dlFrontUrl },
      { header: 'DL status', unverified: true },
      { header: 'overall status', value: ({ record }) => statusText(record.status) },
      { header: 'aadhar valid', unverified: true },
      { header: 'pan card valid', unverified: true },
      { header: 'dL valid', unverified: true },
    ],
  },
  {
    sheetName: 'Bank KYC',
    getRows: (records) =>
      records.filter((r) => r.bankStatus === 'PENDING').map((record) => ({ record })),
    columns: [
      { header: 'Crew ID', value: ({ record }) => record.crewId },
      { header: 'status [Perfect / reject / approved]', value: ({ record }) => statusText(record.bankStatus) },
      { header: 'upi id', value: ({ record }) => record.bankKyc?.upiId },
      { header: 'status [valid / not valid]', unverified: true },
      { header: 'bank name', value: ({ record }) => record.bankKyc?.bankName },
      { header: 'bank account number', value: ({ record }) => record.bankKyc?.accountNumber },
      { header: 'account holder name', value: ({ record }) => record.bankKyc?.accountHolderName },
      { header: 'ifsc code', value: ({ record }) => record.bankKyc?.ifscCode },
      { header: 'branch', value: ({ record }) => record.bankKyc?.branchName },
      { header: 'status [valid / not valid]', unverified: true },
    ],
  },
  {
    sheetName: 'Vehicle KYC',
    // One row per vehicle, so a crew member with two vehicles gets two rows
    getRows: (records) =>
      records.flatMap((record) =>
        (record.vehicles || [])
          .filter((vehicle) => vehicle.status === 'PENDING')
          .map((vehicle) => ({ record, vehicle }))
      ),
    columns: [
      { header: 'Crew ID', value: ({ record }) => record.crewId },
      {
        header: 'service type [2w,3w,4w commercial,4w private]',
        value: ({ record, vehicle }) => serviceType(record, vehicle),
      },
      { header: 'rc number', value: ({ vehicle }) => vehicle.rcNumber },
      { header: 'chassis number', value: ({ vehicle }) => vehicle.chassisNumber },
      { header: 'maker class', value: ({ vehicle }) => vehicle.makerClass },
      { header: 'brand name', value: ({ vehicle }) => vehicle.brandName },
      { header: 'fuel type', value: ({ vehicle }) => vehicle.fuelType },
      { header: 'color', value: ({ vehicle }) => vehicle.vehicleColor },
      { header: 'seating [if given]', value: ({ vehicle }) => vehicle.passengerCapacity },
      { header: 'date of mfg', date: true, value: ({ vehicle }) => vehicle.dateOfManufacture },
      { header: 'date of reg', date: true, value: ({ vehicle }) => vehicle.registrationDate },
      { header: 'state of reg', value: ({ vehicle }) => vehicle.registrationState },
      { header: 'owner ship type', value: ({ vehicle }) => vehicle.ownershipType },
      { header: 'owner name', value: ({ record, vehicle }) => ownerName(record, vehicle) },
      { header: 'rc front photo', image: true, value: ({ vehicle }) => vehicle.rcFrontUrl },
      { header: 'rc back photo', image: true, value: ({ vehicle }) => vehicle.rcBackUrl },
      { header: 'rc status [perfect / not perfect]', unverified: true },
    ],
  },
];

// Text keeps every digit of Aadhaar / account numbers; missing values read as N/A
function toCellText(value) {
  const text = String(value ?? '').trim();
  return !text || text === '—' ? 'N/A' : text;
}

// Phone photos are ~3 MB each, so shrink them before embedding
async function loadImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Image request failed (${res.status})`);
  const blob = await res.blob();
  if (blob.type.includes('pdf')) return { pdf: true };

  const bitmap = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!jpeg) throw new Error('Image conversion failed');
    return { buffer: await jpeg.arrayBuffer(), width: canvas.width, height: canvas.height };
  } finally {
    bitmap.close();
  }
}

async function runWithLimit(tasks, limit) {
  const queue = [...tasks];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (queue.length > 0) await queue.shift()();
    })
  );
}

async function downloadWorkbook(workbook, filename) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(downloadUrl);
}

function addKycSheet(workbook, { sheetName, columns }, rows, onImageFailed) {
  const hasImages = columns.some((c) => c.image);
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }],
  });
  const border = Object.fromEntries(
    ['top', 'left', 'bottom', 'right'].map((side) => [side, { style: 'thin' }])
  );

  const headerRow = sheet.addRow(columns.map((c) => c.header));
  headerRow.height = 32;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });

  const imageTasks = [];

  for (const item of rows) {
    const row = sheet.addRow([]);
    if (hasImages) row.height = IMAGE_ROW_HEIGHT;

    columns.forEach((column, index) => {
      const cell = row.getCell(index + 1);
      cell.border = border;
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      if (column.unverified) return;

      const value = column.value(item);
      const date = column.date ? parseApiDate(value) : null;
      if (date) {
        cell.value = date;
        cell.numFmt = 'dd-mm-yyyy';
        return;
      }
      if (!column.image) {
        cell.value = toCellText(value);
        cell.numFmt = '@';
        return;
      }
      if (!value) {
        cell.value = 'Not uploaded';
        return;
      }
      imageTasks.push(async () => {
        try {
          const image = await loadImage(value);
          if (image.pdf) {
            cell.value = 'PDF - open in CS Admin';
            return;
          }
          const fit = Math.min(IMAGE_BOX.width / image.width, IMAGE_BOX.height / image.height);
          sheet.addImage(workbook.addImage({ buffer: image.buffer, extension: 'jpeg' }), {
            tl: { col: index + 0.03, row: row.number - 1 + 0.04 },
            ext: { width: image.width * fit, height: image.height * fit },
            editAs: 'oneCell',
          });
        } catch {
          onImageFailed();
          cell.value = 'Image failed to load';
        }
      });
    });
  }

  columns.forEach((column, index) => {
    const sheetColumn = sheet.getColumn(index + 1);
    if (column.image) {
      sheetColumn.width = IMAGE_COLUMN_WIDTH;
      return;
    }
    let longest = Math.min(column.header.length, 22);
    sheetColumn.eachCell((cell, rowNumber) => {
      if (rowNumber > 1 && !(cell.value instanceof Date)) longest = Math.max(longest, String(cell.value ?? '').length);
    });
    sheetColumn.width = Math.min(Math.max(longest + 3, column.date ? 13 : 0), 40);
  });

  return imageTasks;
}

// "Excel Report 02-01-2027 03-45 PM.xlsx" in IST; Windows does not allow ":" in file names
function reportFileName(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value])
  );
  return `Excel Report ${parts.day}-${parts.month}-${parts.year} ${parts.hour}-${parts.minute} ${parts.dayPeriod}.xlsx`;
}

/**
 * Downloads every pending KYC record, read fresh from the database.
 * Each sheet lists the crew members whose own section is pending.
 * @returns {Promise<{ rowCount: number, failedImages: number }>}
 */
export async function exportPendingKycToExcel() {
  const records = await getKycQueue();
  const sheets = SHEETS.map((config) => ({ config, rows: config.getRows(records) }));
  const rowCount = sheets.reduce((total, { rows }) => total + rows.length, 0);
  if (rowCount === 0) return { rowCount, failedImages: 0 };

  const now = new Date();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Happy Crew CS Admin';
  workbook.created = now;

  let failedImages = 0;
  const imageTasks = sheets.flatMap(({ config, rows }) =>
    addKycSheet(workbook, config, rows, () => {
      failedImages += 1;
    })
  );
  await runWithLimit(imageTasks, IMAGE_CONCURRENCY);

  await downloadWorkbook(workbook, reportFileName(now));
  return { rowCount, failedImages };
}
