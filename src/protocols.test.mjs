import assert from 'node:assert/strict';
import test from 'node:test';
import { supplyByProtocol } from './protocols.mjs';

test('supplyByProtocol splits balances into wallets and protocols', () => {
  const holders = [
    { owner: '7s1da8DduuBFqGra5bJBjpnvL5E9mGzCuMk1Qkh4or2Z', amountUi: 80 },
    { owner: '2NhLJRL9AeooN1DYv5b2LrcyCqZZbvrPp16N4gAjQEWk', amountUi: 10 },
    { owner: 'EatQ6wallet', amountUi: 7, isPda: false },
    { owner: 'empty', amountUi: 0 },
  ];
  const isProgram = (h) => !h.owner.startsWith('Eat');
  assert.deepEqual(supplyByProtocol(holders, {}, isProgram), { wallets: 7, protocols: { 'Jupiter Lend': 80, Kamino: 10 } });
});
