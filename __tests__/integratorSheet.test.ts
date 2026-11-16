import { describe, it, expect } from 'vitest';
import { extractCnpjsFromRows, normalizeCnpj } from '@/lib/integrators/cnpj';

describe('normalizeCnpj', () => {
  it('remove máscara', () => expect(normalizeCnpj('12.345.678/0001-90')).toBe('12345678000190'));
  it('repõe zeros à esquerda', () => expect(normalizeCnpj(1234567000190)).toBe('01234567000190'));
});

describe('extractCnpjsFromRows', () => {
  it('usa a coluna cnpj e remove duplicados', () => {
    const rows = [['nome', 'CNPJ'], ['A', '12.345.678/0001-90'], ['B', '12345678000190'], ['C', '123']];
    expect(extractCnpjsFromRows(rows)).toEqual({ valid: ['12345678000190'], invalid: ['123'] });
  });

  it('sem cabeçalho usa a primeira coluna', () => {
    const rows = [['12345678000190'], ['98765432000110']];
    expect(extractCnpjsFromRows(rows).valid).toEqual(['12345678000190', '98765432000110']);
  });
});
