/** PDF mínimo, para os testes montarem qualquer currículo sem guardar arquivo. */
export interface PdfText {
  text: string;
  x?: number;
  y?: number;
  link?: string;
}

const escape = (text: string) => text.replace(/[\\()]/g, '\\$&');

/** Cada página é uma lista de textos; sem posição, descem linha a linha. */
export function buildPdf(pages: (string | PdfText)[][]): Buffer {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body);

  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(''); // a árvore de páginas entra depois, quando os números existem
  add(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );

  const pageNumbers = pages.map((texts) => {
    const placed = texts
      .map((item) => (typeof item === 'string' ? { text: item } : item))
      .map((item: PdfText, i) => ({ x: 50, y: 800 - i * 14, ...item }));

    const operators = placed
      .map(({ text, x, y }) => `1 0 0 1 ${x} ${y} Tm (${escape(text)}) Tj`)
      .join('\n');
    const content = `BT /F1 10 Tf\n${operators}\nET`;
    const stream = add(
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    );
    const links = placed
      .filter(({ link }) => link)
      .map(({ text, x, y, link }) =>
        add(
          `<< /Type /Annot /Subtype /Link /Rect [${x} ${y - 2} ${x + text.length * 5} ${y + 9}] /A << /S /URI /URI (${escape(link)}) >> >>`,
        ),
      );
    return add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${stream} 0 R /Resources << /Font << /F1 3 0 R >> >> /Annots [${links.map((n) => `${n} 0 R`).join(' ')}] >>`,
    );
  });
  objects[1] = `<< /Type /Pages /Count ${pageNumbers.length} /Kids [${pageNumbers.map((n) => `${n} 0 R`).join(' ')}] >>`;

  let file = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('');
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return Buffer.from(file, 'latin1');
}
