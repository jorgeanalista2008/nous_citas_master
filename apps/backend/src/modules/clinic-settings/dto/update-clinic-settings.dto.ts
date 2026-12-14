import { IsEmail, IsIn, IsLatitude, IsLongitude, IsNumber, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export class UpdateClinicSettingsDto {
  @IsString() @MaxLength(255) name!: string;
  @IsIn(['PEN', 'USD', 'VES', 'EUR', 'MXN', 'COP', 'CLP', 'ARS', 'DOP', 'GTQ', 'CRC', 'UYU', 'PYG', 'BOB', 'PAB']) currency!: string;
  @IsIn(['PEN', 'USD', 'VES', 'EUR', 'MXN', 'COP', 'CLP', 'ARS', 'DOP', 'GTQ', 'CRC', 'UYU', 'PYG', 'BOB', 'PAB']) localCurrency!: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 6 }) @Min(0.000001) @Max(1000000000) exchangeRate!: number | null;
  @IsString() @MaxLength(50) timezone!: string;
  @IsString() @MaxLength(30) phone!: string;
  @ValidateIf((_obj, value) => value !== '') @IsEmail() @MaxLength(255) email!: string;
  @IsString() @MaxLength(500) address!: string;
  @IsString() @MaxLength(100) city!: string;
  @IsOptional() @IsLatitude() latitude!: number | null;
  @IsOptional() @IsLongitude() longitude!: number | null;
}
