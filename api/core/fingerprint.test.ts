/**
 * Fingerprint estável é o que faz o delta funcionar.
 * Se ele muda entre scans, todo item vira NEW e a comparação morre.
 */

import { fingerprint, shortHash } from './fingerprint';

describe('fingerprint', () => {
  it('é determinístico', async () => {
    const a = await fingerprint('D12', 'cluster/ns/workload', 'container_restarts');
    const b = await fingerprint('D12', 'cluster/ns/workload', 'container_restarts');
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });

  it('separa por detector, entidade e discriminator', async () => {
    const base = await fingerprint('D12', 'e1', 'd1');
    expect(await fingerprint('D04', 'e1', 'd1')).not.toBe(base);
    expect(await fingerprint('D12', 'e2', 'd1')).not.toBe(base);
    expect(await fingerprint('D12', 'e1', 'd2')).not.toBe(base);
  });

  it('NÃO muda quando o valor da métrica muda — a regra crítica', async () => {
    // sqs-demo com 678 restarts hoje e 679 amanhã tem que ser o MESMO finding.
    const hoje = await fingerprint('D12', 'loan-app/sqs-demo/sqs-demo', 'container_restarts');
    const amanha = await fingerprint('D12', 'loan-app/sqs-demo/sqs-demo', 'container_restarts');
    expect(hoje).toBe(amanha);
  });

  it('não colide por concatenação ambígua', async () => {
    // 'a|b' + 'c' não pode dar o mesmo que 'a' + 'b|c'
    const x = await fingerprint('D01', 'a|b', 'c');
    const y = await fingerprint('D01', 'a', 'b|c');
    expect(x).not.toBe(y);
  });

  it('shortHash gera id curto e estável', async () => {
    const a = await shortHash('Backoff event');
    expect(a).toHaveLength(16);
    expect(await shortHash('Backoff event')).toBe(a);
    expect(await shortHash('Out-of-memory kills')).not.toBe(a);
  });
});
