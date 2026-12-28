import { checkStrong } from './guard';
import { dropsLetter, fixCapitals } from './spelling';

describe('escrita da frase nova', () => {
  it.each([
    ['Fiz um site para Umas 60 pessoas', 'Fiz um site para umas 60 pessoas'],
    ['Atendo Cerca de 30 pessoas', 'Atendo cerca de 30 pessoas'],
    // Começo de frase, nome e sigla ficam.
    ['Umas 60 pessoas usam. Desde 2023', 'Umas 60 pessoas usam. Desde 2023'],
    ['Trabalhei na Para Todos', 'Trabalhei na Para Todos'],
    ['Fiz a API com Docker e Redis', 'Fiz a API com Docker e Redis'],
  ])('%s → %s', (text, expected) => {
    expect(fixCapitals(text)).toBe(expected);
  });

  it('o negrito acompanha a maiúscula corrigida', () => {
    const text = 'Fiz um site para umas 60 pessoas';
    expect(checkStrong(text, ['Umas 60 pessoas'])).toEqual(['umas 60 pessoas']);
  });

  it.each([
    ['Cadastro de clientes', 'Cadstro clientes', true],
    ['Uso PostgreSQL', 'Uso Postgrsql', true],
    // A IA corrigindo a pessoa.
    ['Cadstro de clientes', 'Cadastro clientes', false],
    ['Atendimennto na loja', 'Atendimento na loja', false],
    // Outra forma da mesma palavra.
    ['Clientes atendidos', 'Cliente atendido', false],
    ['Trabalhando com vendas', 'Trabalhado com vendas', false],
  ])('%s → %s: falta letra? %s', (source, text, expected) => {
    expect(dropsLetter(source, text)).toBe(expected);
  });
});
