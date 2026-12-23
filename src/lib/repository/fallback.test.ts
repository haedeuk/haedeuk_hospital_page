import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEE_CATEGORIES } from '@/constants/fees';
import { isConnectionError, withFallback } from '@/lib/db/withFallback';
import { FALLBACK_DOCTORS, FALLBACK_FEES } from './fallback';

vi.mock('server-only', () => ({}));

const SEED_SQL = readFileSync('prisma/migrations/20261016000100_seed_initial_data/migration.sql', 'utf8');

// 휴면 중인 Supabase 풀러가 실제로 돌려준 오류 문구
const PAUSED_ERROR = new Error('Database error. Code: `XX000`. Message: `(ENOTFOUND) tenant/user postgres.x not found`');
const SQL_ERROR = new Error('column "photo_path" does not exist');

describe('isConnectionError', () => {
  it('DB 휴면·연결 오류를 구분한다', () => {
    expect(isConnectionError(PAUSED_ERROR)).toBe(true);
    expect(isConnectionError(new Error('connect ECONNREFUSED 127.0.0.1:6543'))).toBe(true);
    expect(isConnectionError(SQL_ERROR)).toBe(false);
  });
});

describe('withFallback', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('조회가 성공하면 조회 결과를 반환한다', async () => {
    const fallback = vi.fn(() => ['기본']);
    await expect(withFallback(() => Promise.resolve(['DB']), fallback)).resolves.toEqual(['DB']);
    expect(fallback).not.toHaveBeenCalled();
  });

  it('빌드 중 연결 오류가 나면 기본 데이터를 반환한다', async () => {
    vi.stubEnv('NEXT_PHASE', 'phase-production-build');
    await expect(withFallback(() => Promise.reject(PAUSED_ERROR), () => ['기본'])).resolves.toEqual(['기본']);
  });

  it('빌드 중이라도 연결 오류가 아니면 그대로 던진다', async () => {
    vi.stubEnv('NEXT_PHASE', 'phase-production-build');
    await expect(withFallback(() => Promise.reject(SQL_ERROR), () => ['기본'])).rejects.toThrow('photo_path');
  });

  // 운영 중에는 Next.js 가 마지막으로 성공한 페이지를 계속 제공하도록 오류를 넘긴다
  it('빌드 단계가 아니면 연결 오류도 그대로 던진다', async () => {
    vi.stubEnv('NEXT_PHASE', '');
    await expect(withFallback(() => Promise.reject(PAUSED_ERROR), () => ['기본'])).rejects.toThrow('ENOTFOUND');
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
