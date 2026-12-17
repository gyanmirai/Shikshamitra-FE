/**
 * Isolated browser contract fixture. This does not simulate or validate backend policy
 * calculation. Fixed, already-assessed charge obligations are supplied to the actual
 * frontend API slice; collection alters only explicitly selected payment allocations.
 * No network requests or real financial writes are made.
 */
import { createApi } from '@reduxjs/toolkit/query/react';
import type { FetchArgs } from '@reduxjs/toolkit/query/react';
import { tagTypes } from 'src/redux/tagTypes';
import type {
  ChargeDetail, CollectFeeInput, CollectFeeOutput, FeeCollectFormDto, FeeLedgerMonth,
} from 'src/redux/feeCollection/feeCollection';

const student = {
  studentId: 'diya-10092', studentName: 'Diya Sweta Badgujar', grNo: '10092', rollNo: '2',
  boardId: 'gseb', boardName: 'GSEB', educationMediumId: 'english', educationMediumName: 'English',
  standardId: 'class-3', standardName: 'Class 3', divisionId: 'division-a', divisionName: 'A',
  contactNo: '0000000000', email: '', feeStructureName: 'Synthetic Class 3 fees',
  isFeeStructureAssigned: true,
};

function initialLedger(): FeeLedgerMonth[] {
  const showSingleInstallment = new URLSearchParams(window.location.search).has('ledgerSchedule');
  return Array.from({ length: 12 }, (_, index) => {
    const month = (index + 5) % 12;
    const year = month >= 5 ? 2026 : 2027;
    const label = new Date(year, month, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    const tuition = index === 11 ? 2008.8 : 1999.2;
    const items = [{
      dueFeeId: `tuition-${index}`, feeHeadId: 'tuition', feeHeadName: 'Class 3 Tuition Fee',
      installmentLabel: label, paymentTermName: 'Monthly',
      dueDate: `${year}-${String(month + 1).padStart(2, '0')}-05`,
      total: tuition, paid: 0, due: tuition, status: new Date(year, month, 5) < new Date(2026, 9, 1) ? 2 : 0, lateFeeAmount: 0,
    }];
    if ([2, 5, 8, 11].includes(index)) {
      const quarter = Math.floor(index / 3) + 1;
      const ranges = ['Jun to Aug', 'Sep to Nov', 'Dec to Feb', 'Mar to May'];
      items.push({
        dueFeeId: `transport-${quarter}`, feeHeadId: 'transport', feeHeadName: 'Class 3 Student Transport Fee',
        installmentLabel: `Quarter ${quarter} — ${ranges[quarter - 1]}`, paymentTermName: 'Quarterly',
        dueDate: `${year}-${String(month + 1).padStart(2, '0')}-05`,
        total: 2400, paid: 0, due: 2400, status: new Date(year, month, 5) < new Date(2026, 9, 1) ? 2 : 0, lateFeeAmount: 0,
      });
    }
    if (showSingleInstallment && index === 0) {
      items.push({
        dueFeeId: 'school-fee', feeHeadId: 'school', feeHeadName: 'School Fees',
        installmentLabel: 'Annual fees', paymentTermName: 'Yearly', dueDate: '2026-06-10',
        total: 5000, paid: 0, due: 5000, status: 0, lateFeeAmount: 0,
      });
    }
    return { month, year, totalDue: items.reduce((sum, item) => sum + item.due, 0), items };
  });
}

function initialCharges(): ChargeDetail[] {
  const dueDates = new Map(
    initialLedger().flatMap((group) => group.items.map((item) => [item.dueFeeId, item.dueDate] as const))
  );
  return [
    ['tuition-0', 'Class 3 Tuition Fee (Jun 2026)'],
    ['tuition-1', 'Class 3 Tuition Fee (Jul 2026)'],
    ['transport-1', 'Class 3 Student Transport Fee (Quarter 1 — Jun to Aug)'],
    ['tuition-2', 'Class 3 Tuition Fee (Aug 2026)'],
  ].map(([sourceId, name]) => ({
    // Canonical system-generated charge identity is its source DueFee ID.
    chargeId: sourceId, sourceType: 'LateFee', sourceId,
    name: `Late Fee - ${name}`, isSystemGenerated: true,
    dueDate: dueDates.get(sourceId),
    ...(sourceId === 'tuition-0'
      ? {
          lateFeeAppliedIntervals: [
            { fromDate: '2026-06-08', throughDate: '2026-06-09' },
            { fromDate: '2026-06-12', throughDate: '2026-06-14' },
          ],
          lateFeeAppliedDays: 5,
        }
      : {}),
    amount: 100, paidAmount: 0, pendingAmount: 100, waivedAmount: 0, canWaive: true,
    explanation: 'Synthetic assessed late-fee obligation supplied by the API contract.', status: 0,
  }));
}

let ledger = initialLedger();
let charges = initialCharges();
let receiptSequence = 4;
let chargeReceiptScenario = false;
let receiptGroupingScenario: 'Separate' | 'Combined' | undefined;
let remainingPdfFailures = 0;
export const requests: Array<{ url: string; method: string; body?: unknown }> = [];
const replay = new Map<string, CollectFeeOutput>();

export function resetFixture(scenario?: 'statuses' | 'selection' | 'settled' | 'charge-receipt' | 'charge-receipt-retry' | 'pending-balance' | 'receipt-separate' | 'receipt-combined' | 'waiver-full' | 'waiver-partial' | 'waiver-mixed') {
  ledger = initialLedger();
  charges = initialCharges();
  chargeReceiptScenario = scenario === 'charge-receipt' || scenario === 'charge-receipt-retry';
  remainingPdfFailures = scenario === 'charge-receipt-retry' ? 1 : 0;
  receiptGroupingScenario = scenario === 'receipt-combined' ? 'Combined' : scenario === 'receipt-separate' ? 'Separate' : undefined;
  if (receiptGroupingScenario) {
    const principal = { ...ledger[0].items[0], total: 20000, due: 20000, paid: 0 };
    ledger = [{ ...ledger[0], items: [principal], totalDue: 20000 }];
    charges = [{ ...charges[0], amount: 60600, pendingAmount: 60600 }];
  }
  if (scenario === 'receipt-combined' && new URLSearchParams(window.location.search).has('mixedInstallments')) {
    const first = {
      ...ledger[0].items[0], installmentLabel: 'Apr 2026 – Sep 2026',
      dueDate: '2026-09-05', total: 6000, paid: 2000, due: 4000, status: 4,
    };
    const second = {
      ...first, dueFeeId: 'tuition-1', installmentLabel: 'Oct 2026 – Mar 2027',
      dueDate: '2027-03-05', paid: 0, due: 6000, status: 0,
    };
    ledger = [
      { month: 8, year: 2026, items: [first], totalDue: first.due },
      { month: 2, year: 2027, items: [second], totalDue: second.due },
    ];
    charges = [{
      chargeId: 'annual-day', sourceId: 'annual-day', sourceType: 'Charge',
      name: 'Annual Day Participation', isSystemGenerated: false, dueDate: '2026-10-12',
      amount: 500, paidAmount: 0, pendingAmount: 500, waivedAmount: 0, canWaive: true, status: 0,
    }];
  }
  if (scenario === 'waiver-full' || scenario === 'waiver-partial' || scenario === 'waiver-mixed') {
    const fullyWaived: ChargeDetail = {
      ...charges[0], chargeId: 'waived-manual-charge', sourceId: 'waived-manual-charge',
      sourceType: 'Charge', name: 'Fully Waived Manual Charge', isSystemGenerated: false,
      amount: 5000, paidAmount: 0, waivedAmount: 5000, pendingAmount: 0, canWaive: false, status: 6,
      waiverHistory: [{ id: 'manual-waiver', appliedAt: '2026-10-01T12:00:00+05:30', amount: 5000, reason: 'Approved charge waiver' }],
    };
    const partiallyWaived: ChargeDetail = {
      ...charges[0], name: 'Partially Waived Late Fee - Jun 2026',
      amount: 1000, paidAmount: 300, waivedAmount: 200, pendingAmount: 500, canWaive: true, status: 4,
      explanation: 'Synthetic charge calculation',
      waiverHistory: [
        { id: 'late-waiver-2', appliedAt: '2026-10-02T12:00:00+05:30', amount: 125, reason: 'Second partial waiver' },
        { id: 'late-waiver-1', appliedAt: '2026-10-01T12:00:00+05:30', amount: 75, reason: 'First partial waiver' },
      ],
    };
    charges = scenario === 'waiver-full' ? [fullyWaived]
      : scenario === 'waiver-partial' ? [partiallyWaived] : [fullyWaived, partiallyWaived];
  }
  if (scenario === 'pending-balance') {
    // API response contract for the reported split: 3306 due plus 26470 future unpaid.
    ledger = [
      { month: 5, year: 2026, totalDue: 0, items: [{
        dueFeeId: 'paid-principal', feeHeadId: 'tuition', feeHeadName: 'Class 3 Tuition Fee',
        installmentLabel: 'Paid installment', dueDate: '2026-06-05',
        total: 13224, paid: 13224, due: 0, status: 'Paid',
      }] },
      { month: 9, year: 2026, totalDue: 3306, items: [{
        dueFeeId: 'current-principal', feeHeadId: 'tuition', feeHeadName: 'Class 3 Tuition Fee',
        installmentLabel: 'Current installment', dueDate: '2026-10-05',
        total: 3306, paid: 0, due: 3306, status: 'Overdue',
      }] },
      { month: 2, year: 2027, totalDue: 26470, items: [{
        dueFeeId: 'future-principal', feeHeadId: 'tuition', feeHeadName: 'Class 3 Tuition Fee',
        installmentLabel: 'Future installment', dueDate: '2027-03-05',
        total: 26470, paid: 0, due: 26470, status: 'Pending',
      }] },
    ];
    charges = [];
  }
  if (scenario === 'settled') {
    ledger.flatMap((group) => group.items).forEach((item) => {
      Object.assign(item, { paid: item.total, due: 0, status: 'Paid' });
    });
    ledger.forEach((group) => { group.totalDue = 0; });
    charges.forEach((charge) => {
      Object.assign(charge, { paidAmount: charge.amount, pendingAmount: 0, status: 'Paid' });
    });
  }
  if (chargeReceiptScenario) {
    ledger.flatMap((group) => group.items).forEach((item) => {
      Object.assign(item, { paid: item.total, due: 0, status: 'Paid' });
    });
    ledger.forEach((group) => { group.totalDue = 0; });
    charges = [{
      chargeId: 'receipt-regression-charge', sourceId: 'receipt-regression-charge',
      sourceType: 'Charge', name: 'Receipt Regression Charge', isSystemGenerated: false,
      dueDate: '2026-11-28',
      amount: 1000, paidAmount: 0, pendingAmount: 1000, waivedAmount: 0,
      canWaive: false, status: 0,
    }];
  }
  if (scenario === 'selection') {
    ledger.flatMap((group) => group.items).forEach((item) => {
      if (/^tuition-[0-4]$/.test(item.dueFeeId) || item.dueFeeId === 'transport-1') {
        Object.assign(item, { paid: item.total, due: 0, status: 'Paid' });
      }
    });
    charges.push({ ...charges[0], chargeId: 'sports-charge', sourceId: 'sports-charge', sourceType: 'Charge', name: 'Sports Charge', isSystemGenerated: false, amount: 1200, paidAmount: 1200, pendingAmount: 0, status: 'Paid' });
    charges.push({ ...charges[0], chargeId: 'art-charge', sourceId: 'art-charge', sourceType: 'Charge', name: 'ART Charge', isSystemGenerated: false, amount: 1111, pendingAmount: 1111 });
    ledger.forEach((group) => { group.totalDue = group.items.reduce((sum, item) => sum + item.due, 0); });
  }
  if (scenario === 'statuses') {
    const lines = ledger.flatMap((group) => group.items);
    Object.assign(lines[0], { paid: lines[0].total, due: 0, status: 'Paid' });
    Object.assign(lines[1], { paid: 500, due: lines[1].total - 500, status: 'Overdue' });
    Object.assign(lines[6], { paid: 500, due: lines[6].total - 500, status: 'Partial' });
    Object.assign(lines[7], { paid: lines[7].total, due: 0, reconciliationAmount: lines[7].total, status: 'InReconciliation' });
    charges.push({ ...charges[0], chargeId: 'fixture-paid-charge', sourceId: 'fixture-paid-charge', sourceType: 'Charge', name: 'Synthetic paid charge', isSystemGenerated: false, paidAmount: 100, pendingAmount: 0, status: 'Paid' });
    charges.push({ ...charges[0], chargeId: 'fixture-partial-charge', sourceId: 'fixture-partial-charge', sourceType: 'Charge', name: 'Synthetic partial charge', isSystemGenerated: false, paidAmount: 40, pendingAmount: 60, status: 'Partial' });
    charges.push({ ...charges[0], chargeId: 'fixture-reversed-charge', sourceId: 'fixture-reversed-charge', sourceType: 'Charge', name: 'Synthetic reversed charge', isSystemGenerated: false, status: 'Reversed' });
    ledger.forEach((group) => { group.totalDue = group.items.reduce((sum, item) => sum + item.due, 0); });
  }
  receiptSequence = 4;
  requests.length = 0;
  replay.clear();
}

const money = (value: number) => Math.round(value * 100) / 100;

// A deliberately simple, valid PDF fixture, not a server-generated receipt.
// ASCII-only content makes PDF byte offsets and stream length deterministic.
function chargeReceiptPdf(receiptNumber: string, title = 'Charge Receipt', amount = 1000): Blob {
  const content = `BT /F1 22 Tf 48 760 Td (${title}) Tj 0 -40 Td /F1 12 Tf (${receiptNumber}) Tj 0 -28 Td (Synthetic collection - INR ${amount}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new Blob([pdf], { type: 'application/pdf' });
}
// Simulate authoritative balances changing elsewhere while the collector is editing.
export function refreshSelectionBalances() {
  ledger.flatMap((group) => group.items).forEach((item) => {
    if (item.dueFeeId === 'tuition-5') {
      Object.assign(item, { paid: item.total, due: 0, status: 'Paid' });
    }
    if (item.dueFeeId === 'tuition-6') {
      Object.assign(item, { paid: item.total - 500, due: 500, status: 'Partial' });
    }
  });
  charges.forEach((charge) => {
    if (charge.chargeId === 'art-charge') {
      Object.assign(charge, { paidAmount: charge.amount, pendingAmount: 0, status: 'Paid' });
    }
  });
  ledger.forEach((group) => { group.totalDue = group.items.reduce((sum, item) => sum + item.due, 0); });
}

function balances() {
  const items = ledger.flatMap((month) => month.items);
  return {
    totalFees: money(items.reduce((sum, item) => sum + item.total, 0)),
    paidFees: money(items.reduce((sum, item) => sum + item.paid, 0)),
    pendingFees: money(items.reduce((sum, item) => sum + item.due, 0)),
    totalCharges: money(charges.reduce((sum, charge) => sum + Math.max(0, charge.amount - (charge.waivedAmount ?? 0)), 0)),
    paidCharges: money(charges.reduce((sum, charge) => sum + charge.paidAmount, 0)),
    pendingCharges: money(charges.reduce((sum, charge) => sum + charge.pendingAmount, 0)),
  };
}

function collect(body: CollectFeeInput): CollectFeeOutput {
  const prior = replay.get(body.idempotencyKey);
  if (prior) return prior;
  // Validate and allocate against isolated copies before committing anything.
  // The actual server accepts principal through Ceiling(OutstandingAmount),
  // preserving whole-rupee payments while clamping outstanding to zero.
  const nextLedger = structuredClone(ledger);
  const nextCharges = structuredClone(charges);
  const items = nextLedger.flatMap((month) => month.items);
  const paidDueFees = body.dueFeePayments.map((payment) => {
    const item = items.find((line) => line.dueFeeId === payment.dueFeeId);
    if (!item || item.feeHeadId !== payment.feeHeadId || !Number.isFinite(payment.amount) || payment.amount <= 0 || payment.amount > Math.ceil(item.due)) {
      throw new Error('Invalid synthetic fee allocation');
    }
    item.paid = money(item.paid + payment.amount);
    item.due = Math.max(0, money(item.due - payment.amount));
    item.status = item.due === 0 ? 1 : 4;
    return { dueFeeId: item.dueFeeId, feeHeadId: item.feeHeadId, amountPaid: payment.amount };
  });
  const paidLateFees = (body.lateFeePayments ?? []).map((payment) => {
    const charge = nextCharges.find((candidate) => candidate.sourceType === 'LateFee' && candidate.sourceId === payment.dueFeeId);
    if (!charge || !Number.isFinite(payment.amount) || payment.amount <= 0 || payment.amount > charge.pendingAmount) throw new Error('Invalid synthetic late-fee allocation');
    charge.paidAmount = money(charge.paidAmount + payment.amount);
    charge.pendingAmount = money(charge.pendingAmount - payment.amount);
    charge.status = charge.pendingAmount === 0 ? 1 : 4;
    charge.canWaive = charge.pendingAmount > 0;
    return { dueFeeId: payment.dueFeeId, feeHeadId: payment.dueFeeId.startsWith('transport') ? 'transport' : 'tuition', amountPaid: payment.amount };
  });
  const paidCharges = (body.chargePayments ?? []).map((payment) => {
    const charge = nextCharges.find((candidate) => candidate.sourceType === 'Charge' && candidate.chargeId === payment.chargeId);
    if (!charge || !Number.isFinite(payment.amount) || payment.amount <= 0 || payment.amount > charge.pendingAmount) throw new Error('Invalid synthetic charge allocation');
    charge.paidAmount = money(charge.paidAmount + payment.amount);
    charge.pendingAmount = money(charge.pendingAmount - payment.amount);
    charge.status = charge.pendingAmount === 0 ? 1 : 4;
    charge.canWaive = charge.pendingAmount > 0;
    return { chargeId: charge.chargeId, chargeName: charge.name, amountPaid: payment.amount };
  });
  const allocationTotal = money([...paidDueFees, ...paidLateFees, ...paidCharges].reduce((sum, item) => sum + item.amountPaid, 0));
  const paymentTotal = money(body.payments.reduce((sum, payment) => sum + payment.amount, 0));
  if (allocationTotal <= 0 || allocationTotal !== paymentTotal) throw new Error('Synthetic payment must reconcile to its allocations');
  nextLedger.forEach((month) => { month.totalDue = money(month.items.reduce((sum, item) => sum + item.due, 0)); });
  const paidFeeHeads = ['tuition', 'transport'].map((feeHeadId) => ({
    feeHeadId,
    feeHeadName: feeHeadId === 'tuition' ? 'Class 3 Tuition Fee' : 'Class 3 Student Transport Fee',
    amountPaid: money(paidDueFees.filter((item) => item.feeHeadId === feeHeadId).reduce((sum, item) => sum + item.amountPaid, 0)),
  })).filter((head) => head.amountPaid > 0);
  const id = `fixture-receipt-${receiptSequence++}`;
  const provisional = body.payments.some((payment) => payment.paymentMethod !== 0);
  const sequence = String(receiptSequence - 1).padStart(6, '0');
  const receiptNumber = `${provisional ? 'KFE' : 'REC'}-2026-${sequence}`;
  const totalAmount = paymentTotal;
  const result: CollectFeeOutput = {
    id, receiptNumber, feeReceiptId: id, feeReceiptNumber: receiptNumber,
    studentId: student.studentId, studentName: student.studentName, academicYearId: 'year-2026',
    totalAmount, status: provisional ? 5 : 1, collectedBy: 'Synthetic cashier',
    collectedAt: '2026-10-01T12:00:00+05:30', createdAt: '2026-10-01T12:00:00+05:30',
    paidFeeHeads, paidDueFees, paidLateFees, receivedAmount: totalAmount,
    paidCharges,
    receiptGrouping: receiptGroupingScenario ?? 'Separate',
  };
  if (paidLateFees.length > 0 || paidCharges.length > 0) {
    result.chargeReceiptId = `${id}-charges`;
    result.chargeReceiptNumber = provisional ? `KCH-2026-${sequence}` : `CHG-${receiptNumber}`;
  }
  if (paidFeeHeads.length === 0) {
    result.feeReceiptId = undefined;
    result.feeReceiptNumber = undefined;
  }
  if (result.receiptGrouping === 'Combined') {
    result.feeReceiptId = id;
    result.feeReceiptNumber = receiptNumber;
    result.chargeReceiptId = undefined;
    result.chargeReceiptNumber = undefined;
  }
  result.feeReceiptAmount = result.feeReceiptId
    ? result.receiptGrouping === 'Combined' ? paymentTotal : paidFeeHeads.reduce((sum, head) => sum + head.amountPaid, 0)
    : undefined;
  result.chargeReceiptAmount = result.chargeReceiptId
    ? [...paidCharges, ...paidLateFees].reduce((sum, line) => sum + line.amountPaid, 0)
    : undefined;
  // The fixture issues provisional evidence without settling the payment.
  if (!provisional) {
    ledger = nextLedger;
    charges = nextCharges;
  }
  replay.set(body.idempotencyKey, result);
  return result;
}

export const fixtureBaseQuery = async (args: string | FetchArgs) => {
    const request = typeof args === 'string' ? { url: args } : args;
    const { url, method = 'GET', body } = request;
    requests.push({ url, method, body });
    try {
      if (url === '/fee-collections/receipt-preview' && method === 'POST') {
        const chargeTotal = body.chargePayments.reduce((sum: number, line: { amount: number }) => sum + line.amount, 0);
        const pdf = await chargeReceiptPdf('Preview only', 'Charge Receipt', chargeTotal).text();
        return { data: [{ scope: 'Charge', pdf: btoa(pdf) }] };
      }
      if (url === '/fee-collections' && method === 'POST') return { data: structuredClone(collect(body)) };
      if (url === '/fee-collections/waivers' || url === '/fee-collections/waivers/with-amount') {
        const charge = charges.find((item) => item.sourceId === body.sourceId);
        if (!charge || !body.reason?.trim()) throw new Error('Missing charge or waiver reason');
        const waivedAmount = body.amount ?? charge.pendingAmount;
        if (waivedAmount <= 0 || waivedAmount > charge.pendingAmount)
          return { error: { status: 400, data: { detail: 'Waiver amount must be within the pending balance.' } } };
        charge.waivedAmount = money(charge.waivedAmount + waivedAmount);
        charge.pendingAmount = money(charge.pendingAmount - waivedAmount);
        charge.status = charge.pendingAmount === 0 ? 6 : charge.status;
        charge.canWaive = charge.pendingAmount > 0;
        const creationTime = '2026-10-01T12:00:00+05:30';
        const id = `fixture-waiver-${(charge.waiverHistory?.length ?? 0) + 1}`;
        charge.waiverHistory = [
          { id, appliedAt: creationTime, amount: waivedAmount, reason: body.reason },
          ...(charge.waiverHistory ?? []),
        ];
        return { data: { id, ...body, studentId: student.studentId, academicYearId: 'year-2026', waivedAmount, remainingAmount: charge.pendingAmount, creationTime } };
      }
      if (url === '/fee-collections') {
        return { data: { totalCount: 1, items: [{
          ...balances(), studentId: student.studentId, studentName: student.studentName,
          grNumber: student.grNo, rollNumber: student.rollNo, standardDivision: 'Class 3 - A',
          overdueFees: ledger.flatMap((group) => group.items).filter((item) => Number(item.status) === 2 || item.status === 'Overdue').reduce((sum, item) => sum + item.due, 0), totalConcessionAmount: 0,
          status: chargeReceiptScenario ? (balances().pendingCharges === 0 ? 1 : 0) : 2,
        }] } };
      }
      if (url.endsWith('/fee-details')) {
        const balance = balances();
        const feeHeads = ['tuition', 'transport'].map((feeHeadId) => {
          const lines = ledger.flatMap(group => group.items).filter(line => line.feeHeadId === feeHeadId);
          const amount = money(lines.reduce((sum, line) => sum + line.total, 0));
          const paidAmount = money(lines.reduce((sum, line) => sum + line.paid, 0));
          const pendingAmount = money(lines.reduce((sum, line) => sum + line.due, 0));
          return { feeHeadId, feeHeadName: lines[0]?.feeHeadName ?? feeHeadId, amount, paidAmount, pendingAmount,
            netFee: amount, concessionAmount: 0, grossPaidAmount: paidAmount, refundedAmount: 0,
            overpaymentAmount: 0, adjustmentCreditAmount: 0, description: '', status: pendingAmount ? 0 : 1 };
        }).filter(head => head.amount > 0);
        return { data: {
          student: { id: student.studentId, name: student.studentName, grNo: student.grNo,
            standardName: student.standardName, divisionName: student.divisionName, rollNo: student.rollNo },
          feeOverview: { totalFee: balance.totalFees, paidFee: balance.paidFees, pendingFee: balance.pendingFees,
            overdueFee: ledger.flatMap(group => group.items).filter(line => line.status === 'Overdue' || line.status === 2).reduce((sum, line) => sum + line.due, 0),
            netFee: balance.totalFees, grossPaidAmount: balance.paidFees, concessionAmount: 0,
            refundedAmount: 0, overpaymentAmount: 0, adjustmentCreditAmount: 0 },
          feeHeads, charges, concessions: [], payments: [],
        } };
      }
      if (url.endsWith('/collect-form')) {
        const balance = balances();
        const basis = new URLSearchParams(window.location.search).get('allocationBasis');
        const configured = basis === 'Installment' || basis === 'FeeHead';
        const lines = ledger.flatMap(month => month.items);
        const feeStructureOrder = ['tuition', 'transport', 'school'];
        const order = basis === 'FeeHead'
          ? [...lines].sort((a, b) => feeStructureOrder.indexOf(a.feeHeadId) - feeStructureOrder.indexOf(b.feeHeadId))
          : lines;
        const form: FeeCollectFormDto = {
          student, summary: { totalFee: balance.totalFees, paidFee: balance.paidFees, pendingFee: balance.pendingFees },
          ledger, charges, allowOnlineCollection: true,
          ...(configured ? { allocationBasis: basis, collectionPolicyId: 'sample-policy', collectionPolicyName: 'Screen order policy', collectionPolicyVersion: 2,
            allocationDueFeeOrder: order.map(line => line.dueFeeId), allocationRevision: '0'.repeat(64) } : {}),
        };
        form.receiptGrouping = receiptGroupingScenario ?? 'Separate';
        return { data: structuredClone(form) };
      }
      if (url === '/bank-accounts') return { data: { items: [], totalCount: 0 } };
      if (url === '/finance-routing-options') return { data: {
        incomeCategories: [], expenseCategories: [], bankAccounts: [
          { id: 'sbi-account', label: 'SBI - null' },
          { id: 'sbi-identified-account', label: 'SBI • 1234' },
          { id: 'axis-account', label: 'AXIS - undefined' },
          { id: 'hdfc-account', label: 'HDFC - School Collections' },
          { id: 'sbi-redacted-account', label: 'SBI', bankName: 'SBI', accountNumber: null, maskedAccountNumber: 'XXXX6789' },
          { id: 'axis-named-account', label: 'AXIS', bankName: 'AXIS', accountNumber: null, accountHolderName: 'School Fees' },
        ],
      } };
      if (url.startsWith('/student-fee-structure/student/')) return { data: {
        feeHeads: ['tuition', 'transport'].map((feeHeadId) => ({ feeHeadId, feeHeadName: feeHeadId === 'tuition' ? 'Class 3 Tuition Fee' : 'Class 3 Student Transport Fee', isSelected: true })),
      } };
      if (url === '/fee-structures/academic-year-months') return { data: ledger.map(({ month, year }) => ({ month, year })) };
      if (url.endsWith('/pdf')) {
        // Intentionally reject the obsolete /v1/charge-receipts route. Both fee
        // and charge IDs are served by the canonical fee-receipts resource.
        const match = /^\/v1\/fee-receipts\/([^/]+)\/pdf$/.exec(url);
        if (!chargeReceiptScenario && match) {
          const result = [...replay.values()].find((item) => item.feeReceiptId === match[1] || item.chargeReceiptId === match[1]);
          if (result) {
            const isFee = result.feeReceiptId === match[1];
            const amount = result.receiptGrouping === 'Combined' ? result.receivedAmount : isFee
              ? result.paidFeeHeads.reduce((sum, head) => sum + head.amountPaid, 0)
              : [...(result.paidLateFees ?? []), ...(result.paidCharges ?? [])].reduce((sum, line) => sum + line.amountPaid, 0);
            const scope = result.receiptGrouping === 'Combined' ? 'Combined Fee And Charge Receipt' : isFee ? 'Fee Receipt' : 'Charge Receipt';
            const title = result.status === 5 ? `Provisional ${scope}` : scope;
            return { data: chargeReceiptPdf(isFee ? result.feeReceiptNumber! : result.chargeReceiptNumber!, title, amount) };
          }
        }
        const collection = [...replay.values()].find((result) => result.chargeReceiptId === match?.[1]);
        if (chargeReceiptScenario && match && collection) {
          if (remainingPdfFailures > 0) {
            remainingPdfFailures -= 1;
            return { error: { status: 404, data: { message: 'Synthetic receipt rendering failure.' } } };
          }
          return { data: chargeReceiptPdf(collection.chargeReceiptNumber!) };
        }
        return { error: { status: 404, data: { message: 'Synthetic fixture: PDF generation is unavailable; receipt data is displayed.' } } };
      }
      return { error: { status: 404, data: { message: `Unhandled synthetic fixture API: ${method} ${url}` } } };
    } catch (error) {
      return { error: { status: 400, data: { message: error instanceof Error ? error.message : 'Fixture request failed' } } };
    }
};

export const api = createApi({ reducerPath: 'api', tagTypes, baseQuery: fixtureBaseQuery, endpoints: () => ({}) });
