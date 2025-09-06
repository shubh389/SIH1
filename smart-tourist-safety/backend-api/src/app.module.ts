import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { TouristsModule } from './modules/tourists/tourists.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { GeofencingModule } from './modules/geofencing/geofencing.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    AuthModule,
    TouristsModule,
    AlertsModule,
    GeofencingModule,
    PaymentsModule,
    DashboardModule,
    HealthModule,
  ],
})
export class AppModule {}
