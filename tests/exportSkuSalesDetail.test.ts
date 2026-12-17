import { describe, it, expect, vi } from 'vitest';
import { ExportSkuSalesDetailUseCase } from '../src/application/use-cases/report/ExportSkuSalesDetailUseCase';

const mockDistrictRepo = {
  findById: vi.fn().mockResolvedValue(null),
} as any;

describe('ExportSkuSalesDetailUseCase Unit Tests', () => {
  it('should reject missing startDate or endDate', async () => {
    const uc = new ExportSkuSalesDetailUseCase(mockDistrictRepo);
    await expect(uc.execute({ startDate: '2026-12-01', endDate: '' })).rejects.toThrow(
      'Parameter startDate dan endDate wajib diisi.'
    );
  });

  it('should reject invalid calendar date or startDate > endDate', async () => {
    const uc = new ExportSkuSalesDetailUseCase(mockDistrictRepo);
    await expect(uc.execute({ startDate: '2026-02-30', endDate: '2026-03-01' })).rejects.toThrow(
      'Format tanggal tidak valid.'
    );
    await expect(uc.execute({ startDate: '2026-12-16', endDate: '2026-12-01' })).rejects.toThrow(
      'Tanggal mulai tidak boleh lebih besar dari tanggal selesai.'
    );
  });

  it('should reject date range exceeding 93 days', async () => {
    const uc = new ExportSkuSalesDetailUseCase(mockDistrictRepo);
    await expect(uc.execute({ startDate: '2026-01-01', endDate: '2026-06-01' })).rejects.toThrow(
      'Rentang tanggal maksimal 93 hari'
    );
  });

  it('should map NIP into nik field, full Operation Unit name, and raw pack Qty cleanly', async () => {
    const uc = new ExportSkuSalesDetailUseCase(mockDistrictRepo, {
      queryRaw: vi.fn().mockResolvedValue([
        {
          tanggal: '2026-12-15',
          karyawanId: 'kar-1',
          ouKode: 'CAB-TGK',
          kodeBrand: 'HSF12',
          namaBrand: 'HS FILTER 12',
          qty: 25,
        },
        {
          tanggal: '2026-12-16',
          karyawanId: 'kar-2',
          ouKode: 'CAB-TAG',
          kodeBrand: 'HSMO16',
          namaBrand: 'HS MILD ORIGINAL 16',
          qty: 12,
        },
      ]),
      getKaryawanList: vi.fn().mockResolvedValue([
        {
          id: 'kar-1',
          namaLengkap: 'Ahmad Fauzi',
          nik: '3503000000000001',
          nip: 'NIP-00123',
          employeeNumber: 'NIP-00123',
        },
        {
          id: 'kar-2',
          namaLengkap: 'Siti Aminah',
          nik: '3328000000000002',
          nip: '00456',
          employeeNumber: '00456',
        },
      ]),
      getOperationUnits: vi.fn().mockResolvedValue([
        { id: 'ou-1', kode: 'CAB-TGK', nama: 'Cabang Trenggalek' },
        { id: 'ou-2', kode: 'CAB-TAG', nama: 'Cabang Tegal' },
      ]),
    });

    const result = await uc.execute({
      startDate: '2026-12-01',
      endDate: '2026-12-16',
      ouKode: 'all',
    });

    expect(result.header.statusRekap).toBe('FINAL');
    expect(result.header.totalRows).toBe(2);
    expect(result.header.totalQty).toBe(37);
    expect(result.rows).toEqual([
      {
        no: 1,
        tanggal: '2026-12-15',
        namaSales: 'Ahmad Fauzi',
        nik: 'NIP-00123',
        operationUnit: 'Cabang Trenggalek',
        kodeBrand: 'HSF12',
        namaBrand: 'HS FILTER 12',
        qty: 25,
      },
      {
        no: 2,
        tanggal: '2026-12-16',
        namaSales: 'Siti Aminah',
        nik: '00456',
        operationUnit: 'Cabang Tegal',
        kodeBrand: 'HSMO16',
        namaBrand: 'HS MILD ORIGINAL 16',
        qty: 12,
      },
    ]);
  });
});
