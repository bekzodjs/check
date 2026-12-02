import { OmitType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsJWT, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { CreateUserDto, PHONE_REGEX } from '../../users/dto/user.dto';

/** Public registration: role cannot be chosen, it is always "employee". */
export class RegisterDto extends OmitType(CreateUserDto, ['role', 'is_active'] as const) {}

export class LoginDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}

export class RefreshDto {
  @IsJWT()
  refresh: string;
}

export class PatchMeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  first_name?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  last_name?: string;

  @IsOptional()
  @Matches(PHONE_REGEX, { message: 'phone must be a valid phone number' })
  phone?: string;
}
