import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErroCaneta } from "@/components/papel/Caneta";
import { CANDIDATE_LEVELS } from "@/constants";
import { useFileUpload } from "@/hooks/useFileUpload";
import { cn } from "@/lib/utils";
import { Usage } from "@/types";
import { formatTime } from "@/utils/format";

interface UploadFormProps {
  onUploadSuccess: () => void;
  /** Depois de cada envio, aceito ou não. */
  onSubmitted: () => void;
  usage: Usage | null;
}

const usageText = ({ resumesLeft, resumesPerDay, resetsAt }: Usage) => {
  if (resumesLeft === 0) {
    return `Você já usou os ${resumesPerDay} currículos de hoje. Pode enviar de novo a partir das ${formatTime(resetsAt)}.`;
  }
  return `Hoje você ainda pode enviar ${resumesLeft} ${resumesLeft === 1 ? "currículo" : "currículos"}.`;
};

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function UploadForm({
  onUploadSuccess,
  onSubmitted,
  usage,
}: UploadFormProps) {
  const [sent, setSent] = useState<false | "new" | "repeated">(false);
  const sentRef = useRef<HTMLParagraphElement>(null);

  // O botão apaga ao limpar o formulário; o foco vai para a confirmação.
  useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);

  const {
    formData,
    loading,
    error,
    fileError,
    handleFileChange,
    updateFormData,
    submitUpload,
  } = useFileUpload((repeated) => {
    setSent(repeated ? "repeated" : "new");
    onUploadSuccess();
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitUpload();
    onSubmitted();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSent(false);
    handleFileChange(e.target.files?.[0] || null);
  };

  return (
    <section
      aria-labelledby="titulo-envio"
      className="folha px-6 py-8 sm:px-9 sm:py-10"
    >
      <h2
        id="titulo-envio"
        className="text-2xl font-extrabold leading-tight tracking-[-0.02em]"
      >
        Enviar currículo
      </h2>

      <form onSubmit={handleSubmit} className="mt-6 space-y-7">
        <div>
          <Label htmlFor="file-upload">Arquivo em PDF</Label>
          <div
            className={cn(
              "relative mt-2 flex min-h-32 flex-col justify-center rounded-[3px] border-2 px-5 py-4 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-tinta",
              formData.file
                ? "border-tinta"
                : "border-dashed border-lapis hover:border-tinta",
            )}
          >
            <span className="break-words text-lg font-bold leading-snug [overflow-wrap:anywhere]">
              {formData.file
                ? formData.file.name
                : "Escolha ou solte o PDF"}
            </span>
            <span
              id="file-upload-ajuda"
              className="mt-1 text-[0.9375rem] leading-snug text-lapis"
            >
              {formData.file
                ? `${formatSize(formData.file.size)}. Escolha outro para trocar.`
                : "Até 5 MB, com texto selecionável. Escaneado não funciona."}
            </span>
            <input
              id="file-upload"
              type="file"
              accept=".pdf"
              onChange={handleFileInputChange}
              aria-describedby={
                fileError
                  ? "file-upload-erro file-upload-ajuda"
                  : "file-upload-ajuda"
              }
              aria-invalid={fileError ? true : undefined}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
          {fileError && (
            <ErroCaneta id="file-upload-erro" className="mt-2">
              {fileError}
            </ErroCaneta>
          )}
        </div>

        <fieldset>
          <legend className="font-bold leading-snug">Seu nível hoje</legend>
          <p className="mt-1 text-[0.9375rem] leading-snug text-lapis">
            Define o peso de cada critério na nota.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-x-4">
            {CANDIDATE_LEVELS.map((level) => (
              <label
                key={level.value}
                className="flex min-h-11 cursor-pointer items-center gap-3"
              >
                <input
                  type="radio"
                  name="candidateLevel"
                  value={level.value}
                  required
                  checked={formData.candidateLevel === level.value}
                  onChange={(e) =>
                    updateFormData({ candidateLevel: e.target.value })
                  }
                  className="h-5 w-5 shrink-0 accent-tinta"
                />
                {level.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <Label htmlFor="jobDescription">Descrição da vaga (opcional)</Label>
          <Textarea
            id="jobDescription"
            aria-describedby="jobDescription-ajuda"
            value={formData.jobDescription}
            onChange={(e) => updateFormData({ jobDescription: e.target.value })}
            rows={5}
            className="mt-2"
          />
          <p
            id="jobDescription-ajuda"
            className="mt-1.5 text-[0.9375rem] leading-snug text-lapis"
          >
            Cole o texto do anúncio para ver a aderência e as palavras que
            faltam.
          </p>
        </div>

        {error && <ErroCaneta>{error}</ErroCaneta>}

        <div>
          <Button
            type="submit"
            className="w-full"
            disabled={loading || !formData.file}
            aria-describedby={
              !formData.file && !sent ? "envio-falta-pdf" : undefined
            }
          >
            {loading ? "Enviando..." : "Enviar para análise"}
          </Button>
          {!formData.file && !sent && (
            <p
              id="envio-falta-pdf"
              className="mt-3 text-[0.9375rem] leading-snug text-lapis"
            >
              Falta escolher o PDF para poder enviar.
            </p>
          )}
          {sent && (
            <p
              ref={sentRef}
              role="status"
              tabIndex={-1}
              className="mt-3 font-bold leading-snug"
            >
              {sent === "repeated"
                ? "Você já enviou este currículo. O resultado está na lista de análises."
                : "Currículo enviado. Acompanhe na lista de análises."}
            </p>
          )}
          {usage && !error && (
            <p className="mt-3 text-[0.9375rem] leading-snug text-lapis">
              {usageText(usage)}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
