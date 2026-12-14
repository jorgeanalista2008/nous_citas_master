import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { CurrentTenant, CurrentUser, Roles } from '../../common/decorators';
import { JwtAuthGuard, RolesGuard, TenantGuard } from '../../common/guards';
import { ClinicSettingsService } from './clinic-settings.service';
import { UpdateClinicSettingsDto } from './dto/update-clinic-settings.dto';
import { UpdateCommissionRateDto } from './dto/update-commission-rate.dto';

@Controller('clinic-settings')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@Roles('ADMIN_CLINIC')
export class ClinicSettingsController {
  constructor(private readonly service: ClinicSettingsService) {}
  @Get() get(@CurrentTenant() clinicId: string) { return this.service.get(clinicId); }
  @Get('commissions') listCommissionRates(@CurrentTenant() clinicId: string) { return this.service.listCommissionRates(clinicId); }
  @Put('commissions/:professionalId') setCommissionRate(@CurrentTenant() clinicId: string, @CurrentUser() user: { id: string }, @Param('professionalId', ParseUUIDPipe) professionalId: string, @Body() dto: UpdateCommissionRateDto) {
    return this.service.setCommissionRate(clinicId, professionalId, dto.percentage, user.id);
  }
  @Put() update(@CurrentTenant() clinicId: string, @CurrentUser() user: { id: string }, @Body() dto: UpdateClinicSettingsDto) {
    return this.service.update(clinicId, dto, user.id);
  }
}
