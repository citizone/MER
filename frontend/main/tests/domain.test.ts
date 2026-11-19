import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  initialPayment,
  requestPayment,
  receiveBankEvent,
  markUnknown,
  expirePayment,
  cancelOrder,
} from '../utils/payment-demo.ts'
import { validateContact } from '../utils/contact.ts'

test('matching and replaying a webhook never posts twice', () => {
  const event = { id: 'bank-1', amount: 500000 }
  const paid = receiveBankEvent(requestPayment(initialPayment()), event)
  const replayed = receiveBankEvent(paid, event)
  assert.equal(replayed.status, 'paid')
  assert.equal(replayed.posted, 500000)
  assert.equal(replayed.received, 500000)
  assert.equal(replayed.events.length, 1)
})
test('underpayment and overpayment require reconciliation', () => {
  for (const amount of [300000, 600000]) {
    const result = receiveBankEvent(requestPayment(initialPayment()), {
      id: 'bank-1',
      amount,
    })
    assert.equal(result.status, 'exception')
    assert.equal(result.posted, 0)
    assert.equal(result.received, amount)
  }
})
test('UNKNOWN keeps the original request and resolves by lookup', () => {
  const unknown = markUnknown(requestPayment(initialPayment()))
  assert.equal(requestPayment(unknown), unknown)
  const paid = receiveBankEvent(unknown, { id: 'lookup-1', amount: 500000 })
  assert.equal(paid.posted, 500000)
  assert.equal(paid.status, 'paid')
})
test('late arrivals after expiry or cancellation do not close the order', () => {
  for (const state of [
    expirePayment(requestPayment(initialPayment())),
    cancelOrder(requestPayment(initialPayment())),
  ]) {
    const result = receiveBankEvent(state, { id: 'late-1', amount: 500000 })
    assert.equal(result.status, 'exception')
    assert.equal(result.posted, 0)
    assert.equal(result.received, 500000)
  }
})
test('a second distinct transfer does not change the posted amount', () => {
  const paid = receiveBankEvent(requestPayment(initialPayment()), {
    id: 'one',
    amount: 500000,
  })
  const extra = receiveBankEvent(paid, { id: 'two', amount: 500000 })
  assert.equal(extra.received, 1000000)
  assert.equal(extra.posted, 500000)
  assert.equal(extra.status, 'exception')
})
test('events before requests and invalid amounts cannot mutate state', () => {
  const empty = initialPayment()
  assert.equal(receiveBankEvent(empty, { id: 'one', amount: 500000 }), empty)
  const pending = requestPayment(empty)
  for (const amount of [-1, 0, 0.1, NaN, Infinity])
    assert.equal(receiveBankEvent(pending, { id: 'invalid', amount }), pending)
})
test('contact validation rejects invalid input and excessive lengths', () => {
  const valid = {
    name: 'An',
    email: 'an@example.test',
    phone: '',
    subject: 'Tư vấn',
    content: 'Một cửa hàng',
  }
  assert.deepEqual(validateContact(valid), valid)
  for (const input of [
    null,
    [],
    'text',
    { ...valid, email: 'bad' },
    { ...valid, name: ' ' },
    { ...valid, content: 'x'.repeat(5001) },
    { ...valid, phone: 'x'.repeat(31) },
  ])
    assert.equal(validateContact(input), null)
})
