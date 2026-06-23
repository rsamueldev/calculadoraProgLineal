import { Controller, Get, Post, Body } from '@nestjs/common';
import { AppService } from './app.service';
import { LinearProgrammingDto } from './dto/linear-programming.dto';

@Controller('api')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  getHealth() {
    return { status: 'ok', message: 'API Gateway NestJS operando correctamente.' };
  }

  @Post('solve')
  solveProblem(@Body() payload: LinearProgrammingDto) {
    // Tarea 2: Mock response para comprobar flujo
    return {
      status: 'optimal',
      zValue: 42.5,
      solution: { x1: 10, x2: 5 },
      message: 'Integración exitosa. Los datos fueron recibidos y validados por el Gateway.',
      receivedPayload: payload
    };
  }
}
