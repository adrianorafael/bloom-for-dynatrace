/**
 * Testes do core do BLOOM.
 *
 * Usa `testEnvironment: node` em vez do `@dynatrace/js-runtime/lib/test-environment`
 * do template: aquele é incompatível com a versão de Jest instalada
 * (`clearMocksOnScope is not a function`). Os módulos testados aqui — scoring,
 * delta, fingerprint — são lógica pura e não dependem do runtime Dynatrace.
 * Testes que exercitem os clients SDK precisarão de mocks explícitos.
 */
/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  clearMocks: true,
  testMatch: ['**/*.test.ts'],
};
