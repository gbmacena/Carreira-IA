import { useState } from "react";
import Image from "next/image";
import { ErroCaneta } from "@/components/papel/Caneta";
import { Button } from "@/components/ui/button";
import { ResumeActions } from "@/hooks/useResume";
import { cn } from "@/lib/utils";
import { Resume, ResumeTemplate } from "@/types";
import { requestErrorMessage } from "@/utils/errors";
import { downloadFile, openInTab } from "@/utils/files";
import { ContactDialog } from "./ContactDialog";

const TEMPLATES: { value: ResumeTemplate; name: string; when: string }[] = [
  {
    value: "CLASSIC",
    name: "Clássico",
    when: "Nome no centro e datas à direita. Serve para a maioria das vagas.",
  },
  {
    value: "COMPACT",
    name: "Compacto",
    when: "Tenta caber em 1 página. Para pouca experiência ou mudança de área.",
  },
  {
    value: "DETAILED",
    name: "Detalhado",
    when: "Mais espaço para cada emprego. Para carreira longa.",
  },
];

interface DownloadProps {
  resume: Resume;
  actions: ResumeActions;
}

export function Download({ resume, actions }: DownloadProps) {
  const { template, contact, items } = resume;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [overflowed, setOverflowed] = useState(false);
  const undecided = items.filter(
    ({ suggestedText, decision }) => suggestedText && decision === "PENDING",
  ).length;

  const choose = async (value: ResumeTemplate) => {
    setOverflowed(false);
    setError("");
    try {
      await actions.chooseTemplate(value);
    } catch (err) {
      setError(requestErrorMessage(err, "O visual não foi salvo. Tente de novo."));
    }
  };

  const create = async (deliver: (file: Blob, name: string) => void) => {
    setBusy(true);
    setError("");
    try {
      const { file, name, pages } = await actions.createPdf(template);
      setOverflowed(template === "COMPACT" && pages > 1);
      deliver(file, name);
    } catch (err: any) {
      setError(
        err?.response?.status === 429
          ? "Foram muitos PDFs seguidos. Espere um minuto e tente de novo."
          : err?.response
            ? "O PDF não foi gerado. Tente de novo."
            : requestErrorMessage(err, "O PDF não foi gerado. Tente de novo."),
      );
      throw err;
    } finally {
      setBusy(false);
    }
  };

  const contacts = [
    contact.city,
    contact.phone,
    contact.email,
    ...contact.links.map(({ label }) => label),
  ].filter(Boolean);

  return (
    <section aria-labelledby="titulo-visual">
      <div className="border-b px-margem py-9">
        <h2 id="titulo-visual" className="titulo-secao">
          Escolha o visual
        </h2>
        <fieldset className="mt-7">
          <legend className="sr-only">Visual do currículo</legend>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
            {TEMPLATES.map(({ value, name, when }) => {
              const chosen = value === template;
              return (
                <label
                  key={value}
                  className="group grid cursor-pointer grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-4 sm:block"
                >
                  <span
                    className={cn(
                      "block border-2 p-1 group-focus-within:outline group-focus-within:outline-[3px] group-focus-within:outline-offset-[3px] group-focus-within:outline-tinta",
                      chosen
                        ? "border-tinta"
                        : "border-linha group-hover:border-lapis",
                    )}
                  >
                    <Image
                      src={`/visuais/${value.toLowerCase()}.webp`}
                      alt=""
                      width={520}
                      height={735}
                      unoptimized
                      className="block h-auto w-full"
                    />
                  </span>
                  <span className="block">
                    <span className="flex min-h-11 items-center gap-3 text-xl font-extrabold sm:mt-2">
                      <input
                        type="radio"
                        name="visual"
                        value={value}
                        checked={chosen}
                        onChange={() => choose(value)}
                        className="h-5 w-5 accent-tinta outline-none"
                      />
                      {name}
                    </span>
                    <span className="block text-[0.9375rem] text-lapis">
                      {when}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div className="linha-folha border-b">
        <div>
          <h3 className="text-xl font-extrabold leading-snug">
            Nome, título e contatos
          </h3>
          <p className="mt-2 font-bold [overflow-wrap:anywhere]">
            {contact.name ?? "Sem nome no currículo"}
          </p>
          {contact.title && (
            <p className="[overflow-wrap:anywhere]">{contact.title}</p>
          )}
          <p className="text-lapis [overflow-wrap:anywhere]">
            {contacts.join(" · ") || "Sem contatos"}
          </p>
        </div>
        <div className="flex items-center">
          <Button
            variant="outline"
            onClick={() => setEditing(true)}
            aria-label="Editar nome, título e contatos"
          >
            Editar
          </Button>
        </div>
      </div>

      <div className="px-margem py-9">
        {undecided > 0 && (
          <p className="mb-5 max-w-[60ch]">
            {undecided === 1
              ? "1 frase está sem decisão e sai como estava no original."
              : `${undecided} frases estão sem decisão e saem como estavam no original.`}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button
            disabled={busy}
            onClick={() => create(downloadFile).catch(() => {})}
          >
            {busy ? "Gerando o PDF..." : "Baixar PDF"}
          </Button>
          <button
            type="button"
            disabled={busy}
            onClick={() => openInTab(create)}
            className="min-h-11 underline hover:no-underline"
          >
            Ver antes de baixar
          </button>
        </div>
        <div role="status">
          {overflowed && (
            <p className="mt-4 max-w-[60ch]">
              Seu currículo passou de 1 página neste visual. Nada foi cortado.
            </p>
          )}
        </div>
        {error && <ErroCaneta className="mt-4">{error}</ErroCaneta>}
      </div>

      <ContactDialog
        contact={contact}
        open={editing}
        onClose={() => setEditing(false)}
        onSave={actions.saveContact}
      />
    </section>
  );
}
