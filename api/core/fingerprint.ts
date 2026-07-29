/**
 * Fingerprint estável entre scans — é o que faz o delta funcionar.
 * Ver docs/11-data-contract.md §2
 */

/**
 * fingerprint = sha256(len:detectorId | len:entityId | len:discriminator)
 *
 * PROIBIDO no discriminator: timestamp, valor de métrica, contagem, severidade, idade.
 * Qualquer um deles faz todo item virar NEW a cada scan e mata a comparação.
 *
 * DESVIO DELIBERADO DO SPEC (§1.6): a fórmula original é
 * `sha256(detectorId + '|' + entity.id + '|' + discriminator)`, que é AMBÍGUA —
 * ('D01', 'a|b', 'c') e ('D01', 'a', 'b|c') produzem a mesma string e portanto
 * o mesmo fingerprint. Dois findings distintos colidiriam em um só.
 *
 * Não é hipotético: o discriminator do D03 é um padrão de log extraído, que pode
 * conter '|' livremente. Prefixar cada componente com seu comprimento torna a
 * codificação injetiva para qualquer conteúdo.
 *
 * Corrigido agora porque não existe fingerprint persistido ainda — depois do
 * primeiro scan em produção, mudar isto invalidaria todo o histórico.
 */
export async function fingerprint(
  detectorId: string,
  entityId: string,
  discriminator: string,
): Promise<string> {
  const part = (s: string) => `${s.length}:${s}`;
  const input = `${part(detectorId)}|${part(entityId)}|${part(discriminator)}`;
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** sha1 curto para gerar id sintético de entidade (ex.: padrão de alerta no D01). */
export async function shortHash(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}
