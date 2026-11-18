import { describe, it, expect } from 'vitest';
import { cnpjProblem, extractCnpjsFromRows, isValidCnpj, normalizeCnpj } from '@/lib/integrators/cnpj';

describe('normalizeCnpj', () => {
  it('remove máscara', () => expect(normalizeCnpj('11.222.333/0001-81')).toBe('11222333000181'));
  it('repõe zeros à esquerda', () => expect(normalizeCnpj(1234567000190)).toBe('01234567000190'));
});

describe('isValidCnpj', () => {
  it('aceita CNPJ com dígitos corretos (o mesmo da planilha de exemplo)', () => {
    expect(isValidCnpj('11222333000181')).toBe(true);
    expect(isValidCnpj('37380533000156')).toBe(true);
  });
  it('recusa dígito verificador errado e sequências repetidas', () => {
    expect(isValidCnpj('11222333000182')).toBe(false);
    expect(isValidCnpj('00000000000000')).toBe(false);
  });
});

describe('cnpjProblem', () => {
  it('explica o motivo', () => {
    expect(cnpjProblem('123')).toBe('CNPJ com 3 dígitos (esperado 14)');
    expect(cnpjProblem('11222333000182')).toBe('Dígito verificador inválido');
    expect(cnpjProblem('abc')).toBe('Valor sem números ("abc")');
    expect(cnpjProblem('11.222.333/0001-81')).toBeNull();
  });
});

describe('extractCnpjsFromRows', () => {
  it('informa a linha do Excel e o motivo de cada problema', () => {
    const rows = [
      ['nome', 'CNPJ'],          // linha 1
      ['A', '11.222.333/0001-81'], // linha 2
      ['B', ''],                 // linha 3 (vazia, ignorada)
      ['C', '123'],              // linha 4
      ['D', '11222333000181'],   // linha 5 (duplicado)
      ['E', '11222333000182'],   // linha 6
      ['F', '37380533000156'],   // linha 7
    ];
    const result = extractCnpjsFromRows(rows);

    expect(result.columnFound).toBe(true);
    expect(result.totalRows).toBe(5);
    expect(result.valid).toEqual(['11222333000181', '37380533000156']);
    expect(result.validLines).toEqual([2, 7]);
    expect(result.issues).toEqual([
      { line: 4, value: '123', reason: 'CNPJ com 3 dígitos (esperado 14)', severity: 'error' },
      { line: 5, value: '11222333000181', reason: 'Duplicado (já aparece na linha 2)', severity: 'warning' },
      { line: 6, value: '11222333000182', reason: 'Dígito verificador inválido', severity: 'error' },
    ]);
  });

  it('sem cabeçalho usa a primeira coluna', () => {
    const result = extractCnpjsFromRows([['11222333000181'], ['37380533000156']]);
    expect(result.columnFound).toBe(false);
    expect(result.valid).toEqual(['11222333000181', '37380533000156']);
    expect(result.validLines).toEqual([1, 2]);
  });
});
