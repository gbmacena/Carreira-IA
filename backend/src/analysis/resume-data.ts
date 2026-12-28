import { Prisma } from '@prisma/client';
import { SourceContact } from '../resume/resume-text';
import { ResumeDraft } from '../resume/structure/resume-structure';

/** Currículo enviado antes desta versão não tem as linhas originais. */
export function readContact(saved: Prisma.JsonValue): SourceContact {
  return {
    name: null,
    city: null,
    email: null,
    phone: null,
    links: [],
    originalLines: {},
    ...(saved as object),
  };
}

export async function createResume(
  prisma: Prisma.TransactionClient,
  analysisId: string,
  { contact, sections, items, questions }: ResumeDraft,
): Promise<void> {
  const { id: resumeId } = await prisma.resume.create({
    data: {
      analysisId,
      contact: contact as unknown as Prisma.InputJsonObject,
      structure: sections as unknown as Prisma.InputJsonArray,
      items: {
        createMany: {
          data: items.map((item, position) => ({ ...item, position })),
        },
      },
    },
  });
  await prisma.resumeQuestion.createMany({
    data: questions.map((question, position) => ({
      ...question,
      resumeId,
      position,
    })),
  });
}
