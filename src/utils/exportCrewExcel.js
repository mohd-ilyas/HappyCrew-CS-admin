import ExcelJS from 'exceljs';
import { getFullKycRecordByCrewId } from '../services/csApi';

async function convertBlobToPngBuffer(blob) {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxSide = 720;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || 300) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 200) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(objectUrl);
          if (!pngBlob) {
            resolve(null);
            return;
          }
          pngBlob.arrayBuffer().then((buf) => resolve(buf)).catch(() => resolve(null));
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

async function fetchImageForExcel(url) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('pdf')) return null;

    const blob = await res.blob();
    const rawBuffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(rawBuffer);

    // Check PNG signature
    if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return { buffer: rawBuffer, extension: 'png' };
    }
    // Check JPEG signature
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { buffer: rawBuffer, extension: 'jpeg' };
    }
    // Convert WebP or other image formats via canvas to PNG so ExcelJS supports them
    const pngBuffer = await convertBlobToPngBuffer(blob);
    if (pngBuffer) {
      return { buffer: pngBuffer, extension: 'png' };
    }
    return null;
  } catch {
    return null;
  }
}

function styleSectionRow(sheet, title) {
  const row = sheet.addRow([title]);
  row.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF000000' },
  };
  return row;
}

function addKeyValueRow(sheet, label, value) {
  const row = sheet.addRow([label, value !== undefined && value !== null && value !== '' ? String(value) : '—']);
  row.getCell(1).font = { bold: true };
  row.alignment = { vertical: 'top', wrapText: true };
  return row;
}

async function addEmbeddedImageRow(workbook, sheet, label, url) {
  if (!url) {
    const row = sheet.addRow([label, 'Not Uploaded', '—']);
    row.getCell(1).font = { bold: true };
    return;
  }

  const imageData = await fetchImageForExcel(url);
  if (!imageData) {
    const row = sheet.addRow([label, 'Document Link (Preview outside image/CORS)', url]);
    row.getCell(1).font = { bold: true };
    row.getCell(3).value = { text: url, hyperlink: url };
    row.getCell(3).font = { color: { argb: 'FF0000FF' }, underline: true };
    row.alignment = { vertical: 'middle', wrapText: true };
    return;
  }

  const row = sheet.addRow([label, '', url]);
  row.height = 105;
  row.getCell(1).font = { bold: true };
  row.getCell(1).alignment = { vertical: 'middle', wrapText: true };
  row.getCell(3).value = { text: 'Open Original Image', hyperlink: url };
  row.getCell(3).font = { color: { argb: 'FF0000FF' }, underline: true };
  row.getCell(3).alignment = { vertical: 'middle' };

  const imageId = workbook.addImage({
    buffer: imageData.buffer,
    extension: imageData.extension,
  });

  const rowIndexZeroBased = row.number - 1;
  sheet.addImage(imageId, {
    tl: { col: 1, row: rowIndexZeroBased },
    ext: { width: 175, height: 120 },
  });
}

