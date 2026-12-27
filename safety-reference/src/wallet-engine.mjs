/**
 * In-memory reference engine for wallet safety tests.
 * NOT connected to Firebase, production data, payment rails, or authentication.
 * Amounts are integer paise. A real deployment must run equivalent operations
 * inside a trusted server-side database transaction.
 */

const clone = (value) => structuredClone(value);
const assertAmount = (amount) => {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new TypeError('amount must be a positive safe integer in paise');
  }
};

export class WalletEngine {
  #retailers = new Map();
  #orders = new Map();
  #recharges = new Map();
  #ledger = [];
  #idempotency = new Map();

  addRetailer({ id, name, balancePaise = 0 }) {
    if (!id || this.#retailers.has(id)) throw new Error('retailer id must be unique');
    if (!Number.isSafeInteger(balancePaise) || balancePaise < 0) throw new TypeError('invalid opening balance');
    this.#retailers.set(id, { id, name, balancePaise, archived: false, archivedAt: null });
    return this.getRetailer(id);
  }

  addOrder({ id, retailerId, amountPaise, status = 'Pending' }) {
    assertAmount(amountPaise);
    if (!this.#retailers.has(retailerId)) throw new Error('retailer not found');
    if (this.#orders.has(id)) throw new Error('order id must be unique');
    this.#orders.set(id, { id, retailerId, amountPaise, status, refundedAt: null });
    return this.getOrder(id);
  }

  addRecharge({ id, retailerId, amountPaise, status = 'Pending' }) {
    assertAmount(amountPaise);
    if (!this.#retailers.has(retailerId)) throw new Error('retailer not found');
    if (this.#recharges.has(id)) throw new Error('recharge id must be unique');
    this.#recharges.set(id, { id, retailerId, amountPaise, status });
    return clone(this.#recharges.get(id));
  }

  archiveRetailer(id, at = new Date().toISOString()) {
    const retailer = this.#requireRetailer(id);
    if (!retailer.archived) {
      retailer.archived = true;
      retailer.archivedAt = at;
    }
    return this.getRetailer(id);
  }

  refundOrder(orderId, idempotencyKey, at = new Date().toISOString()) {
    this.#requireKey(idempotencyKey);
    if (this.#idempotency.has(idempotencyKey)) return this.#repeatOrReject(idempotencyKey, 'ORDER_REFUND', orderId);
    const order = this.#orders.get(orderId);
    if (!order) throw new Error('order not found');
    if (order.status !== 'Pending' && order.status !== 'Delivered') throw new Error('order is not refundable');
    const retailer = this.#requireRetailer(order.retailerId);
    const result = this.#applyCredit(retailer, order.amountPaise, 'ORDER_REFUND', orderId, idempotencyKey, at);
    order.status = 'Refunded';
    order.refundedAt = at;
    this.#idempotency.set(idempotencyKey, { fingerprint: `ORDER_REFUND:${orderId}`, result });
    return clone(result);
  }

  approveRecharge(rechargeId, idempotencyKey, at = new Date().toISOString()) {
    this.#requireKey(idempotencyKey);
    if (this.#idempotency.has(idempotencyKey)) return this.#repeatOrReject(idempotencyKey, 'RECHARGE_APPROVAL', rechargeId);
    const recharge = this.#recharges.get(rechargeId);
    if (!recharge) throw new Error('recharge not found');
    if (recharge.status !== 'Pending') throw new Error('recharge is not pending');
    const retailer = this.#requireRetailer(recharge.retailerId);
    const result = this.#applyCredit(retailer, recharge.amountPaise, 'RECHARGE_APPROVAL', rechargeId, idempotencyKey, at);
    recharge.status = 'Approved';
    this.#idempotency.set(idempotencyKey, { fingerprint: `RECHARGE_APPROVAL:${rechargeId}`, result });
    return clone(result);
  }

  transfer({ fromId, toId, amountPaise, idempotencyKey, at = new Date().toISOString() }) {
    assertAmount(amountPaise);
    this.#requireKey(idempotencyKey);
    if (this.#idempotency.has(idempotencyKey)) return this.#repeatOrReject(idempotencyKey, 'TRANSFER', `${fromId}:${toId}:${amountPaise}`);
    if (fromId === toId) throw new Error('source and destination must differ');
    const from = this.#requireRetailer(fromId);
    const to = this.#requireRetailer(toId);
    if (from.archived || to.archived) throw new Error('archived retailer cannot transact');
    if (from.balancePaise < amountPaise) throw new Error('insufficient balance');
    from.balancePaise -= amountPaise;
    to.balancePaise += amountPaise;
    const result = { idempotencyKey, fromId, toId, amountPaise, type: 'TRANSFER', at };
    this.#ledger.push(Object.freeze(clone(result)));
    this.#idempotency.set(idempotencyKey, { fingerprint: `TRANSFER:${fromId}:${toId}:${amountPaise}`, result });
    return clone(result);
  }

  getRetailer(id) { return clone(this.#requireRetailer(id)); }
  getOrder(id) {
    const value = this.#orders.get(id);
    if (!value) throw new Error('order not found');
    return clone(value);
  }
  getLedger() { return clone(this.#ledger); }

  #repeatOrReject(key, type, reference) {
    const prior = this.#idempotency.get(key);
    const fingerprint = `${type}:${reference}`;
    if (prior.fingerprint !== fingerprint) throw new Error('idempotency key already used for a different operation');
    return clone(prior.result);
  }
  #applyCredit(retailer, amountPaise, type, referenceId, idempotencyKey, at) {
    retailer.balancePaise += amountPaise;
    const entry = Object.freeze({ idempotencyKey, retailerId: retailer.id, amountPaise, type, referenceId, at });
    this.#ledger.push(entry);
    return { ...entry };
  }
  #requireRetailer(id) {
    const retailer = this.#retailers.get(id);
    if (!retailer) throw new Error('retailer not found');
    return retailer;
  }
  #requireKey(key) {
    if (typeof key !== 'string' || key.trim().length < 8) throw new TypeError('idempotency key must be at least 8 characters');
  }
}
