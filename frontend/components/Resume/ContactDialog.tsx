import { useState } from "react";
import { Campo } from "@/components/papel/Campo";
import { ErroCaneta } from "@/components/papel/Caneta";
import { Button } from "@/components/ui/button";
import { Dialogo } from "@/components/ui/dialog";
import { ResumeContact, ResumeLink } from "@/types";
import { requestErrorMessage } from "@/utils/errors";

const FIELDS = [
  { key: "name", label: "Nome", max: 100 },
  { key: "title", label: "Título profissional", max: 120 },
  { key: "city", label: "Cidade", max: 80 },
  { key: "phone", label: "Telefone", max: 40, type: "tel" },
  { key: "email", label: "E-mail", max: 120, type: "email" },
] as const;
const MAX_LINKS = 8;

interface ContactDialogProps {
  contact: ResumeContact;
  open: boolean;
  onClose: () => void;
  onSave: (contact: ResumeContact) => Promise<void>;
}

export function ContactDialog(props: ContactDialogProps) {
  return (
    <Dialogo
      aberto={props.open}
      onAbertoChange={(open) => !open && props.onClose()}
      titulo="Nome, título e contatos"
      descricao="O que ficar vazio não aparece no currículo."
    >
      {/* Monta de novo a cada abertura, com o que está salvo. */}
      <ContactForm {...props} />
    </Dialogo>
  );
}

function ContactForm({ contact, onClose, onSave }: ContactDialogProps) {
  const [form, setForm] = useState(contact);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const setLink = (at: number, change: Partial<ResumeLink>) =>
    setForm({
      ...form,
      links: form.links.map((link, index) =>
        index === at ? { ...link, ...change } : link,
      ),
    });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const links = form.links
        .map(({ label, url }) => ({ label: label.trim(), url: url.trim() }))
        .filter(({ label, url }) => label || url)
        .map(({ label, url }) => ({
          label,
          url: !url || /^https?:\/\//i.test(url) ? url : `https://${url}`,
        }));
      await onSave({ ...form, links });
      onClose();
    } catch (err) {
      setError(requestErrorMessage(err, "Não salvou. Tente de novo."));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="w-full space-y-5">
      {FIELDS.map(({ key, label, max, ...input }) => (
        <Campo
          key={key}
          id={`contato-${key}`}
          rotulo={label}
          maxLength={max}
          value={form[key] ?? ""}
          onChange={(event) => setForm({ ...form, [key]: event.target.value })}
          {...input}
        />
      ))}

      {form.links.map((link, index) => (
        <fieldset key={index} className="border-t pt-4">
          <legend className="sr-only">Link {index + 1}</legend>
          <div className="grid gap-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <Campo
              id={`link-nome-${index}`}
              rotulo="Nome do link"
              maxLength={60}
              value={link.label}
              onChange={(event) => setLink(index, { label: event.target.value })}
            />
            <Campo
              id={`link-endereco-${index}`}
              rotulo="Endereço"
              inputMode="url"
              maxLength={300}
              value={link.url}
              onChange={(event) => setLink(index, { url: event.target.value })}
            />
          </div>
          <button
            type="button"
            onClick={() =>
              setForm({
                ...form,
                links: form.links.filter((_, other) => other !== index),
              })
            }
            className="mt-1 min-h-11 underline hover:no-underline"
          >
            Tirar {link.label || "este link"}
          </button>
        </fieldset>
      ))}
      {form.links.length < MAX_LINKS && (
        <button
          type="button"
          onClick={() =>
            setForm({ ...form, links: [...form.links, { label: "", url: "" }] })
          }
          className="min-h-11 underline hover:no-underline"
        >
          Incluir link
        </button>
      )}

      {error && <ErroCaneta>{error}</ErroCaneta>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Salvando..." : "Salvar"}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
