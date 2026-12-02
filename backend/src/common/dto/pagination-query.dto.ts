import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class PaginationQueryDto {
  /** Page number (1-based) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  /** Items per page (max 200) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  page_size?: number = 10;

  /** Free-text search */
  @IsOptional()
  @IsString()
  search?: string;

  /** Sort field; prefix with "-" for descending, e.g. "-created_at" */
  @IsOptional()
  @IsString()
  ordering?: string;
}
