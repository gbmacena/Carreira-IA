import { useState } from "react";
import { UploadFormData } from "@/types";
import api from "@/lib/api";
import { requestErrorMessage } from "@/utils/errors";

// Mesmas regras de backend/src/analysis (submission.service.ts e create-analysis.dto.ts).
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const MAX_JOB_LENGTH = 10000;

const validateFile = async (file: File): Promise<string> => {
  if (file.type !== "application/pdf") {
    return "Este arquivo não é PDF. Escolha um arquivo em PDF.";
  }
  if (file.size > MAX_FILE_SIZE) {
    return "Este PDF passa de 5 MB. Escolha uma versão menor.";
  }
  const start = await file.slice(0, 1024).text();
  if (!start.includes("%PDF-")) {
    return "Este arquivo tem nome de PDF, mas não é um PDF. Exporte o currículo em PDF e escolha de novo.";
  }
  return "";
};

/** `repeated`: a API devolveu a análise que já existia, sem gastar um envio. */
export function useFileUpload(onSuccess: (repeated: boolean) => void) {
  const [formData, setFormData] = useState<UploadFormData>({
    file: null,
    jobDescription: "",
    candidateLevel: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fileError, setFileError] = useState("");

  const updateFormData = (updates: Partial<UploadFormData>) => {
    setFormData((prev) => ({ ...prev, ...updates }));
  };

  const clearFileInput = () => {
    const fileInput = document.getElementById(
      "file-upload",
    ) as HTMLInputElement;
    if (fileInput) fileInput.value = "";
  };

  const handleFileChange = async (file: File | null) => {
    const problem = file ? await validateFile(file) : "";
    if (problem) clearFileInput();
    updateFormData({ file: problem ? null : file });
    setFileError(problem);
    setError("");
  };

  const resetForm = () => {
    setFormData({
      file: null,
      jobDescription: "",
      candidateLevel: "",
    });

    clearFileInput();
  };

  const submitUpload = async () => {
    if (!formData.file) {
      setError("Escolha um arquivo PDF");
      return;
    }

    if (formData.jobDescription.length > MAX_JOB_LENGTH) {
      setError(
        "A descrição da vaga passa de 10.000 caracteres. Deixe só os requisitos e as atividades.",
      );
      return;
    }

    setError("");
    setFileError("");
    setLoading(true);

    try {
      const formDataObj = new FormData();
      formDataObj.append("file", formData.file);

      if (formData.jobDescription) {
        formDataObj.append("jobDescription", formData.jobDescription);
      }

      if (formData.candidateLevel) {
        formDataObj.append("candidateLevel", formData.candidateLevel);
      }

      const { status } = await api.post("/analyses", formDataObj, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      resetForm();
      onSuccess(status === 200);
    } catch (err: any) {
      // O PDF foi lido e não serve: o aviso fica junto do arquivo.
      if (err.response?.status === 422) {
        setFileError(requestErrorMessage(err, "Este PDF não pôde ser lido."));
        return;
      }

      let fallback = "Não foi possível enviar o currículo. Tente de novo.";

      if (err.response?.status === 413) {
        fallback = "Este PDF passa de 5 MB. Escolha uma versão menor.";
      } else if (err.response?.status === 400) {
        fallback = "Arquivo inválido. Confira se é um PDF válido.";
      } else if (err.response?.status === 503) {
        fallback =
          "Serviço temporariamente indisponível. Tente de novo em alguns minutos.";
      }

      setError(requestErrorMessage(err, fallback));
    } finally {
      setLoading(false);
    }
  };

  return {
    formData,
    loading,
    error,
    fileError,
    handleFileChange,
    updateFormData,
    submitUpload,
    resetForm,
  };
}
