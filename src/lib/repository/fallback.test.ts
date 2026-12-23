import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { FEE_CATEGORIES } from '@/constants/fees';
import { withFallback } from '@/lib/db/withFallback';
import { FALLBACK_DOCTORS, FALLBACK_FEES } from './fallback';

vi.mock('server-only', () => ({}));

const SEED_SQL = readFileSync('prisma/migrations/20261016000100_seed_initial_data/migration.sql', 'utf8');

describe('withFallback', () => {
  it('조회가 성공하면 조회 결과를 반환한다', async () => {
    const fallback = vi.fn(() => ['기본']);
    await expect(withFallback(() => Promise.resolve(['DB']), fallback)).resolves.toEqual(['DB']);
    expect(fallback).not.toHaveBeenCalled();
  });

  it('조회가 실패하면 기본 데이터를 반환한다', async () => {
    const query = () => Promise.reject(new Error('(ENOTFOUND) tenant/user postgres.x not found'));
    await expect(withFallback(query, () => ['기본'])).resolves.toEqual(['기본']);
  });
});

describe('기본 데이터', () => {
  it('의료진 4명이 정해진 순서로 있다', () => {
    expect(FALLBACK_DOCTORS.map((doctor) => doctor.name)).toEqual(['김혜인', '지정연', '김우림', '장문기']);
    expect(FALLBACK_DOCTORS.every((doctor) => doctor.isPublished && doctor.careers.length > 0)).toBe(true);
  });

  it('비급여는 분류별로 행위료 24개·치료재료대 3개·제증명수수료 12개다', () => {
    const counts = FEE_CATEGORIES.map((category) => FALLBACK_FEES.filter((fee) => fee.category === category).length);
    expect(counts).toEqual([24, 3, 12]);
  });

  it('분류 안에서 순서 값이 겹치지 않는다', () => {
    FEE_CATEGORIES.forEach((category) => {
      const orders = FALLBACK_FEES.filter((fee) => fee.category === category).map((fee) => fee.sortOrder);
      expect(new Set(orders).size).toBe(orders.length);
    });
  });

  it('id 가 모두 다르다', () => {
    const ids = [...FALLBACK_DOCTORS, ...FALLBACK_FEES].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // 초기 데이터 마이그레이션과 값이 달라지면 알 수 있도록 문자열이 그대로 들어 있는지 확인한다
  it('초기 데이터 마이그레이션의 값과 같다', () => {
    FALLBACK_DOCTORS.forEach((doctor) => {
      [doctor.name, doctor.position, ...doctor.careers].forEach((text) => expect(SEED_SQL).toContain(`'${text}'`));
    });
    FALLBACK_FEES.forEach((fee) => {
      const amount = fee.amount === null ? 'null' : String(fee.amount);
      const prefix = fee.pricePrefix === null ? 'null' : `'${fee.pricePrefix}'`;
      expect(SEED_SQL).toContain(`('${fee.category}', '${fee.name}', ${amount}, ${prefix}, ${fee.sortOrder})`);
    });
  });
});
