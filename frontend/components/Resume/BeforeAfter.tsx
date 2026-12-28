import { useEffect, useId, useRef, useState } from "react";
import { ErroCaneta, Riscado } from "@/components/papel/Caneta";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ResumeActions } from "@/hooks/useResume";
import { cn } from "@/lib/utils";
import { Resume, ResumeItem } from "@/types";
import { requestErrorMessage } from "@/utils/errors";
import { answerOf, blockReason, groupItems } from "@/utils/resume";

const NOT_SAVED = "Não salvou. Tente de novo.";

interface BeforeAfterProps {
  resume: Resume;
  decide: ResumeActions["decide"];
  acceptAll: ResumeActions["acceptAll"];
}

export function BeforeAfter({ resume, decide, acceptAll }: BeforeAfterProps) {
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState("");
  const groups = groupItems(resume);
  const suggested = resume.items.filter(({ suggestedText }) => suggestedText);
  const decided = suggested.filter(({ decision }) => decision !== "PENDING");

  const accept = async () => {
    setAccepting(true);
    setError("");
    try {
      await acceptAll();
    } catch (err) {
      setError(requestErrorMessage(err, NOT_SAVED));
    } finally {
      setAccepting(false);
    }
  };

  return (
    <section aria-labelledby="titulo-curriculo">
      <div className="linha-folha border-b">
        <div>
          <h2 id="titulo-curriculo" tabIndex={-1} className="titulo-secao">
            Antes e depois
          </h2>
          <p className="mt-4 max-w-[60ch]">
            {suggested.length > 0
              ? "Confira cada frase antes de usar. A que você não decidir sai como estava."
              : groups.length > 0
                ? "A IA não mudou nenhuma frase. Edite as que quiser, ou baixe como estão."
                : "Não há frases para mudar neste currículo. Escolha o visual e baixe."}
          </p>
        </div>
        {suggested.length > 0 && (
          <div className="flex flex-col items-start justify-center gap-3">
            <p role="status">
              {decided.length} de {suggested.length}{" "}
              {suggested.length === 1 ? "decidida" : "decididas"}
            </p>
            {decided.length < suggested.length && (
              <Button variant="outline" onClick={accept} disabled={accepting}>
                {accepting
                  ? "Aceitando..."
                  : decided.length > 0
                    ? "Aceitar as que faltam"
                    : "Aceitar todas"}
              </Button>
            )}
            {error && <ErroCaneta>{error}</ErroCaneta>}
          </div>
        )}
      </div>

      {groups.map(({ title, items }, index) => (
        <div key={index}>
          {title && (
            <h3 className="border-b bg-folha-ativa px-margem py-3 font-extrabold leading-snug [overflow-wrap:anywhere]">
              {title}
            </h3>
          )}
          <ul>
            {items.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                answer={answerOf(resume, item.id)}
                decide={decide}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function ItemRow({
  item,
  answer,
  decide,
}: {
  item: ResumeItem;
  answer: string | null;
  decide: ResumeActions["decide"];
}) {
  const { originalText, suggestedText, decision, editedText } = item;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const field = useId();
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  // O formulário some com o foco dentro: ele volta para o botão que o abriu.
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  const save = async (...choice: Parameters<typeof decide>) => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await decide(...choice);
      setEditing(false);
    } catch (err) {
      setError(requestErrorMessage(err, NOT_SAVED));
    } finally {
      setSaving(false);
    }
  };
  const edit = () => {
    setText(editedText ?? suggestedText ?? originalText);
    setError("");
    setEditing(true);
  };

  const isEdited = decision === "EDITED";
  const next = isEdited ? editedText : suggestedText;
  const changes = next !== null && decision !== "REJECTED";
  const options = [
    ...(suggestedText
      ? [
          {
            label: "Aceitar",
            chosen: decision === "ACCEPTED",
            choose: () => save(item, "ACCEPTED"),
          },
        ]
      : []),
    ...(suggestedText || isEdited
      ? [
          {
            label: "Manter a original",
            chosen: decision === "REJECTED",
            choose: () => save(item, "REJECTED"),
          },
        ]
      : []),
    { label: "Editar", chosen: isEdited, choose: edit },
  ];

  return (
    <li className="linha-folha border-b">
      <div>
        {editing ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              save(item, "EDITED", text.replace(/\s+/g, " ").trim());
            }}
          >
            <p className="text-[0.9375rem] text-lapis">Como estava</p>
            <p className="max-w-[62ch] [overflow-wrap:anywhere]">
              {originalText}
            </p>
            <label htmlFor={field} className="mt-4 block font-bold">
              Sua frase
            </label>
            <Textarea
              id={field}
              autoFocus
              required
              maxLength={600}
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="mt-1.5 max-w-[44rem]"
            />
            <div className="mt-4 flex flex-wrap gap-3">
              <Button type="submit" disabled={saving || !text.trim()}>
                {saving ? "Salvando..." : "Salvar frase"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(false)}
              >
                Cancelar
              </Button>
            </div>
          </form>
        ) : (
          <dl className="max-w-[62ch] space-y-3 [overflow-wrap:anywhere]">
            <div>
              <dt className="text-[0.9375rem] text-lapis">
                {changes ? "Antes" : "Fica como estava"}
              </dt>
              <dd>
                {changes ? <Riscado>{originalText}</Riscado> : originalText}
              </dd>
            </div>
            {next !== null && (
              <div>
                <dt className="text-[0.9375rem] text-lapis">
                  {decision === "REJECTED"
                    ? "Sugestão que você não usou"
                    : isEdited
                      ? "Sua frase"
                      : "Depois"}
                </dt>
                <dd
                  className={cn(
                    changes ? "text-lg font-bold leading-snug" : "text-lapis",
                  )}
                >
                  {next}
                </dd>
              </div>
            )}
          </dl>
        )}
      </div>

      <div className="flex flex-col items-start justify-center gap-3">
        {!suggestedText && !isEdited && (item.blockReason || answer) && (
          <div>
            {item.blockReason ? (
              <p className="caneta leading-snug">
                Mantivemos a sua: {blockReason(item.blockReason)}
              </p>
            ) : (
              <p>A IA não mudou esta frase.</p>
            )}
            {answer && (              <p className="mt-2 text-[0.9375rem] [overflow-wrap:anywhere]">
                Você respondeu “{answer}”. Se quiser, inclua isso na frase.
              </p>
            )}
          </div>
        )}
        {!editing && (
          <div
            role="group"
            aria-label={`O que fazer com: ${originalText}`}
            className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch"
          >
            {options.map(({ label, chosen, choose }) => (
              <Button
                key={label}
                ref={label === "Editar" ? editButton : undefined}
                variant={chosen ? "default" : "outline"}
                aria-pressed={chosen}
                aria-disabled={saving || undefined}
                onClick={choose}
                className="min-h-11 px-4 py-2 text-base"
              >
                {label}
              </Button>
            ))}
          </div>
        )}
        {error && <ErroCaneta>{error}</ErroCaneta>}
      </div>
    </li>
  );
}
