import { useState } from "react";
import { UploadFormData } from "@/types";
import api from "@/lib/api";
import { requestErrorMessage } from "@/utils/errors";

// Mesmas regras de backend/src/upload/upload.service.ts (validateFile).
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const validateFile = (file: File): string => {
  if (file.type !== "application/pdf") {
    return "Este arquivo não é PDF. Escolha um arquivo em PDF.";
  }
  if (file.size > MAX_FILE_SIZE) {
    return "Este PDF passa de 5 MB. Escolha uma versão menor.";
  }
  return "";
};

export function useFileUpload(onSuccess: () => void) {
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

  const handleFileChange = (file: File | null) => {
    const problem = file ? validateFile(file) : "";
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

    setError("");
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

      await api.post("/upload", formDataObj, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      resetForm();
      onSuccess();
    } catch (err: any) {
      let fallback = "Não foi possível enviar o currículo. Tente de novo.";

      if (err.response?.status === 413) {
        fallback = "Arquivo muito grande. O máximo é 5 MB.";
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
