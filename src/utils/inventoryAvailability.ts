import { Inventaris, PeminjamanInventaris } from '../types/sipramuka';

export interface InventoryAvailabilityResult {
  totalStock: number;
  reservedQty: number;
  availableQty: number;
  conflictingLoans: PeminjamanInventaris[];
}

function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  if (!startA || !startB) return true;
  const sA = startA.slice(0, 10);
  const eA = (endA || startA).slice(0, 10);
  const sB = startB.slice(0, 10);
  const eB = (endB || startB).slice(0, 10);
  return sA <= eB && sB <= eA;
}

export function getAvailableStockForDateRange(
  item: Inventaris,
  peminjamanList: PeminjamanInventaris[],
  startDate: string,
  endDate?: string
): InventoryAvailabilityResult {
  const totalStock = Math.max(0, Number(item.jumlah || 0));
  const cleanEnd = endDate && endDate >= startDate ? endDate : startDate;
  const conflictingLoans = (peminjamanList || []).filter((loan) => {
    if (!loan || loan.inventarisId !== item.id) return false;
    if (loan.status !== 'Dipinjam' && loan.status !== 'Terlambat') return false;
    return datesOverlap(
      startDate,
      cleanEnd,
      loan.tanggalPinjam,
      loan.tanggalRencanaKembali || loan.tanggalPinjam
    );
  });

  const reservedQty = conflictingLoans.reduce(
    (sum, loan) => sum + Math.max(0, Number(loan.jumlahDipinjam || 0)),
    0
  );

  return {
    totalStock,
    reservedQty,
    availableQty: Math.max(0, totalStock - reservedQty),
    conflictingLoans,
  };
}

export function checkInventoryConflict(
  item: Inventaris,
  requestedQty: number,
  peminjamanList: PeminjamanInventaris[],
  startDate: string,
  endDate?: string
): { hasConflict: boolean; availableQty: number; message?: string } {
  const { availableQty, reservedQty } = getAvailableStockForDateRange(
    item,
    peminjamanList,
    startDate,
    endDate
  );
  if (item.kondisi === 'Rusak') {
    return {
      hasConflict: true,
      availableQty: 0,
      message: `${item.nama} sedang berstatus Rusak.`,
    };
  }
  if (requestedQty > availableQty) {
    return {
      hasConflict: true,
      availableQty,
      message: `Stok bentrok pada tanggal tersebut (${reservedQty} sudah dipinjam, tersisa ${availableQty}).`,
    };
  }
  return { hasConflict: false, availableQty };
}
