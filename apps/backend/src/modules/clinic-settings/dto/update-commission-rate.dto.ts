import { IsNumber, Max, Min } from 'class-validator';

export class UpdateCommissionRateDto {
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) @Max(100)
  percentage!: number;
}
