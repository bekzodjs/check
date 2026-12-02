import { BadRequestException } from '@nestjs/common';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';

export interface Paginated<T> {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: T[];
}

export async function paginate<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  page = 1,
  pageSize = 10,
): Promise<Paginated<T>> {
  const [results, count] = await qb
    .skip((page - 1) * pageSize)
    .take(pageSize)
    .getManyAndCount();
  return { count, page, page_size: pageSize, total_pages: Math.ceil(count / pageSize), results };
}

export function applyOrdering<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  ordering: string | undefined,
  allowed: Record<string, string>,
  fallback: [string, 'ASC' | 'DESC'],
): SelectQueryBuilder<T> {
  if (!ordering) return qb.orderBy(fallback[0], fallback[1]);
  const desc = ordering.startsWith('-');
  const key = desc ? ordering.slice(1) : ordering;
  const column = allowed[key];
  if (!column) {
    throw new BadRequestException(
      `Invalid ordering "${ordering}". Allowed: ${Object.keys(allowed).join(', ')}`,
    );
  }
  return qb.orderBy(column, desc ? 'DESC' : 'ASC').addOrderBy(fallback[0], fallback[1]);
}

export function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
