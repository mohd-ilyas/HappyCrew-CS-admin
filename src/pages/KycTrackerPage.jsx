import React, { useRef, useState } from 'react';
import { Download, Eye, X } from 'lucide-react';
import {
  getFullKycRecordByCrewId,
  toggleCrewStatus,
  updateKycStatusByCrewId,
} from '../services/csApi';
import { exportCrewKycToExcel } from '../utils/exportCrewExcel';
import { exportKycSectionToExcel } from '../utils/exportKycSheets';

const SECTION_EXPORTS = [
  { section: 'personal', label: 'Personal Excel' },
  { section: 'bank', label: 'Bank Excel' },
  { section: 'vehicle', label: 'Vehicle Excel' },
];

function isFriendsFamilyOwnership(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized.includes('friend');
}

function isRentOwnership(value) {
  return String(value || '').trim().toLowerCase() === 'rent';
}

export default function KycTrackerPage({
  records,
  setRecords,
  onAddHistoryLog,
  onPersonalApproved,
  onSectionUpdated,
  onMutationStart,
  onMutationEnd,
}) {
  const [personalModal, setPersonalModal] = useState(null);
  const [bankModal, setBankModal] = useState(null);
  const [vehicleModal, setVehicleModal] = useState(null);
  const [rejectModal, setRejectModal] = useState(null); // { record, section: 'personal' | 'bank' | 'vehicle' }
  const [blockModal, setBlockModal] = useState(null); // record being blocked
  const [blockReason, setBlockReason] = useState('');
  const [previewImage, setPreviewImage] = useState(null); // { label, src }
  const [reason, setReason] = useState('');
  const [loadingModal, setLoadingModal] = useState(false);
  const [modalError, setModalError] = useState('');
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [selectedExportCrewId, setSelectedExportCrewId] = useState('');
  const [exportingCrew, setExportingCrew] = useState(false);
  const [exportingSection, setExportingSection] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  const modalFetchSeqRef = useRef(0);

  const handleSectionExport = async ({ section, label }) => {
    setExportingSection(section);
    setExportMessage('');
    // Each pause lasts 8s, so renew it to keep background sync from slowing the export
    onMutationStart?.();
    const pauseTimer = setInterval(() => onMutationStart?.(), 5000);
    try {
      const { rowCount, failedImages } = await exportKycSectionToExcel(section);
      if (rowCount === 0) {
        setExportMessage(`${label}: no submitted records to export.`);
      } else if (failedImages > 0) {
        setExportMessage(
          `${label}: downloaded, but ${failedImages} image(s) failed to load. Try again.`
        );
      }
    } catch (err) {
      setExportMessage(`${label} failed: ${err.message || 'please try again.'}`);
    } finally {
      clearInterval(pauseTimer);
      onMutationEnd?.();
      setExportingSection('');
    }
  };

  const livePersonalRecord = personalModal
    ? records.find((r) => r.crewId === personalModal.crewId)
    : null;
  const activePersonalModal = personalModal
    ? livePersonalRecord
      ? { ...personalModal, ...livePersonalRecord, ...(livePersonalRecord.personalKyc || {}) }
      : personalModal
    : null;

  const liveBankRecord = bankModal
    ? records.find((r) => r.crewId === bankModal.crewId)
    : null;
  const activeBankModal = bankModal
    ? liveBankRecord
      ? { ...bankModal, ...liveBankRecord, ...(liveBankRecord.bankKyc || {}) }
      : bankModal
    : null;

  const liveVehicleRecord = vehicleModal
    ? records.find((r) => r.crewId === vehicleModal.crewId)
    : null;
  const activeVehicleMatch =
    liveVehicleRecord && vehicleModal
      ? (liveVehicleRecord.vehiclesList || liveVehicleRecord.vehicles || []).find(
          (v) => v.vehicleId === vehicleModal.vehicleId
        ) ||
        liveVehicleRecord.vehicleKyc ||
        {}
      : null;
  const activeVehicleModal = vehicleModal
    ? liveVehicleRecord
      ? {
          ...vehicleModal,
          ...liveVehicleRecord,
          ...(activeVehicleMatch || {}),
          vehicleStatus: activeVehicleMatch?.status || liveVehicleRecord.vehicleStatus,
        }
      : vehicleModal
    : null;

  const updateRecord = (crewId, updated) => {
    setRecords((prev) =>
      prev.map((r) => (r.crewId === crewId ? { ...r, ...updated } : r))
    );
  };

  const handleOpenPersonal = (row) => {
    setModalError('');
    setPersonalModal({ ...row, ...(row.personalKyc || {}) });
    const reqSeq = ++modalFetchSeqRef.current;
    setLoadingModal(true);
    getFullKycRecordByCrewId(row.crewId)
      .then((fresh) => {
        if (!fresh || modalFetchSeqRef.current !== reqSeq) return;
        updateRecord(row.crewId, fresh);
        setPersonalModal((prev) =>
          prev && prev.crewId === row.crewId
            ? { ...fresh, ...(fresh.personalKyc || {}) }
            : prev
        );
      })
      .catch(() => {})
      .finally(() => {
        if (modalFetchSeqRef.current === reqSeq) setLoadingModal(false);
      });
  };

  const handleOpenBank = (row) => {
    setModalError('');
    setBankModal({ ...row, ...(row.bankKyc || {}) });
    const reqSeq = ++modalFetchSeqRef.current;
    setLoadingModal(true);
    getFullKycRecordByCrewId(row.crewId)
      .then((fresh) => {
        if (!fresh || modalFetchSeqRef.current !== reqSeq) return;
        updateRecord(row.crewId, fresh);
        setBankModal((prev) =>
          prev && prev.crewId === row.crewId
            ? { ...fresh, ...(fresh.bankKyc || {}) }
            : prev
        );
      })
      .catch(() => {})
      .finally(() => {
        if (modalFetchSeqRef.current === reqSeq) setLoadingModal(false);
      });
  };

  const handleOpenVehicle = (row, vehicleOverride = null) => {
    setModalError('');
    const target = vehicleOverride || (row.vehiclesList && row.vehiclesList[0]) || row.vehicleKyc || {};
    setVehicleModal({
      ...row,
      ...target,
      vehicleStatus: target.status || row.vehicleStatus,
    });
    const reqSeq = ++modalFetchSeqRef.current;
    setLoadingModal(true);
    getFullKycRecordByCrewId(row.crewId)
      .then((fresh) => {
        if (!fresh || modalFetchSeqRef.current !== reqSeq) return;
        updateRecord(row.crewId, fresh);
        const freshTarget =
          (fresh.vehiclesList || fresh.vehicles || []).find(
            (v) => v.vehicleId === target.vehicleId
          ) ||
          (fresh.vehiclesList && fresh.vehiclesList[0]) ||
          fresh.vehicleKyc ||
          {};
        setVehicleModal((prev) =>
          prev && prev.crewId === row.crewId
            ? {
                ...fresh,
                ...freshTarget,
                vehicleStatus: freshTarget.status || fresh.vehicleStatus,
              }
            : prev
        );
      })
      .catch(() => {})
      .finally(() => {
        if (modalFetchSeqRef.current === reqSeq) setLoadingModal(false);
      });
  };

  const handleApprove = async (record, section) => {
    if (record.isBlocked || record.accountStatus === 'BLOCKED') {
      setModalError('Account is blocked. Unblock the account before approving or rejecting KYC.');
      return;
    }
    if ((section === 'bank' || section === 'vehicle') && record.personalStatus !== 'APPROVED') {
      setModalError('Personal KYC needs to be approved to approve or reject Bank KYC or Vehicle KYC.');
      return;
    }

    const statusField =
      section === 'personal'
        ? 'personalStatus'
        : section === 'bank'
          ? 'bankStatus'
          : 'vehicleStatus';
    const prevSnapshot = { ...record };

    const nowIst = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    // Optimistic instant UI update & modal close
    const nextVehicles =
      section === 'vehicle' && Array.isArray(record.vehicles)
        ? record.vehicles.map((v) =>
            v.vehicleId === record.vehicleId ? { ...v, status: 'APPROVED', reason: '' } : v
          )
        : record.vehicles;

    const nextVehicleStatus =
      section === 'vehicle' && Array.isArray(nextVehicles)
        ? nextVehicles.some((v) => v.status === 'PENDING')
          ? 'PENDING'
          : nextVehicles.some((v) => v.status === 'APPROVED')
            ? 'APPROVED'
            : 'REJECTED'
        : undefined;

    updateRecord(record.crewId, {
      [statusField]: nextVehicleStatus || 'APPROVED',
      ...(nextVehicles ? { vehicles: nextVehicles, vehiclesList: nextVehicles } : {}),
      reviewedAt: nowIst,
    });
    onAddHistoryLog?.({
      id: `${Date.now()}-${section}`,
      crewId: record.crewId,
      fullName: record.fullName,
      section: section.toUpperCase(),
      action: 'APPROVED',
      reason: '',
      createdAtMs: Date.now(),
      reviewedAt: nowIst,
    });
    if (section === 'personal') {
      setPersonalModal(null);
      onPersonalApproved?.(record);
    }
    if (section === 'bank') setBankModal(null);
    if (section === 'vehicle') setVehicleModal(null);
    onSectionUpdated?.(record, section, 'APPROVED', nextVehicles);

    onMutationStart?.();
    try {
      const updated = await updateKycStatusByCrewId(record.crewId, {
        section,
        status: 'APPROVED',
        vehicleId: section === 'vehicle' ? record.vehicleId : undefined,
      });
      updateRecord(record.crewId, updated);
    } catch (err) {
      updateRecord(record.crewId, prevSnapshot);
      setModalError(err.message || `Failed to approve ${section} KYC.`);
    } finally {
      onMutationEnd?.();
    }
  };

  const openReject = (record, section) => {
    if (record.isBlocked || record.accountStatus === 'BLOCKED') {
      setModalError('Account is blocked. Unblock the account before approving or rejecting KYC.');
      return;
    }
    if ((section === 'bank' || section === 'vehicle') && record.personalStatus !== 'APPROVED') {
      setModalError('Personal KYC needs to be approved to approve or reject Bank KYC or Vehicle KYC.');
      return;
    }
    setReason('');
    setRejectModal({ record, section });
  };

  const handleSubmitReject = async (e) => {
    e.preventDefault();
    if (!reason.trim() || !rejectModal) return;

    const { record, section } = rejectModal;
    const trimmedReason = reason.trim();
    const statusField =
      section === 'personal'
        ? 'personalStatus'
        : section === 'bank'
          ? 'bankStatus'
          : 'vehicleStatus';
    const prevSnapshot = { ...record };

    const nowIst = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    // Optimistic instant UI update & modal close
    const nextVehicles =
      section === 'vehicle' && Array.isArray(record.vehicles)
        ? record.vehicles.map((v) =>
            v.vehicleId === record.vehicleId ? { ...v, status: 'REJECTED', reason: trimmedReason } : v
          )
        : record.vehicles;

    const nextVehicleStatus =
      section === 'vehicle' && Array.isArray(nextVehicles)
        ? nextVehicles.some((v) => v.status === 'PENDING')
          ? 'PENDING'
          : nextVehicles.some((v) => v.status === 'APPROVED')
            ? 'APPROVED'
            : 'REJECTED'
        : undefined;

    updateRecord(record.crewId, {
      [statusField]: nextVehicleStatus || 'REJECTED',
      ...(nextVehicles ? { vehicles: nextVehicles, vehiclesList: nextVehicles } : {}),
      status: 'REJECTED',
      rejectionReason: `${section.toUpperCase()}: ${trimmedReason}`,
      reviewedAt: nowIst,
    });
    onAddHistoryLog?.({
      id: `${Date.now()}-${section}`,
      crewId: record.crewId,
      fullName: record.fullName,
      section: section.toUpperCase(),
      action: 'REJECTED',
      reason: trimmedReason,
      createdAtMs: Date.now(),
      reviewedAt: nowIst,
    });
    setRejectModal(null);
    setPersonalModal(null);
    setBankModal(null);
    setVehicleModal(null);
    setReason('');
    onSectionUpdated?.(record, section, 'REJECTED', nextVehicles);

    onMutationStart?.();
    try {
      const updated = await updateKycStatusByCrewId(record.crewId, {
        section,
        status: 'REJECTED',
        reason: trimmedReason,
        vehicleId: section === 'vehicle' ? record.vehicleId : undefined,
      });
      updateRecord(record.crewId, updated);
    } catch (err) {
      updateRecord(record.crewId, prevSnapshot);
      setModalError(err.message || `Failed to reject ${section} KYC.`);
    } finally {
      onMutationEnd?.();
    }
  };

  const handleToggleBlock = async (row) => {
    if (row.accountStatus === 'ACTIVE') {
      setBlockReason('');
      setBlockModal(row);
      return;
    }

    // Unblock immediately
    updateRecord(row.crewId, { accountStatus: 'ACTIVE', isBlocked: false, blockReason: '' });
    onAddHistoryLog?.({
      id: `${Date.now()}-account-unblock`,
      crewId: row.crewId,
      fullName: row.fullName,
      section: 'ACCOUNT',
      action: 'UNBLOCKED',
      reason: '',
      createdAtMs: Date.now(),
      reviewedAt: new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    });
    try {
      await toggleCrewStatus(row.crewId, { status: 'ACTIVE', reason: '' });
    } catch {
      updateRecord(row.crewId, { accountStatus: 'BLOCKED', isBlocked: true });
    }
  };

  const handleSubmitBlock = async (e) => {
    e.preventDefault();
    if (!blockReason.trim() || !blockModal) return;
    const row = blockModal;
    const trimmed = blockReason.trim();

    updateRecord(row.crewId, {
      accountStatus: 'BLOCKED',
      isBlocked: true,
      blockReason: trimmed,
    });
    onAddHistoryLog?.({
      id: `${Date.now()}-account-block`,
      crewId: row.crewId,
      fullName: row.fullName,
      section: 'ACCOUNT',
      action: 'BLOCKED',
      reason: trimmed,
      createdAtMs: Date.now(),
      reviewedAt: new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    });
    setBlockModal(null);
    setBlockReason('');

    try {
      await toggleCrewStatus(row.crewId, { status: 'BLOCKED', reason: trimmed });
    } catch {
      updateRecord(row.crewId, { accountStatus: 'ACTIVE', isBlocked: false, blockReason: '' });
    }
  };

  const filteredRecords = records.filter((r) => {
    if (statusFilter === 'BLOCKED') {
      return Boolean(r.isBlocked || r.accountStatus === 'BLOCKED');
    }
    if (statusFilter === 'APPROVED') {
      return r.personalStatus === 'APPROVED';
    }
    if (statusFilter === 'REJECTED') {
      return r.personalStatus === 'REJECTED';
    }
    // Default: PENDING (any pending KYC section)
    const hasVehicles = Array.isArray(r.vehicles) && r.vehicles.length > 0;
    const effectiveVehicleStatus = hasVehicles ? r.vehicleStatus : null;
    return (
      r.personalStatus === 'PENDING' ||
      r.bankStatus === 'PENDING' ||
      effectiveVehicleStatus === 'PENDING'
    );
  });

  const emptyMessageByFilter = {
    PENDING: 'All KYC requests have been reviewed.',
    APPROVED: 'No approved personal KYC accounts found.',
    REJECTED: 'No rejected personal KYC accounts found.',
    BLOCKED: 'No blocked accounts found.',
  };

  const statusBadge = (status) => {
    if (!status) {
      return (
        <span className="text-[9px] font-bold px-1 border border-black/40 bg-neutral-100 text-neutral-500 uppercase">
          NULL
        </span>
      );
    }
    return (
      <span
        className={`text-[9px] font-bold px-1 border border-black uppercase ${
          status === 'APPROVED'
            ? 'bg-black text-white'
            : status === 'PENDING'
              ? 'bg-white text-black'
              : 'bg-neutral-200 text-black'
        }`}
      >
        {status}
      </span>
    );
  };

  return (
    <div>
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">03 KYC Tracker</h2>
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="kyc-tracker-status-filter"
            className="font-mono text-[10px] font-bold uppercase"
          >
            FILTER:
          </label>
          <select
            id="kyc-tracker-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-black bg-white px-2 py-0.5 font-mono text-[11px] font-bold uppercase cursor-pointer focus:outline-none"
          >
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="BLOCKED">Blocked</option>
          </select>
          <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
            {statusFilter}: {String(filteredRecords.length).padStart(2, '0')}
          </span>

          <span className="hidden sm:inline font-mono text-neutral-400">|</span>

          <select
            id="kyc-tracker-export-crew"
            value={selectedExportCrewId}
            onChange={(e) => setSelectedExportCrewId(e.target.value)}
            aria-label="Select crew member to export"
            className="border border-black bg-white px-2 py-0.5 font-mono text-[11px] uppercase cursor-pointer focus:outline-none max-w-[220px]"
          >
            <option value="">Select Crew to Export...</option>
            {records.map((r) => (
              <option key={r.crewId} value={r.crewId}>
                {r.crewId} — {r.fullName}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!selectedExportCrewId || exportingCrew}
            onClick={async () => {
              const target = records.find((r) => r.crewId === selectedExportCrewId);
              if (!target || exportingCrew) return;
              setExportingCrew(true);
              try {
                await exportCrewKycToExcel(target);
              } finally {
                setExportingCrew(false);
              }
            }}
            className="inline-flex items-center gap-1 border border-black bg-black text-white px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase cursor-pointer hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download size={12} />
            <span>{exportingCrew ? 'Exporting...' : 'Export Excel'}</span>
          </button>
        </div>
      </div>

      {exportMessage && (
        <div
          role="alert"
          className="border border-black bg-neutral-100 px-3 py-2 mb-3 font-mono text-[11px] font-bold"
        >
          {exportMessage}
        </div>
      )}

      {/* 8-Column Main Table (Personal → Bank → Vehicle) */}
      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            {/* Section exports sit directly above their KYC columns */}
            <tr className="bg-neutral-50 border-b border-black">
              <td colSpan={4} className="p-2 border-r border-black" />
              {SECTION_EXPORTS.map((item) => (
                <td key={item.section} className="p-2 border-r border-black text-center">
                  <button
                    type="button"
                    disabled={Boolean(exportingSection)}
                    onClick={() => handleSectionExport(item)}
                    title={`Download ${item.label} for all crew`}
                    className="inline-flex items-center gap-1 whitespace-nowrap border border-black bg-white px-2 py-1 text-[10px] font-bold uppercase cursor-pointer hover:bg-black hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Download size={12} />
                    <span>{exportingSection === item.section ? 'Exporting...' : item.label}</span>
                  </button>
                </td>
              ))}
              <td className="p-2" />
            </tr>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2.5 border-r border-white/25">KYC ID</th>
              <th className="p-2.5 border-r border-white/25">Crew ID</th>
              <th className="p-2.5 border-r border-white/25">Full Name as per Aadhar</th>
              <th className="p-2.5 border-r border-white/25">Mobile Number</th>
              <th className="p-2.5 border-r border-white/25 text-center">Personal KYC</th>
              <th className="p-2.5 border-r border-white/25 text-center">Bank KYC</th>
              <th className="p-2.5 border-r border-white/25 text-center">Vehicle KYC</th>
              <th className="p-2.5 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-neutral-500 uppercase">
                  {emptyMessageByFilter[statusFilter]}
                </td>
              </tr>
            ) : (
              filteredRecords.map((row, idx) => (
                <tr key={row.id} className={`border-t border-black ${idx % 2 ? 'bg-neutral-50' : ''}`}>
                  <td className="p-2.5 border-r border-black font-bold">{row.kycId}</td>
                  <td className="p-2.5 border-r border-black">{row.crewId}</td>
                  <td className="p-2.5 border-r border-black font-semibold">{row.fullName}</td>
                  <td className="p-2.5 border-r border-black">{row.mobile}</td>
                  <td className="p-2.5 border-r border-black text-center">
                    <button
                      disabled={!row.personalStatus}
                      onClick={() => handleOpenPersonal(row)}
                      className="inline-flex items-center gap-1 border border-black px-2 py-1 hover:bg-black hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Verify Personal KYC"
                    >
                      <Eye size={14} />
                      {statusBadge(row.personalStatus)}
                    </button>
                  </td>
                  <td className="p-2.5 border-r border-black text-center">
                    <button
                      disabled={!row.bankStatus}
                      onClick={() => handleOpenBank(row)}
                      className="inline-flex items-center gap-1 border border-black px-2 py-1 hover:bg-black hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Verify Bank KYC"
                    >
                      <Eye size={14} />
                      {statusBadge(row.bankStatus)}
                    </button>
                  </td>
                  <td className="p-2.5 border-r border-black text-center">
                    {Array.isArray(row.vehicles) && row.vehicles.length > 0 ? (
                      <div className="flex flex-col items-center gap-1.5">
                        {row.vehicles.map((v, vIdx) => (
                          <button
                            key={v.vehicleId || vIdx}
                            onClick={() => handleOpenVehicle(row, v)}
                            className="inline-flex items-center gap-1.5 border border-black px-2 py-1 hover:bg-black hover:text-white cursor-pointer w-full justify-center"
                            title={`Verify Vehicle ${v.serial || vIdx + 1} (${v.regNumber || '—'})`}
                          >
                            {row.vehicles.length > 1 && (
                              <span className="text-[9px] font-bold">{v.serial || String(vIdx + 1).padStart(2, '0')}</span>
                            )}
                            <Eye size={14} />
                            {statusBadge(v.status || row.vehicleStatus)}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button
                        disabled
                        className="inline-flex items-center gap-1 border border-black px-2 py-1 opacity-40 cursor-not-allowed"
                        title="No vehicles submitted"
                      >
                        <Eye size={14} />
                        {statusBadge(null)}
                      </button>
                    )}
                  </td>
                  <td className="p-2.5 text-center">
                    <button
                      onClick={() => handleToggleBlock(row)}
                      className={`px-3 py-1 text-[10px] font-bold uppercase border border-black cursor-pointer ${
                        row.accountStatus === 'ACTIVE'
                          ? 'bg-white text-black hover:bg-black hover:text-white'
                          : 'bg-black text-white'
                      }`}
                    >
                      {row.accountStatus === 'ACTIVE' ? 'Block' : 'Blocked'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ==================== 1. PERSONAL KYC MODAL ==================== */}
      {activePersonalModal && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0 z-10">
              <span>Personal KYC — {activePersonalModal.kycId}</span>
              <button onClick={() => setPersonalModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-4 font-mono text-xs">
              {loadingModal && (
                <div className="p-2 text-center uppercase border border-black bg-neutral-50">
                  Fetching Personal KYC for {activePersonalModal.crewId}...
                </div>
              )}
              {modalError && (
                <div className="p-2 uppercase border border-black bg-neutral-100">{modalError}</div>
              )}

              <div className="border border-black p-3 space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-3 items-start">
                  <div className="flex-1 w-full space-y-2.5">
                    <Field label="Full Name as per Aadhar" value={activePersonalModal.fullName} />
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Mobile Number" value={activePersonalModal.mobile} />
                      <Field
                        label="Gmail [Optional]"
                        value={activePersonalModal.gmail || activePersonalModal.email || 'NULL'}
                      />
                    </div>
                    <Field label="UserName" value={activePersonalModal.username} />
                  </div>

                  {/* Top-Right Passport Size Live Profile Photo */}
                  <div className="w-28 shrink-0 self-center sm:self-start">
                    <span className="block font-bold mb-1 text-[10px] uppercase text-center">
                      Live Photo
                    </span>
                    {activePersonalModal.profilePhotoUrl ? (
                      <div
                        className="relative group cursor-pointer border-2 border-black bg-neutral-50 w-28 h-36 overflow-hidden"
                        onClick={() =>
                          setPreviewImage({
                            label: 'Live Profile Photo',
                            src: activePersonalModal.profilePhotoUrl,
                          })
                        }
                        title="Preview Live Profile Photo"
                      >
                        <img
                          key={activePersonalModal.profilePhotoUrl}
                          src={activePersonalModal.profilePhotoUrl}
                          alt="Live Profile Photo"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="bg-white border border-black p-1 text-black">
                            <Eye size={14} />
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="w-28 h-36 border-2 border-dashed border-black/50 bg-neutral-50 flex items-center justify-center text-[10px] text-neutral-500 text-center p-2 uppercase">
                        No Live Photo
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <Field label="DOB" value={activePersonalModal.dob} />
                  <Field
                    label="AGE"
                    value={activePersonalModal.age || computeAgeFromDob(activePersonalModal.dob)}
                  />
                  <Field label="Your Gender" value={activePersonalModal.gender} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field
                    label="Languages Known"
                    value={
                      activePersonalModal.languagesKnown ||
                      (Array.isArray(activePersonalModal.languages)
                        ? activePersonalModal.languages.join(', ')
                        : '')
                    }
                  />
                  <Field label="Referral Code [If any]" value={activePersonalModal.referralCode} />
                </div>
              </div>

              <div className="border border-black p-3 space-y-3">
                <div className="space-y-2">
                  <Field
                    label="Aadhar card Number"
                    value={activePersonalModal.aadharNumber || activePersonalModal.aadhaarNumber}
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <DocPreview
                      onPreview={setPreviewImage}
                      label="Aadhar card Upload (Front)"
                      src={activePersonalModal.aadharFrontUrl || activePersonalModal.aadhaarFrontUrl}
                    />
                    <DocPreview
                      onPreview={setPreviewImage}
                      label="Aadhar card Upload (Back)"
                      src={activePersonalModal.aadharBackUrl || activePersonalModal.aadhaarBackUrl}
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-black/20">
                  <Field label="Pan card Number" value={activePersonalModal.panNumber} />
                  <div className="grid grid-cols-2 gap-2.5">
                    <DocPreview onPreview={setPreviewImage} label="Pan card Upload (Front)" src={activePersonalModal.panFrontUrl} />
                    <DocPreview onPreview={setPreviewImage} label="Pan card Upload (Back)" src={activePersonalModal.panBackUrl} />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-black/20">
                  <Field label="Driving License Number" value={activePersonalModal.dlNumber} />
                  <div className="grid grid-cols-2 gap-2.5">
                    <DocPreview onPreview={setPreviewImage} label="DL Upload (Front)" src={activePersonalModal.dlFrontUrl} />
                    <DocPreview onPreview={setPreviewImage} label="DL Upload (Back)" src={activePersonalModal.dlBackUrl} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-black/20">
                  <DocPreview onPreview={setPreviewImage} label="Fitness Certificate Upload" src={activePersonalModal.fitnessCertUrl} />
                  <DocPreview onPreview={setPreviewImage} label="Police NOC Certificate Upload" src={activePersonalModal.policeNocUrl} />
                </div>
              </div>

              <ModalActionButtons
                isApproved={activePersonalModal.personalStatus === 'APPROVED'}
                isBlocked={Boolean(activePersonalModal.isBlocked || activePersonalModal.accountStatus === 'BLOCKED')}
                onApprove={() => handleApprove(activePersonalModal, 'personal')}
                onReject={() => openReject(activePersonalModal, 'personal')}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. BANK KYC MODAL ==================== */}
      {activeBankModal && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0 z-10">
              <span>Bank KYC — {activeBankModal.kycId}</span>
              <button onClick={() => setBankModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-3 font-mono text-xs">
              {loadingModal && (
                <div className="p-2 text-center uppercase border border-black bg-neutral-50">
                  Fetching Bank KYC for {activeBankModal.crewId}...
                </div>
              )}
              {modalError && (
                <div className="p-2 uppercase border border-black bg-neutral-100">{modalError}</div>
              )}

              <div className="border border-black p-3 space-y-3">
                <Field label="UPI ID [For PayOuts]" value={activeBankModal.upiId} />

                <div className="pt-2 border-t border-black/20 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase text-neutral-600">
                    Bank Account Details
                  </div>
                  <Field
                    label="Bank Holder Name"
                    value={activeBankModal.bankHolderName || activeBankModal.accountHolderName}
                  />
                  <Field label="Account Number" value={activeBankModal.accountNumber} />
                  <div className="grid grid-cols-2 gap-2.5">
                    <Field label="IFSC Code" value={activeBankModal.ifscCode} />
                    <Field label="Bank Name" value={activeBankModal.bankName} />
                  </div>
                </div>
              </div>

              <ModalActionButtons
                isApproved={activeBankModal.bankStatus === 'APPROVED'}
                isBlocked={Boolean(activeBankModal.isBlocked || activeBankModal.accountStatus === 'BLOCKED')}
                requiresPersonalApproval={activeBankModal.personalStatus !== 'APPROVED'}
                onApprove={() => handleApprove(activeBankModal, 'bank')}
                onReject={() => openReject(activeBankModal, 'bank')}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. VEHICLE KYC MODAL ==================== */}
      {activeVehicleModal && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0 z-10">
              <span>
                Vehicle KYC — {activeVehicleModal.kycId} • Vehicle {activeVehicleModal.serial || '01'} (
                {activeVehicleModal.vehicleStatus || 'PENDING'})
              </span>
              <button onClick={() => setVehicleModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-4 font-mono text-xs">
              {loadingModal && (
                <div className="p-2 text-center uppercase border border-black bg-neutral-50">
                  Fetching Vehicle KYC for {activeVehicleModal.crewId}...
                </div>
              )}
              {modalError && (
                <div className="p-2 uppercase border border-black bg-neutral-100">{modalError}</div>
              )}

              {/* RC & Registration */}
              <div className="border border-black p-3 space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Vehicle Category" value={activeVehicleModal.vehicleCategory} />
                  <Field label="Sub Category (Bike/Scooty/Auto/Car)" value={activeVehicleModal.subCategory} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="RC Number" value={activeVehicleModal.rcNumber} />
                  <Field label="Chassis Number" value={activeVehicleModal.chassisNumber} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Maker Class as per RC" value={activeVehicleModal.makerClass} />
                  <Field label="Brand Name" value={activeVehicleModal.brandName} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Date of Manufacture" value={activeVehicleModal.dateOfManufacture} />
                  <Field label="Registration Date" value={activeVehicleModal.registrationDate} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Fuel Type" value={activeVehicleModal.fuelType} />
                  <Field label="Registration State" value={activeVehicleModal.registrationState} />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <Field label="Passenger Capacity" value={activeVehicleModal.passengerCapacity} />
                  <Field label="Vehicle Color" value={activeVehicleModal.vehicleColor} />
                  <Field label="AC Available" value={activeVehicleModal.acAvailable} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <DocPreview
                    onPreview={setPreviewImage}
                    label="RC Upload (Front)"
                    src={activeVehicleModal.rcFrontUrl || activeVehicleModal.rcUploadUrl}
                  />
                  <DocPreview
                    onPreview={setPreviewImage}
                    label="RC Upload (Back)"
                    src={activeVehicleModal.rcBackUrl}
                  />
                </div>
              </div>

              {/* Ownership (Own | Friends / Family | Rent) */}
              <div className="border border-black p-3 space-y-2.5">
                <Field label="Ownership Type" value={activeVehicleModal.ownershipType} />

                {/* Owner Details (if Own / Friends / Family) */}
                {(String(activeVehicleModal.ownershipType || '').trim().toUpperCase() === 'OWN' ||
                  isFriendsFamilyOwnership(activeVehicleModal.ownershipType) ||
                  activeVehicleModal.ownerName) && (
                  <div className="space-y-2.5 pt-2 border-t border-black/20">
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Owner Name" value={activeVehicleModal.ownerName} />
                      <Field label="Owner Aadhar Number" value={activeVehicleModal.ownerAadharNumber} />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Owner Mobile Number" value={activeVehicleModal.ownerMobileNumber} />
                      <Field label="Owner Relationship" value={activeVehicleModal.ownerRelationship} />
                    </div>
                    <Field
                      label="Owner Consent"
                      value={
                        activeVehicleModal.ownerConsent !== undefined
                          ? activeVehicleModal.ownerConsent
                            ? 'CONFIRMED'
                            : 'PENDING'
                          : null
                      }
                    />
                  </div>
                )}

                {/* Rental Agency Details (if Rent) */}
                {(isRentOwnership(activeVehicleModal.ownershipType) || activeVehicleModal.rentalAgencyName) && (
                  <div className="space-y-2.5 pt-2 border-t border-black/20">
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Rental Agency Name" value={activeVehicleModal.rentalAgencyName} />
                      <Field label="Rental Agency Manager Name" value={activeVehicleModal.rentalAgencyManagerName} />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Rental Agency Number" value={activeVehicleModal.rentalAgencyNumber} />
                      <Field label="Agreement Expiry Date" value={activeVehicleModal.agreementExpiryDate} />
                    </div>
                    <Field label="Rental Agency Address" value={activeVehicleModal.rentalAgencyAddress} />
                    <DocPreview onPreview={setPreviewImage} label="Rental Agency Agreement" src={activeVehicleModal.rentalAgencyAgreementUrl} />
                  </div>
                )}
              </div>

              {/* Vehicle Photos */}
              <div className="border border-black p-3">
                <div className="text-[10px] font-bold uppercase mb-2">Vehicle Photos</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <DocPreview
                    onPreview={setPreviewImage}
                    label="Vehicle Number Plate [Either Front or Back]"
                    src={activeVehicleModal.numberPlateUrl}
                  />
                  <DocPreview onPreview={setPreviewImage} label="Front View" src={activeVehicleModal.frontViewUrl} />
                  <DocPreview onPreview={setPreviewImage} label="Back View" src={activeVehicleModal.backViewUrl} />
                  <DocPreview onPreview={setPreviewImage} label="Left Side" src={activeVehicleModal.leftSideUrl} />
                  <DocPreview onPreview={setPreviewImage} label="Right Side" src={activeVehicleModal.rightSideUrl} />
                  <DocPreview onPreview={setPreviewImage} label="Front View with Rider" src={activeVehicleModal.frontViewWithRiderUrl} />
                  {(activeVehicleModal.insideViewUrl ||
                    activeVehicleModal.vehicleInsideUrl ||
                    activeVehicleModal.vehicleCategory === '4 Wheeler') && (
                    <DocPreview
                      onPreview={setPreviewImage}
                      label="Vehicle Inside Photo"
                      src={activeVehicleModal.insideViewUrl || activeVehicleModal.vehicleInsideUrl}
                    />
                  )}
                </div>
              </div>

              {activeVehicleModal.vehicleFitnessCertUrl && (
                <div className="border border-black p-3 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase">
                    Vehicle Fitness Certificate (&gt;15 Years)
                  </div>
                  <DocPreview
                    onPreview={setPreviewImage}
                    label="Vehicle Fitness Certificate"
                    src={activeVehicleModal.vehicleFitnessCertUrl}
                  />
                </div>
              )}

              {/* Insurance Details */}
              <div className="border border-black p-3 space-y-2.5">
                <div className="text-[10px] font-bold uppercase">Insurance Details</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Has Insurance" value={activeVehicleModal.hasInsurance} />
                  <Field
                    label="Insurance Responsibility Acknowledgement"
                    value={activeVehicleModal.insuranceAcknowledgement}
                  />
                </div>
                {(activeVehicleModal.insuranceProvider ||
                  activeVehicleModal.policyNumber ||
                  activeVehicleModal.insuranceExpiryDate ||
                  activeVehicleModal.insuranceDocUrl) && (
                  <>
                    <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-black/20">
                      <Field label="Provider Name" value={activeVehicleModal.insuranceProvider} />
                      <Field label="Policy Number" value={activeVehicleModal.policyNumber} />
                      <Field label="Expiry Date" value={activeVehicleModal.insuranceExpiryDate} />
                    </div>
                    {activeVehicleModal.insuranceDocUrl ? (
                      <DocPreview
                        onPreview={setPreviewImage}
                        label="Insurance Document Upload"
                        src={activeVehicleModal.insuranceDocUrl}
                      />
                    ) : null}
                  </>
                )}
              </div>

              <ModalActionButtons
                isApproved={activeVehicleModal.vehicleStatus === 'APPROVED'}
                isBlocked={Boolean(activeVehicleModal.isBlocked || activeVehicleModal.accountStatus === 'BLOCKED')}
                requiresPersonalApproval={activeVehicleModal.personalStatus !== 'APPROVED'}
                onApprove={() => handleApprove(activeVehicleModal, 'vehicle')}
                onReject={() => openReject(activeVehicleModal, 'vehicle')}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== IMAGE LIGHTBOX PREVIEW MODAL ==================== */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-white border-2 border-black w-full max-w-3xl shadow-[6px_6px_0px_0px_#000]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span className="flex items-center gap-2">
                <Eye size={14} />
                {previewImage.label}
              </span>
              <div className="flex items-center gap-3">
                <a
                  href={previewImage.src}
                  target="_blank"
                  rel="noreferrer"
                  className="underline text-[10px] hover:text-neutral-300"
                >
                  Open Original
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="cursor-pointer"
                  title="Close Preview"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="p-3 bg-neutral-100 flex items-center justify-center max-h-[82vh] overflow-auto">
              <img
                src={previewImage.src}
                alt={previewImage.label}
                className="max-w-full max-h-[76vh] object-contain border border-black bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== ENTER BLOCK REASON MODAL ==================== */}
      {blockModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitBlock}
            className="bg-white border-2 border-black w-full max-w-sm shadow-[5px_5px_0px_0px_#000]"
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Block Account — {blockModal.crewId}</span>
              <button type="button" onClick={() => setBlockModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-3 font-mono text-xs">
              <textarea
                rows={4}
                required
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Enter reason for blocking (shown to driver on login / active session)..."
                className="w-full border border-black p-2.5 text-xs focus:outline-none focus:bg-neutral-50"
              />
              <button
                type="submit"
                disabled={!blockReason.trim()}
                className="w-full bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                Submit Block
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== ENTER REJECTED REASON MODAL ==================== */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReject}
            className="bg-white border-2 border-black w-full max-w-sm shadow-[5px_5px_0px_0px_#000]"
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Enter Rejected Reason ({rejectModal.section})</span>
              <button type="button" onClick={() => setRejectModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-3 font-mono text-xs">
              <textarea
                rows={4}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Type why this section is rejected (shown in Happy Crew app)..."
                className="w-full border border-black p-2.5 text-xs focus:outline-none focus:bg-neutral-50"
              />
              <button
                type="submit"
                disabled={!reason.trim()}
                className="w-full bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                Submit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function ModalActionButtons({
  isApproved,
  isBlocked = false,
  requiresPersonalApproval = false,
  onApprove,
  onReject,
}) {
  const actionsDisabled = isApproved || isBlocked || requiresPersonalApproval;

  return (
    <div className="pt-3 border-t border-black space-y-2">
      {isBlocked && (
        <div className="p-2 text-center font-bold uppercase border border-black bg-neutral-200 text-[11px]">
          Account is blocked. Unblock account to approve or reject KYC.
        </div>
      )}
      {!isBlocked && requiresPersonalApproval && (
        <div className="p-2 text-center font-bold uppercase border border-black bg-neutral-100 text-[11px]">
          Personal KYC needs to be approved to approve or reject Bank KYC or Vehicle KYC.
        </div>
      )}
      {isApproved && (
        <div className="p-2 text-center font-bold uppercase border border-black bg-neutral-100 text-[11px]">
          Already Approved
        </div>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={actionsDisabled}
          onClick={onApprove}
          className="flex-1 bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isApproved ? 'Approved' : 'Approve'}
        </button>
        <button
          type="button"
          disabled={actionsDisabled}
          onClick={onReject}
          className="flex-1 border border-black bg-white text-black py-2 font-bold uppercase hover:bg-neutral-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Reject
        </button>
      </div>
    </div>
  );
}

function computeAgeFromDob(dobValue) {
  if (!dobValue) return '';
  const dob = new Date(dobValue);
  if (Number.isNaN(dob.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? String(age) : '';
}

function Field({ label, value }) {
  const displayValue =
    value === undefined || value === null ? '' : String(value);
  return (
    <div>
      <label className="block font-bold mb-0.5 text-[11px]">{label}</label>
      <input
        type="text"
        readOnly
        value={displayValue}
        placeholder="—"
        className="w-full border border-black px-2.5 py-1.5 bg-neutral-50 text-xs focus:outline-none placeholder:text-neutral-400"
      />
    </div>
  );
}

function DocPreview({ label, src, onPreview }) {
  if (!src) {
    return (
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="font-bold text-[10px] uppercase">{label}</span>
        </div>
        <div className="w-full h-24 border border-dashed border-black/40 bg-neutral-50 flex items-center justify-center text-[10px] text-neutral-400 uppercase">
          No Upload
        </div>
      </div>
    );
  }
  const open = () => onPreview?.({ label, src });
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="font-bold text-[10px] uppercase">{label}</span>
        <button
          type="button"
          onClick={open}
          title={`Preview ${label}`}
          className="inline-flex items-center gap-1 border border-black px-1.5 py-0.5 text-[10px] font-bold uppercase hover:bg-black hover:text-white cursor-pointer"
        >
          <Eye size={12} />
          <span>Preview</span>
        </button>
      </div>
      <div className="relative group cursor-pointer" onClick={open}>
        <img
          src={src}
          alt={label}
          className="w-full h-24 object-cover border border-black bg-neutral-50"
        />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <span className="bg-white border border-black p-1.5 text-black">
            <Eye size={16} />
          </span>
        </div>
      </div>
    </div>
  );
}
