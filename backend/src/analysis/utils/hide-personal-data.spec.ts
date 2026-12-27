import { hidePersonalData } from './hide-personal-data';

describe('hidePersonalData', () => {
  it.each([
    ['ana.silva+vagas@gmail.com', '[e-mail oculto]'],
    ['+55 (11) 98765-4321', '[telefone oculto]'],
    ['+55 11 98765 4321', '[telefone oculto]'],
    ['(11) 98765-4321', '[telefone oculto]'],
    ['(11) 9 8765-4321', '[telefone oculto]'],
    ['(21) 3456-7890', '[telefone oculto]'],
    ['11 98765-4321', '[telefone oculto]'],
    ['11987654321', '[telefone oculto]'],
    ['98765-4321', '[telefone oculto]'],
    ['CPF: 123.456.789-09', 'CPF: [CPF oculto]'],
    ['CPF 12345678909', 'CPF [CPF oculto]'],
    ['CEP 01310-100', 'CEP [CEP oculto]'],
    ['CEP: 01310100', 'CEP: [CEP oculto]'],
    ['linkedin.com/in/ana-silva', '[link oculto]'],
    ['https://www.linkedin.com/in/ana', '[link oculto]'],
    ['github.com/anasilva | React', '[link oculto] | React'],
    ['www.anasilva.com.br', '[link oculto]'],
    ['anasilva.dev', '[link oculto]'],
    ['ana.github.io/portfolio', '[link oculto]'],
    ['Portfólio: anasilva.com.br', 'Portfólio: [link oculto]'],
  ])('troca %s', (text, expected) => {
    expect(hidePersonalData(text)).toBe(expected);
  });

  it.each([
    'Jan 2019 - Dez 2021',
    '2019-2021',
    '03/2020 a 12/2023',
    '01/02/2020 - 15/08/2023',
    '2020-01-15',
    'De 15 2019-2021',
    'Reduzi o tempo em 35% e atendi 120.000 usuários',
    'R$ 1.234.567,89 em vendas',
    'Mais de 95000 pedidos em 2023',
    '10.000.000 de acessos',
    'Node.js, ASP.NET, Vue.js, Socket.io e Next.js 14.2.35',
    'Desenvolvedor na Booking.com e na Magalu.com.br',
    'GitHub, GitLab CI e LinkedIn Ads',
    'CNPJ 12.345.678/0001-90',
  ])('não mexe em: %s', (text) => {
    expect(hidePersonalData(text)).toBe(text);
  });
});
