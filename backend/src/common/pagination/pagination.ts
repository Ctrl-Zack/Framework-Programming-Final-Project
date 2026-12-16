import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class PaginationQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(50) limit: number = 20;
}
export type Paginated<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};
export const skipTake = (q: PaginationQueryDto) => ({
  skip: (q.page - 1) * q.limit,
  take: q.limit,
});
export const paginate = <T>(
  data: T[],
  total: number,
  q: PaginationQueryDto,
): Paginated<T> => ({
  data,
  meta: {
    page: q.page,
    limit: q.limit,
    total,
    totalPages: Math.ceil(total / q.limit),
  },
});
