import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createQueryTicketCode,
  formatQueryTimestamp,
  mergeUserQueries,
  validateUserQueryInput,
  type UserQueryRecord,
} from './userQueries.ts';

test('validateUserQueryInput enforces minimum length and normalizes category/subject', () => {
  const tooShort = validateUserQueryInput({
    category: 'complaint',
    message: 'hi',
  });
  assert.equal(tooShort.ok, false);

  const valid = validateUserQueryInput({
    category: 'complaint',
    subject: '   Audio stutter on lockscreen  ',
    message: '  Songs pause briefly when screen turns off.  ',
    contact: '@listener ',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.category, 'complaint');
    assert.equal(valid.subject, 'Audio stutter on lockscreen');
    assert.equal(valid.message, 'Songs pause briefly when screen turns off.');
    assert.equal(valid.contact, '@listener');
  }
});

test('createQueryTicketCode creates QRY-XXXX format codes', () => {
  const code = createQueryTicketCode();
  assert.match(code, /^QRY-[A-Z0-9]{4}$/);
});

test('mergeUserQueries deduplicates by ID and prefers received status', () => {
  const local: UserQueryRecord[] = [
    {
      id: 'q1',
      ticketCode: 'QRY-1111',
      category: 'question',
      subject: 'How to share room?',
      message: 'Can friends join with only code?',
      senderName: 'Kartik',
      createdAt: 1000,
      status: 'submitted',
    },
  ];
  const remote: UserQueryRecord[] = [
    {
      id: 'q1',
      ticketCode: 'QRY-1111',
      category: 'question',
      subject: 'How to share room?',
      message: 'Can friends join with only code?',
      senderName: 'Kartik',
      createdAt: 1000,
      status: 'received',
    },
    {
      id: 'q2',
      ticketCode: 'QRY-2222',
      category: 'request',
      subject: 'Lyrics',
      message: 'Please add live synced lyrics!',
      senderName: 'Kartik',
      createdAt: 2000,
      status: 'received',
    },
  ];

  const merged = mergeUserQueries(local, remote);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'q2');
  assert.equal(merged[1].status, 'received');
});

test('formatQueryTimestamp renders friendly relative labels', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatQueryTimestamp(now - 10_000, now), 'Just now');
  assert.equal(formatQueryTimestamp(now - 5 * 60_000, now), '5m ago');
  assert.equal(formatQueryTimestamp(now - 3 * 3600_000, now), '3h ago');
});
