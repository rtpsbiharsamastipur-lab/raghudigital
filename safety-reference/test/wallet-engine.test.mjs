import test from 'node:test';
import assert from 'node:assert/strict';
import { WalletEngine } from '../src/wallet-engine.mjs';

const setup = () => {
  const engine = new WalletEngine();
  engine.addRetailer({ id: 'r1', name: 'Retailer One', balancePaise: 10000 });
  engine.addRetailer({ id: 'r2', name: 'Retailer Two', balancePaise: 0 });
  return engine;
};

test('repeated refund request credits wallet only once', () => {
  const engine = setup();
  engine.addOrder({ id: 'o1', retailerId: 'r1', amountPaise: 2500 });
  engine.refundOrder('o1', 'refund-order-o1');
  engine.refundOrder('o1', 'refund-order-o1');
  assert.equal(engine.getRetailer('r1').balancePaise, 12500);
  assert.equal(engine.getOrder('o1').status, 'Refunded');
  assert.equal(engine.getLedger().length, 1);
});

test('recharge approval is idempotent', () => {
  const engine = setup();
  engine.addRecharge({ id: 'c1', retailerId: 'r1', amountPaise: 5000 });
  engine.approveRecharge('c1', 'approve-recharge-c1');
  engine.approveRecharge('c1', 'approve-recharge-c1');
  assert.equal(engine.getRetailer('r1').balancePaise, 15000);
  assert.equal(engine.getLedger().length, 1);
});

test('same idempotency key cannot be reused for a second operation', () => {
  const engine = setup();
  engine.addRecharge({ id: 'c1', retailerId: 'r1', amountPaise: 5000 });
  engine.approveRecharge('c1', 'shared-key-0001');
  engine.addOrder({ id: 'o1', retailerId: 'r1', amountPaise: 2000 });
  assert.throws(() => engine.refundOrder('o1', 'shared-key-0001'), /different operation/);
  assert.equal(engine.getRetailer('r1').balancePaise, 15000);
  assert.equal(engine.getLedger().length, 1);
});

test('archive preserves retailer and history while blocking new transfers', () => {
  const engine = setup();
  engine.addOrder({ id: 'o1', retailerId: 'r1', amountPaise: 1000 });
  engine.archiveRetailer('r1', '2026-12-27T00:00:00.000Z');
  assert.equal(engine.getRetailer('r1').archived, true);
  assert.equal(engine.getOrder('o1').id, 'o1');
  assert.throws(() => engine.transfer({ fromId: 'r1', toId: 'r2', amountPaise: 100, idempotencyKey: 'transfer-001' }), /archived retailer/);
});

test('transfer debits, credits and appends one ledger entry', () => {
  const engine = setup();
  engine.transfer({ fromId: 'r1', toId: 'r2', amountPaise: 2500, idempotencyKey: 'transfer-001' });
  assert.equal(engine.getRetailer('r1').balancePaise, 7500);
  assert.equal(engine.getRetailer('r2').balancePaise, 2500);
  assert.equal(engine.getLedger().length, 1);
});

test('rejects non-integer or non-positive money amounts', () => {
  const engine = setup();
  assert.throws(() => engine.addOrder({ id: 'bad', retailerId: 'r1', amountPaise: 1.5 }), /positive safe integer/);
  assert.throws(() => engine.addRecharge({ id: 'bad2', retailerId: 'r1', amountPaise: 0 }), /positive safe integer/);
});

test('insufficient transfer leaves both balances and ledger unchanged', () => {
  const engine = setup();
  assert.throws(() => engine.transfer({
    fromId: 'r2', toId: 'r1', amountPaise: 100, idempotencyKey: 'transfer-short-01'
  }), /insufficient balance/);
  assert.equal(engine.getRetailer('r2').balancePaise, 0);
  assert.equal(engine.getRetailer('r1').balancePaise, 10000);
  assert.equal(engine.getLedger().length, 0);
});

test('returned ledger snapshots cannot mutate the internal ledger', () => {
  const engine = setup();
  engine.addRecharge({ id: 'c1', retailerId: 'r1', amountPaise: 500 });
  engine.approveRecharge('c1', 'approve-recharge-c1');
  const snapshot = engine.getLedger();
  snapshot[0].amountPaise = 999999;
  snapshot.push({ type: 'FAKE' });
  assert.equal(engine.getLedger().length, 1);
  assert.equal(engine.getLedger()[0].amountPaise, 500);
});

test('transfer retry with the same key does not move money twice', () => {
  const engine = setup();
  engine.transfer({ fromId: 'r1', toId: 'r2', amountPaise: 2500, idempotencyKey: 'transfer-retry-01' });
  engine.transfer({ fromId: 'r1', toId: 'r2', amountPaise: 2500, idempotencyKey: 'transfer-retry-01' });
  assert.equal(engine.getRetailer('r1').balancePaise, 7500);
  assert.equal(engine.getRetailer('r2').balancePaise, 2500);
  assert.equal(engine.getLedger().length, 1);
});

test('reusing a transfer key with a different amount is rejected', () => {
  const engine = setup();
  engine.transfer({ fromId: 'r1', toId: 'r2', amountPaise: 2500, idempotencyKey: 'transfer-key-001' });
  assert.throws(() => engine.transfer({
    fromId: 'r1', toId: 'r2', amountPaise: 3000, idempotencyKey: 'transfer-key-001'
  }), /different operation/);
  assert.equal(engine.getRetailer('r1').balancePaise, 7500);
  assert.equal(engine.getRetailer('r2').balancePaise, 2500);
  assert.equal(engine.getLedger().length, 1);
});
