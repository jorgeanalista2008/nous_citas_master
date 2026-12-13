import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { CreatePublicBookingDto } from './dto/create-public-booking.dto';
import { CancelAppointmentDto } from './dto/cancel-appointment.dto';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';
import { CurrentTenant, CurrentUser, Public, Roles } from '../../common/decorators';
import { JwtAuthGuard, TenantGuard, RolesGuard } from '../../common/guards';
import { DatabaseService } from '../../database/database.service';
import {
  assertPatientOwnership,
  isPatientOnlyUser,
  resolveOwnPatientId,
} from '../../common/security/patient-ownership.util';
import { verifyAppointmentActionToken } from './appointment-action-token.util';
import { Appointment, AppointmentStatus, AuthenticatedUser, UserRole } from '@citassistema/shared-types';

@Controller('appointments')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class AppointmentsController {
  constructor(
    private readonly appointmentsService: AppointmentsService,
    private readonly db: DatabaseService,
  ) {}

  // ---------------------------------------------------------------------------
  // Availability
  // ---------------------------------------------------------------------------

  @Public()
  @Get('availability')
  async getAvailability(
    @CurrentTenant() clinicId: string,
    @Query('professionalId') professionalId: string,
    @Query('serviceId') serviceId: string,
    @Query('date') date: string,
  ) {
    return this.appointmentsService.getAvailableSlots(clinicId, professionalId, serviceId, date);
  }

  // ---------------------------------------------------------------------------
  // Self-Service via Signed Email Token (Confirm / Cancel / Reschedule)
  // ---------------------------------------------------------------------------

  @Public()
  @Get('self-service/:token')
  async getSelfServiceAppointment(@Param('token') token: string) {
    const { clinicId, appointmentId } = verifyAppointmentActionToken(token);
    const appointment = await this.appointmentsService.findOne(clinicId, appointmentId);
    const bookingCode = `CIT-${new Date().getFullYear()}-${appointment.id.substring(0, 4).toUpperCase()}`;
    return { bookingCode, appointment };
  }

  @Public()
  @Post('self-service/:token/confirm')
  @HttpCode(HttpStatus.OK)
  async selfServiceConfirm(@Param('token') token: string) {
    const { clinicId, appointmentId } = verifyAppointmentActionToken(token);
    const current = await this.appointmentsService.findOne(clinicId, appointmentId);
    if (current.status === AppointmentStatus.CONFIRMED) {
      return { message: 'Tu cita ya estaba confirmada.', appointment: current };
    }
    const updated = await this.appointmentsService.updateStatus(
      clinicId,
      appointmentId,
      AppointmentStatus.CONFIRMED,
      null,
    );
    return { message: 'Asistencia confirmada con éxito.', appointment: updated };
  }

  @Public()
  @Post('self-service/:token/cancel')
  @HttpCode(HttpStatus.OK)
  async selfServiceCancel(
    @Param('token') token: string,
    @Body() dto: CancelAppointmentDto,
  ) {
    const { clinicId, appointmentId } = verifyAppointmentActionToken(token);
    const updated = await this.appointmentsService.cancel(
      clinicId,
      appointmentId,
      { reason: dto?.reason || 'Cancelada por el paciente desde enlace de correo' },
      null,
    );
    return { message: 'Tu cita ha sido cancelada y el horario quedó liberado.', appointment: updated };
  }

  @Public()
  @Post('self-service/:token/reschedule')
  @HttpCode(HttpStatus.OK)
  async selfServiceReschedule(
    @Param('token') token: string,
    @Body() dto: RescheduleAppointmentDto,
  ) {
    const { clinicId, appointmentId } = verifyAppointmentActionToken(token);
    const updated = await this.appointmentsService.reschedule(clinicId, appointmentId, dto, null);
    return { message: 'Tu cita ha sido reprogramada con éxito.', appointment: updated };
  }

  // ---------------------------------------------------------------------------
  // CRUD
  // ---------------------------------------------------------------------------

  @Get()
  async findAll(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('professionalId') professionalId?: string,
    @Query('patientId') patientId?: string,
    @Query('status') status?: AppointmentStatus,
    @Query('date') date?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ): Promise<Appointment[]> {
    let scopedPatientId = patientId;
    if (isPatientOnlyUser(user)) {
      const ownPatientId = await resolveOwnPatientId(this.db, clinicId, user);
      if (!ownPatientId) return [];
      scopedPatientId = ownPatientId;
    }

    return this.appointmentsService.findAll(clinicId, {
      professionalId,
      patientId: scopedPatientId,
      status,
      dateFrom: dateFrom ?? date,
      dateTo: dateTo ?? date,
      limit,
      offset,
    });
  }

  @Get(':id')
  async findOne(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<Appointment> {
    const appointment = await this.appointmentsService.findOne(clinicId, id);
    await assertPatientOwnership(this.db, clinicId, user, appointment.patientId);
    return appointment;
  }

  @Public()
  @Post('public-book')
  @HttpCode(HttpStatus.CREATED)
  async publicBook(
    @CurrentTenant() clinicId: string,
    @Body() dto: CreatePublicBookingDto,
  ) {
    return this.appointmentsService.createPublicBooking(clinicId, dto);
  }

  /**
   * @deprecated Use POST /appointments/public-book instead. Maintained as alias for backward compatibility.
   */
  @Public()
  @Post('book')
  @HttpCode(HttpStatus.CREATED)
  async book(
    @CurrentTenant() clinicId: string,
    @Body() dto: CreatePublicBookingDto,
  ) {
    return this.appointmentsService.createPublicBooking(clinicId, dto);
  }

  @Post()
  @Roles(UserRole.ADMIN_CLINIC, UserRole.RECEPCION, UserRole.PACIENTE)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAppointmentDto,
  ): Promise<Appointment> {
    await assertPatientOwnership(this.db, clinicId, user, dto.patientId);
    return this.appointmentsService.create(clinicId, dto, user?.id);
  }

  // ---------------------------------------------------------------------------
  // State Machine
  // ---------------------------------------------------------------------------

  @Patch(':id/confirm')
  @Roles(UserRole.ADMIN_CLINIC, UserRole.RECEPCION)
  async confirm(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ): Promise<Appointment> {
    return this.appointmentsService.updateStatus(clinicId, id, AppointmentStatus.CONFIRMED, user.id);
  }

  @Patch(':id/check-in')
  @Roles(UserRole.ADMIN_CLINIC, UserRole.RECEPCION)
  async checkIn(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ): Promise<Appointment> {
    return this.appointmentsService.updateStatus(clinicId, id, AppointmentStatus.CHECKED_IN, user.id);
  }

  @Patch(':id/start')
  @Roles(UserRole.ADMIN_CLINIC, UserRole.PROFESIONAL)
  async start(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ): Promise<Appointment> {
    return this.appointmentsService.updateStatus(clinicId, id, AppointmentStatus.IN_PROGRESS, user.id);
  }

  @Patch(':id/complete')
  @Roles(UserRole.ADMIN_CLINIC, UserRole.PROFESIONAL)
  async complete(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ): Promise<Appointment> {
    return this.appointmentsService.updateStatus(clinicId, id, AppointmentStatus.COMPLETED, user.id);
  }

  @Patch(':id/no-show')
  @Roles(UserRole.ADMIN_CLINIC, UserRole.RECEPCION)
  async noShow(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ): Promise<Appointment> {
    return this.appointmentsService.updateStatus(clinicId, id, AppointmentStatus.NO_SHOW, user.id);
  }

  // ---------------------------------------------------------------------------
  // Cancel / Reschedule
  // ---------------------------------------------------------------------------

  @Patch(':id/cancel')
  @Roles(UserRole.ADMIN_CLINIC, UserRole.RECEPCION, UserRole.PACIENTE)
  async cancel(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CancelAppointmentDto,
  ): Promise<Appointment> {
    const appointment = await this.appointmentsService.findOne(clinicId, id);
    await assertPatientOwnership(this.db, clinicId, user, appointment.patientId);
    return this.appointmentsService.cancel(clinicId, id, dto, user?.id);
  }

  @Post(':id/reschedule')
  @Roles(UserRole.ADMIN_CLINIC, UserRole.RECEPCION, UserRole.PACIENTE)
  @HttpCode(HttpStatus.CREATED)
  async reschedule(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RescheduleAppointmentDto,
  ): Promise<Appointment> {
    const appointment = await this.appointmentsService.findOne(clinicId, id);
    await assertPatientOwnership(this.db, clinicId, user, appointment.patientId);
    return this.appointmentsService.reschedule(clinicId, id, dto, user?.id);
  }

  // ---------------------------------------------------------------------------
  // Status History
  // ---------------------------------------------------------------------------

  @Get(':id/history')
  async getHistory(
    @CurrentTenant() clinicId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const appointment = await this.appointmentsService.findOne(clinicId, id);
    await assertPatientOwnership(this.db, clinicId, user, appointment.patientId);
    return this.appointmentsService.getHistory(clinicId, id);
  }

  // ---------------------------------------------------------------------------
  // Soft Delete
  // ---------------------------------------------------------------------------

  @Delete(':id')
  @Roles(UserRole.ADMIN_CLINIC)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentTenant() clinicId: string,
    @Param('id') id: string,
  ): Promise<void> {
    return this.appointmentsService.softDelete(clinicId, id);
  }
}
