import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PHONE_REGEX } from '../../users/dto/user.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? null : typeof value === 'string' ? value.trim() : value;

export class CreateClientDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  full_name: string;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(200)
  company_name?: string | null;

  @Transform(trim)
  @Matches(PHONE_REGEX, { message: 'phone must be a valid phone number' })
  phone: string;

  @IsOptional()
  @Transform(emptyToNull)
  @IsEmail()
  @MaxLength(255)
  email?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(5000)
  description?: string | null;
}

export class UpdateClientDto extends PartialType(CreateClientDto) {}

export class ClientsQueryDto extends PaginationQueryDto {
  /** Filter by creator (admin only has effect) */
  @IsOptional()
  @IsUUID()
  created_by?: string;

  @IsOptional()
  @IsString()
  company_name?: string;

  /** created_at >= date (YYYY-MM-DD) */
  @IsOptional()
  @IsDateString()
  created_from?: string;

  /** created_at <= date (YYYY-MM-DD) */
  @IsOptional()
  @IsDateString()
  created_to?: string;
}
