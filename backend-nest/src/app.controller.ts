import { Controller, Get, Post, Body, HttpException, HttpStatus } from '@nestjs/common';
import { AppService } from './app.service';
import { LinearProgrammingDto } from './dto/linear-programming.dto';
import axios from 'axios';

@Controller('api')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  getHealth() {
    return { status: 'ok', message: 'API Gateway NestJS operando correctamente.' };
  }

  @Post('solve')
  async solveProblem(@Body() payload: LinearProgrammingDto) {
    if (payload.method === 'graphic' && payload.variables === 2) {
      try {
        // Enviar petición al motor matemático en Python
        const response = await axios.post('http://localhost:8000/graphic', payload);
        return response.data;
      } catch (error) {
        throw new HttpException(
          error.response?.data?.detail || 'Error al comunicarse con el motor matemático en Python',
          HttpStatus.INTERNAL_SERVER_ERROR
        );
      }
    } else if (payload.method === 'simplex') {
      try {
        const response = await axios.post('http://localhost:8000/simplex', payload);
        return response.data;
      } catch (error) {
        throw new HttpException(
          error.response?.data?.detail || 'Error al comunicarse con el motor matemático en Python (Simplex)',
          HttpStatus.INTERNAL_SERVER_ERROR
        );
      }
    } else if (payload.method === 'two_phases') {
      try {
        const response = await axios.post('http://localhost:8000/two_phases', payload);
        return response.data;
      } catch (error) {
        throw new HttpException(
          error.response?.data?.detail || 'Error al comunicarse con el motor matemático en Python (Dos Fases)',
          HttpStatus.INTERNAL_SERVER_ERROR
        );
      }
    }
  }
}
