import { Module } from '@nestjs/common';
import { PdfReaderService } from './pdf-reader.service';

@Module({
  providers: [PdfReaderService],
  exports: [PdfReaderService],
})
export class ResumeModule {}
