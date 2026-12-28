import { Module } from '@nestjs/common';
import { ResumePdfService } from './pdf/resume-pdf.service';
import { PdfReaderService } from './pdf-reader.service';

@Module({
  providers: [PdfReaderService, ResumePdfService],
  exports: [PdfReaderService, ResumePdfService],
})
export class ResumeModule {}
