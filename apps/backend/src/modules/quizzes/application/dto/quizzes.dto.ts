import { createZodDto } from "nestjs-zod";
import {
  CreateQuizSchema,
  GrantExtraTimeSchema,
  QuizListQuerySchema,
  SaveQuizAnswerSchema,
  StartQuizAttemptSchema,
  SubmitQuizAttemptSchema,
  UpdateQuizSchema,
} from "@packetpulse/types";

export class CreateQuizDto extends createZodDto(CreateQuizSchema) {}
export class QuizListQueryDto extends createZodDto(QuizListQuerySchema) {}
export class SubmitQuizAttemptDto extends createZodDto(SubmitQuizAttemptSchema) {}
export class UpdateQuizDto extends createZodDto(UpdateQuizSchema) {}
export class StartQuizAttemptDto extends createZodDto(StartQuizAttemptSchema) {}
export class SaveQuizAnswerDto extends createZodDto(SaveQuizAnswerSchema) {}
export class GrantExtraTimeDto extends createZodDto(GrantExtraTimeSchema) {}
