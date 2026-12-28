import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import {
  ItemDecision,
  Resume,
  ResumeContact,
  ResumeItem,
  ResumeTemplate,
} from "@/types";
import { pollingInterval, usePolling } from "./usePolling";

type Choice = Exclude<ItemDecision, "PENDING">;

export interface ResumePdf {
  file: Blob;
  name: string;
  pages: number;
}

const nameFrom = (header?: string) => {
  const encoded = header?.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  return encoded ? decodeURIComponent(encoded) : "Currículo.pdf";
};

/** O currículo novo de uma análise. Cada mudança é salva na hora. */
export function useResume(analysisId: string | null) {
  const [resume, setResume] = useState<Resume | null>(null);
  const [error, setError] = useState(false);
  const path = `/analyses/${analysisId}/resume`;

  const load = useCallback(async () => {
    if (!analysisId) return;
    try {
      const { data } = await api.get<Resume>(path);
      setResume(data);
      setError(false);
    } catch {
      setError(true);
    }
  }, [analysisId, path]);

  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, resume && pollingInterval([resume]));

  const rewrite = async (answers: { questionId: string; text: string }[]) => {
    try {
      const { data } = await api.post(`${path}/rewrite`, { answers });
      setResume((current) => current && { ...current, status: data.status });
    } catch (err: any) {
      // Outra aba já enviou: mostra como está.
      if (err.response?.status !== 409) throw err;
    }
    await load();
  };

  const replace = (item: ResumeItem) =>
    setResume(
      (current) =>
        current && {
          ...current,
          items: current.items.map((other) =>
            other.id === item.id ? item : other,
          ),
        },
    );

  /** Mostra a escolha antes de salvar. Se não salvar, volta ao que era. */
  const decide = async (
    item: ResumeItem,
    decision: Choice,
    editedText?: string,
  ) => {
    replace({ ...item, decision, editedText: editedText ?? null });
    try {
      const { data } = await api.patch<ResumeItem>(
        `${path}/items/${item.id}`,
        { decision, editedText },
      );
      replace(data);
    } catch (err) {
      replace(item);
      throw err;
    }
  };

  const acceptAll = async () => {
    await api.patch(`${path}/items`, { decision: "ACCEPTED" });
    await load();
  };

  const saveContact = async (contact: ResumeContact) => {
    const { data } = await api.patch<Resume>(path, { contact });
    setResume(data);
  };

  const chooseTemplate = async (template: ResumeTemplate) => {
    const before = resume?.template;
    const show = (value?: ResumeTemplate) =>
      setResume((current) => current && value ? { ...current, template: value } : current);
    show(template);
    try {
      await api.patch(path, { template });
    } catch (err) {
      show(before);
      throw err;
    }
  };

  const createPdf = async (template: ResumeTemplate): Promise<ResumePdf> => {
    const { data, headers } = await api.get<Blob>(`${path}/pdf`, {
      params: { template },
      responseType: "blob",
    });
    return {
      file: data,
      name: nameFrom(headers["content-disposition"]),
      pages: Number(headers["x-resume-pages"]) || 1,
    };
  };

  return {
    resume,
    error,
    load,
    rewrite,
    decide,
    acceptAll,
    saveContact,
    chooseTemplate,
    createPdf,
  };
}

export type ResumeActions = ReturnType<typeof useResume>;
