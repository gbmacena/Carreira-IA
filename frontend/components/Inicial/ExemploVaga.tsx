import { Insercao, NotaCirculada } from "@/components/papel/Caneta";

export function ExemploVaga() {
  return (
    <section className="border-t border-tinta py-16 lg:py-24">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:gap-16">
        <div className="folha p-margem lg:order-1">
          <p className="text-[0.9375rem] text-lapis">Trecho de vaga inventada</p>
          <p className="mt-2 text-[clamp(1.25rem,1rem+0.9vw,1.75rem)] font-medium leading-snug">
            Buscamos pessoa desenvolvedora front-end pleno, com React,
            TypeScript e testes automatizados com Cypress. Conhecimento de
            acessibilidade (WCAG) é obrigatório.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-5 border-t pt-7">
            <NotaCirculada
              valor="46"
              sufixo="%"
              descricao="Aderência do exemplo: 46%"
              className="text-5xl"
            />
            <div className="caneta">
              <p>Faltam no currículo:</p>
              <ul className="flex flex-wrap gap-x-5 text-[1.5rem] font-bold leading-snug">
                {["Cypress", "WCAG"].map((termo) => (
                  <li key={termo} className="flex items-center gap-1.5">
                    <Insercao />
                    {termo}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div className="lg:order-2">
          <h2 className="titulo-secao">Compare com a vaga que você quer</h2>
          <p className="mt-4 max-w-[48ch]">
            Cole o texto do anúncio junto com o PDF. A análise mostra quanto do
            que a vaga pede aparece no currículo, quais palavras faltam e o que
            ajustar antes de se candidatar.
          </p>
        </div>
      </div>
    </section>
  );
}
