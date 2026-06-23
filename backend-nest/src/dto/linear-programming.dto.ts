import { IsArray, IsIn, IsInt, IsNumber, IsString, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class ConstraintDto {
  @IsArray()
  @IsNumber({}, { each: true })
  coefficients: number[];

  @IsString()
  @IsIn(['<=', '>=', '='])
  operator: string;

  @IsNumber()
  rhs: number;
}

export class LinearProgrammingDto {
  @IsString()
  @IsIn(['max', 'min'])
  objective: string;

  @IsArray()
  @IsNumber({}, { each: true })
  zCoefficients: number[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConstraintDto)
  constraints: ConstraintDto[];

  @IsInt()
  @Min(2)
  @Max(5)
  variables: number;

  @IsString()
  @IsIn(['graphic', 'simplex', 'two_phases'])
  method: string;
}
