import { IsDateString, IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreatePublicBookingDto {
  @IsUUID()
  professionalId!: string;

  @IsUUID()
  serviceId!: string;

  @IsDateString()
  appointmentDate!: string;

  @IsString()
  @IsNotEmpty()
  startTime!: string;

  @IsString()
  @IsNotEmpty()
  patientFirstName!: string;

  @IsString()
  @IsNotEmpty()
  patientLastName!: string;

  @IsString()
  @IsOptional()
  patientDocType?: string;

  @IsString()
  @IsOptional()
  patientDocNumber?: string;

  @IsString()
  @IsOptional()
  patientPhone?: string;

  @IsEmail()
  @IsOptional()
  patientEmail?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsIn(['CLINICA'], { message: 'El pago en línea no está disponible. Paga en recepción.' })
  @IsOptional()
  paymentMethod?: string;
}