export async function downloadWorkbook(workbook, filename) {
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

export async function exportCrewKycToExcel(recordRow) {
  let record = recordRow;
  try {
    const fresh = await getFullKycRecordByCrewId(recordRow.crewId);
    if (fresh) record = fresh;
  } catch {
    // Fallback to in-memory record if fresh fetch fails
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Happy Crew CS Admin';
  workbook.created = new Date();

  // =========================================================================
  // SHEET 1: CREW OVERVIEW & PERSONAL KYC
  // =========================================================================
  const personalSheet = workbook.addWorksheet('Personal KYC');
  personalSheet.columns = [
    { width: 32 },
    { width: 32 },
    { width: 42 },
  ];

  styleSectionRow(personalSheet, `CREW PROFILE — ${record.crewId || '—'}`);
  addKeyValueRow(personalSheet, 'KYC ID', record.kycId);
  addKeyValueRow(personalSheet, 'Crew ID', record.crewId);
  addKeyValueRow(personalSheet, 'Full Name (as per Aadhaar)', record.fullName);
  addKeyValueRow(personalSheet, 'Mobile Number', record.mobile);
  addKeyValueRow(personalSheet, 'Email Address', record.email || 'NULL');
  addKeyValueRow(personalSheet, 'Username', record.username);
  addKeyValueRow(personalSheet, 'Gender', record.gender);
  addKeyValueRow(personalSheet, 'Date of Birth', record.dob);
  addKeyValueRow(personalSheet, 'Age', record.age);
  addKeyValueRow(personalSheet, 'Languages Known', record.languagesKnown);
  addKeyValueRow(personalSheet, 'Referral Code Used', record.referralCode || 'DIRECT');
  addKeyValueRow(personalSheet, 'Service Option', record.serviceOption);
  addKeyValueRow(personalSheet, 'Service Tier', record.serviceTier);
  addKeyValueRow(personalSheet, 'Account Status', record.accountStatus || 'ACTIVE');
  if (record.isBlocked && record.blockReason) {
    addKeyValueRow(personalSheet, 'Block Reason', record.blockReason);
  }

  personalSheet.addRow([]);
  styleSectionRow(personalSheet, 'PERSONAL KYC DETAILS');
  addKeyValueRow(personalSheet, 'Personal KYC Status', record.personalStatus || 'NULL');
  addKeyValueRow(
    personalSheet,
    'Personal Rejection Reason',
    record.rejectionReasons?.personal || '—'
  );
  addKeyValueRow(personalSheet, 'Aadhaar Number', record.personalKyc?.aadhaarNumber);
  addKeyValueRow(personalSheet, 'PAN Number', record.personalKyc?.panNumber);
  addKeyValueRow(personalSheet, 'Driving Licence Number', record.personalKyc?.dlNumber);

  personalSheet.addRow([]);
  styleSectionRow(personalSheet, 'PERSONAL KYC DOCUMENTS (IMAGES)');
  const personalDocs = [
    ['Profile Photo', record.personalKyc?.profilePhotoUrl || record.bankKyc?.profilePhotoUrl],
    ['Aadhaar Front', record.personalKyc?.aadhaarFrontUrl],
    ['Aadhaar Back', record.personalKyc?.aadhaarBackUrl],
    ['PAN Front', record.personalKyc?.panFrontUrl],
    ['PAN Back', record.personalKyc?.panBackUrl],
    ['Driving Licence Front', record.personalKyc?.dlFrontUrl],
    ['Driving Licence Back', record.personalKyc?.dlBackUrl],
    ['Fitness Certificate', record.personalKyc?.fitnessCertUrl],
    ['Police NOC', record.personalKyc?.policeNocUrl],
  ];
  for (const [label, url] of personalDocs) {
    await addEmbeddedImageRow(workbook, personalSheet, label, url);
  }

  // =========================================================================
  // SHEET 2: BANK KYC
  // =========================================================================
  const bankSheet = workbook.addWorksheet('Bank KYC');
  bankSheet.columns = [
    { width: 32 },
    { width: 34 },
    { width: 42 },
  ];

  styleSectionRow(bankSheet, 'BANK KYC DETAILS');
  addKeyValueRow(bankSheet, 'Bank KYC Status', record.bankStatus || 'NULL');
  addKeyValueRow(bankSheet, 'Bank Rejection Reason', record.rejectionReasons?.bank || '—');
  addKeyValueRow(bankSheet, 'UPI ID', record.bankKyc?.upiId);
  addKeyValueRow(bankSheet, 'Account Holder Name', record.bankKyc?.accountHolderName);
  addKeyValueRow(bankSheet, 'Account Number', record.bankKyc?.accountNumber);
  addKeyValueRow(bankSheet, 'IFSC Code', record.bankKyc?.ifscCode);
  addKeyValueRow(bankSheet, 'Bank Name', record.bankKyc?.bankName);
  addKeyValueRow(bankSheet, 'Branch Name', record.bankKyc?.branchName);

  // =========================================================================
  // SHEET 3: VEHICLES KYC
  // =========================================================================
  const vehicleSheet = workbook.addWorksheet('Vehicles KYC');
  vehicleSheet.columns = [
    { width: 34 },
    { width: 34 },
    { width: 42 },
  ];

  const vehicles =
    Array.isArray(record.vehicles) && record.vehicles.length > 0
      ? record.vehicles
      : record.vehicleKyc
        ? [record.vehicleKyc]
        : [];

  if (vehicles.length === 0) {
    styleSectionRow(vehicleSheet, 'NO VEHICLES SUBMITTED');
  } else {
    for (let i = 0; i < vehicles.length; i += 1) {
      const v = vehicles[i];
      const numLabel = v.serial || String(v.vehicleNumber || i + 1).padStart(2, '0');
      styleSectionRow(vehicleSheet, `VEHICLE ${numLabel} — ${v.vehicleCategory || 'VEHICLE'}`);
      addKeyValueRow(vehicleSheet, 'Vehicle KYC Status', v.status || record.vehicleStatus || 'PENDING');
      addKeyValueRow(vehicleSheet, 'Rejection Reason', v.reason || '—');
      addKeyValueRow(vehicleSheet, 'Category', v.vehicleCategory);
      addKeyValueRow(vehicleSheet, 'Sub Category', v.subCategory);
      addKeyValueRow(vehicleSheet, 'RC Number', v.rcNumber);
      addKeyValueRow(vehicleSheet, 'Chassis Number', v.chassisNumber);
      addKeyValueRow(vehicleSheet, 'Maker Class', v.makerClass);
      addKeyValueRow(vehicleSheet, 'Brand Name', v.brandName);
      addKeyValueRow(vehicleSheet, 'Date of Manufacture', v.dateOfManufacture);
      addKeyValueRow(vehicleSheet, 'Registration Date', v.registrationDate);
      addKeyValueRow(vehicleSheet, 'Fuel Type', v.fuelType);
      addKeyValueRow(vehicleSheet, 'Registration State', v.registrationState);
      addKeyValueRow(vehicleSheet, 'Vehicle Color', v.vehicleColor);
      addKeyValueRow(vehicleSheet, 'Passenger Capacity', v.passengerCapacity);
      addKeyValueRow(vehicleSheet, 'AC Available', v.acAvailable);
      addKeyValueRow(vehicleSheet, 'Ownership Type', v.ownershipType);
      if (String(v.ownershipType || '').toUpperCase().includes('FRIEND')) {
        addKeyValueRow(vehicleSheet, 'Owner Name', v.ownerName);
        addKeyValueRow(vehicleSheet, 'Owner Aadhaar', v.ownerAadharNumber);
        addKeyValueRow(vehicleSheet, 'Owner Mobile', v.ownerMobileNumber);
        addKeyValueRow(vehicleSheet, 'Owner Relationship', v.ownerRelationship);
        addKeyValueRow(vehicleSheet, 'Owner Consent', v.ownerConsent ? 'CONFIRMED' : 'PENDING');
      }
      if (String(v.ownershipType || '').toUpperCase().includes('RENT')) {
        addKeyValueRow(vehicleSheet, 'Rental Agency Name', v.rentalAgencyName);
        addKeyValueRow(vehicleSheet, 'Rental Agency Manager Name', v.rentalAgencyManagerName);
        addKeyValueRow(vehicleSheet, 'Rental Agency Number', v.rentalAgencyNumber);
        addKeyValueRow(vehicleSheet, 'Rental Agency Address', v.rentalAgencyAddress);
        addKeyValueRow(vehicleSheet, 'Agreement Expiry Date', v.agreementExpiryDate);
      }
      addKeyValueRow(vehicleSheet, 'Has Insurance', v.hasInsurance);
      addKeyValueRow(vehicleSheet, 'Insurance Acknowledgement', v.insuranceAcknowledgement);

      const vehicleDocs = [
        ['RC Upload (Front)', v.rcFrontUrl || v.rcUploadUrl || v.rcUrl],
        ['RC Upload (Back)', v.rcBackUrl],
        ['Vehicle Number Plate [Either Front or Back]', v.numberPlateUrl],
        ['Front View', v.frontViewUrl],
        ['Back View', v.backViewUrl],
        ['Left Side', v.leftSideUrl],
        ['Right Side', v.rightSideUrl],
        ['Front View with Rider', v.frontViewWithRiderUrl],
        ['Vehicle Inside Photo', v.insideViewUrl || v.vehicleInsideUrl],
        ['Vehicle Fitness Certificate', v.vehicleFitnessCertUrl],
        ['Insurance Document', v.insuranceDocUrl || v.insuranceUrl],
        ['Rental Agency Agreement', v.rentalAgencyAgreementUrl],
      ];

      for (const [label, url] of vehicleDocs) {
        if (
          url ||
          (!label.includes('Inside') &&
            !label.includes('Fitness') &&
            !label.includes('Insurance') &&
            !label.includes('Rental'))
        ) {
          await addEmbeddedImageRow(workbook, vehicleSheet, label, url);
        }
      }
      vehicleSheet.addRow([]);
    }
  }

  const safeName = (record.fullName || 'CREW').replace(/[^A-Z0-9]+/gi, '_').replace(/^_+|_+$/g, '');
  const filename = `${record.crewId || 'CREW'}_${safeName}_KYC_Export.xlsx`;
  await downloadWorkbook(workbook, filename);
}
