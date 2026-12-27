// Mesmos pesos de backend/src/analysis/config/scoring.config.ts
const NIVEIS = ["Estágio", "Júnior", "Pleno", "Sênior"];
const PESOS: [string, number[]][] = [
  ["Formatação", [20, 15, 8, 5]],
  ["Clareza", [25, 20, 12, 10]],
  ["Experiência", [5, 20, 35, 35]],
  ["Habilidades", [30, 20, 15, 15]],
  ["Impacto", [20, 25, 30, 35]],
];

export function PesosPorNivel() {
  return (
    <section className="grid gap-8 border-t border-tinta py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-24">
      <div>
        <h2 className="titulo-secao">A nota muda com o seu nível</h2>
        <p className="mt-4 max-w-[48ch]">
          No estágio, experiência vale só 5% da nota geral. Para sênior, vale
          35%. Você diz em que nível está e cada critério recebe o peso certo.
        </p>
      </div>
      <table className="w-full border-collapse self-start text-left">
        <caption className="sr-only">
          Peso de cada critério na nota geral, em porcentagem, por nível
        </caption>
        <thead>
          <tr className="align-bottom text-[min(0.875rem,3.7vw)] sm:text-base">
            <th scope="col" className="pb-3 font-normal">
              Peso em %
            </th>
            {NIVEIS.map((nivel) => (
              <th key={nivel} scope="col" className="pb-3 text-right font-bold">
                {nivel}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PESOS.map(([criterio, valores]) => (
            <tr key={criterio} className="border-t border-lapis">
              <th
                scope="row"
                className="py-2 pr-1 text-[min(0.9375rem,4vw)] font-bold sm:text-xl"
              >
                {criterio}
              </th>
              {valores.map((valor, i) => (
                <td
                  key={NIVEIS[i]}
                  className="py-2 text-right font-extrabold leading-tight"
                  style={{
                    fontSize: `clamp(1rem, ${0.6 + valor * 0.035}rem + 1vw, ${1 + valor * 0.065}rem)`,
                  }}
                >
                  {valor}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
