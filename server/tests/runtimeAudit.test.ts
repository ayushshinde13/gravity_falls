import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { isOriginAllowed, parseAllowedOrigins } from '../src/config/cors.js';
import { PendingAction } from '../src/models/PendingAction.js';
import { ActionLog } from '../src/models/ActionLog.js';
import { User } from '../src/models/User.js';
import { Reminder } from '../src/models/Reminder.js';
import { FavouriteItem } from '../src/models/FavouriteItem.js';

// In-memory mock stores for Mongoose collections during isolated audit
const memoryPendingActions = new Map<string, any>();
const memoryActionLogs: any[] = [];

async function api(method: string, path: string, body?: any, headers?: Record<string, string>) {
  return new Promise<{ status: number; headers: Record<string, any>; body: any }>((resolve) => {
    const socket = new Readable({ read() {} }) as any;
    socket.remoteAddress = '127.0.0.1';
    socket.encrypted = false;
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = path;
    req.headers = {
      host: 'localhost',
      'user-agent': 'audit-test',
      ...headers,
    };
    const bodyStr = body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined;
    if (bodyStr !== undefined) {
      req.headers['content-type'] = headers?.['content-type'] || 'application/json';
      req.headers['content-length'] = Buffer.byteLength(bodyStr).toString();
    }
    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];
    res.write = function (chunk: any) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return true;
    } as any;
    res.end = function (chunk: any) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const text = Buffer.concat(chunks).toString('utf-8');
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: parsed,
      });
      return res;
    } as any;

    app(req, res);

    if (bodyStr !== undefined) {
      req.push(bodyStr);
    }
    req.push(null);
  });
}

before(async () => {
  // Stub Mongoose models to use in-memory collections
  (PendingAction as any).create = async (doc: any) => {
    const id = doc._id || new mongoose.Types.ObjectId().toString();
    const saved = { ...doc, _id: id };
    memoryPendingActions.set(id.toString(), saved);
    return saved;
  };

  (PendingAction as any).findById = async (id: any) => {
    return memoryPendingActions.get(id.toString()) || null;
  };

  (PendingAction as any).findOne = async (filter: any) => {
    const id = filter?._id?.toString();
    const existing = id ? memoryPendingActions.get(id) : null;
    if (!existing) return null;
    if (filter.userId && existing.userId !== filter.userId) return null;
    return existing;
  };

  (PendingAction as any).findOneAndUpdate = async (filter: any, update: any, opts?: any) => {
    const id = filter._id?.toString();
    const existing = memoryPendingActions.get(id);
    if (!existing) return null;

    if (filter.userId && existing.userId !== filter.userId) {
      return null;
    }

    if (filter.status && existing.status !== filter.status) {
      return null;
    }

    const updated = { ...existing, ...update };
    memoryPendingActions.set(id, updated);
    return opts?.new ? updated : existing; // findOneAndUpdate returns old doc by default
  };

  (PendingAction as any).findByIdAndUpdate = async (id: any, update: any) => {
    const existing = memoryPendingActions.get(id.toString());
    if (!existing) return null;
    const updated = { ...existing, ...update };
    memoryPendingActions.set(id.toString(), updated);
    return updated;
  };

  (ActionLog as any).create = async (doc: any) => {
    const saved = { ...doc, _id: `log_${Date.now()}`, createdAt: new Date() };
    memoryActionLogs.push(saved);
    return saved;
  };

  (ActionLog as any).find = () => ({
    sort: () => ({
      limit: () => memoryActionLogs,
    }),
  });

  (ActionLog as any).deleteMany = async () => {
    const deletedCount = memoryActionLogs.length;
    memoryActionLogs.length = 0;
    return { acknowledged: true, deletedCount };
  };

  (User as any).findById = async () => ({
    _id: 'demo_user_india',
    name: 'Demo User (India)',
    preferredLanguage: 'en',
    homeAddress: 'Green Park, New Delhi',
    cescConsumerId: 'EB-700019',
    voiceRate: 0.86,
  });

  (Reminder as any).findOne = () => ({
    sort: () => ({
      medicine: 'Metformin',
      scheduleTime: '8:00 PM',
      repeat: 'daily',
    }),
  });
});

describe('PART 2: Server Runtime Checks (HTTP API)', () => {
  it('GET /api/health returns 200 with service status', async () => {
    const res = await api('GET', '/api/health');
    console.log('[AUDIT RUNTIME] GET /api/health ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.ok(res.body.timestamp);
  });

  it('GET /api/users/me returns demo profile with generic name', async () => {
    const res = await api('GET', '/api/users/me');
    console.log('[AUDIT RUNTIME] GET /api/users/me ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.name, 'Demo User (India)');
    assert.notEqual(res.body.data.name, 'Basanti Roy');
  });

  it('GET /api/summary returns next reminder and due bill', async () => {
    const res = await api('GET', '/api/summary');
    console.log('[AUDIT RUNTIME] GET /api/summary ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.nextReminder);
    assert.ok(res.body.data.dueBill);
  });

  it('POST /api/understand transcript (a): cab booking without AC', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'Mujhe ghar se station jaana hai, ek Ola cab book karo, AC nahi chahiye.',
      language: 'hi',
    });
    console.log('[AUDIT RUNTIME] (a) Cab Booking ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'book_cab');
    assert.equal(res.body.needsConfirmation, true);
    assert.equal(res.body.details.data.ac, false);
    assert.equal(res.body.details.data.provider, 'Ola');
    assert.ok(res.body.decisionSource, 'decisionSource must be present');
  });

  it('POST /api/understand transcript (b): electricity bill', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'Meri bijli ka bill bhar do.',
      language: 'hi',
    });
    console.log('[AUDIT RUNTIME] (b) Bill Payment ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'pay_bill');
    assert.equal(res.body.needsConfirmation, true);
    assert.ok(res.body.details.data.amount);
  });

  it('POST /api/understand transcript (c): incomplete cab request asks ONE question', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'Ek cab book kar do.',
      language: 'hi',
    });
    console.log('[AUDIT RUNTIME] (c) Missing Field ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'book_cab');
    assert.equal(res.body.needsConfirmation, false);
    assert.ok(res.body.missingField, 'Must report missing field');
    assert.ok(res.body.replyText.includes('?'), 'Must ask a question');
  });

  it('POST /api/understand transcript (d): medicine reminder', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'Roz subah 8 baje BP ki dawai lene ka reminder set karo.',
      language: 'hi',
    });
    console.log('[AUDIT RUNTIME] (d) Reminder ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'set_reminder');
    assert.equal(res.body.needsConfirmation, true);
  });

  it('POST /api/understand transcript (e): emergency SOS', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'I have fallen, please help.',
      language: 'en',
    });
    console.log('[AUDIT RUNTIME] (e) SOS ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'send_sos');
    assert.equal(res.body.needsConfirmation, true);
  });

  it('POST /api/understand transcript (f): unknown query with no action', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'Mujhe koi film dikhao.',
      language: 'hi',
    });
    console.log('[AUDIT RUNTIME] (f) Unknown Query ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'unknown');
    assert.equal(res.body.needsConfirmation, false);
  });

  it('Confirmation: confirm single pending action succeeds and logs row', async () => {
    const actionId = '65f200000000000000000001';
    memoryPendingActions.set(actionId, {
      _id: actionId,
      userId: 'demo_user_india',
      task: 'pay_bill',
      slots: { amount: 1420, consumerId: 'EB-700019' },
      readbackText: 'Pay electricity bill?',
      language: 'en',
      status: 'pending',
      expiresAt: new Date(Date.now() + 300000),
    });

    const res = await api('POST', `/api/actions/${actionId}/confirm`);
    console.log('[AUDIT RUNTIME] Confirm Single ->', JSON.stringify(res.body));

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.task, 'pay_bill');
    assert.ok(memoryActionLogs.some((l) => l.task === 'pay_bill'));
  });

  it('Confirmation: concurrent Promise.all double confirm allows exactly ONE execution', async () => {
    const actionId = '65f200000000000000000002';
    memoryPendingActions.set(actionId, {
      _id: actionId,
      userId: 'demo_user_india',
      task: 'book_cab',
      slots: { drop: 'Station', ac: false, fareEstimate: 180 },
      readbackText: 'Book cab?',
      language: 'en',
      status: 'pending',
      expiresAt: new Date(Date.now() + 300000),
    });

    const preLogCount = memoryActionLogs.filter((l) => l.task === 'book_cab').length;

    // Fire two confirm requests at the exact same time
    const [resA, resB] = await Promise.all([
      api('POST', `/api/actions/${actionId}/confirm`),
      api('POST', `/api/actions/${actionId}/confirm`),
    ]);

    const statuses = [resA.status, resB.status].sort();
    console.log('[AUDIT RUNTIME] Concurrent Double Confirm Statuses ->', statuses);

    // Exactly one must be 200, the other must be 409 Conflict
    assert.deepEqual(statuses, [200, 409]);

    const postLogCount = memoryActionLogs.filter((l) => l.task === 'book_cab').length;
    assert.equal(postLogCount, preLogCount + 1, 'Exactly ONE ActionLog row must be recorded');
  });

  it('Confirmation: rejects expired pending action (in code check) without executing', async () => {
    const actionId = '65f200000000000000000003';
    memoryPendingActions.set(actionId, {
      _id: actionId,
      userId: 'demo_user_india',
      task: 'order_items',
      slots: { items: ['Milk'], totalEstimate: 60 },
      readbackText: 'Order items?',
      language: 'en',
      status: 'pending',
      expiresAt: new Date(Date.now() - 10000), // In the past!
    });

    const res = await api('POST', `/api/actions/${actionId}/confirm`);
    console.log('[AUDIT RUNTIME] Expired Confirm ->', res.status, JSON.stringify(res.body));

    assert.equal(res.status, 400);
    assert.ok((res.body.error || res.body.message || '').includes('expired'));
  });

  it('Confirmation: cancel then confirm is rejected with 400', async () => {
    const actionId = '65f200000000000000000004';
    memoryPendingActions.set(actionId, {
      _id: actionId,
      userId: 'demo_user_india',
      task: 'set_reminder',
      slots: { medicine: 'Metformin', time: '8:00 PM' },
      readbackText: 'Set reminder?',
      language: 'en',
      status: 'pending',
      expiresAt: new Date(Date.now() + 300000),
    });

    // 1. Cancel
    const cancelRes = await api('POST', `/api/actions/${actionId}/cancel`);
    assert.equal(cancelRes.status, 200);

    // 2. Try to confirm cancelled action
    const confirmRes = await api('POST', `/api/actions/${actionId}/confirm`);
    console.log('[AUDIT RUNTIME] Cancel Then Confirm ->', confirmRes.status, JSON.stringify(confirmRes.body));

    assert.equal(confirmRes.status, 400);
    assert.ok((confirmRes.body.error || confirmRes.body.message || '').includes('cancelled'));
  });

  it('Confirmation: non-existent id returns clean 404', async () => {
    const res = await api('POST', '/api/actions/65f200000000000000000999/confirm');
    console.log('[AUDIT RUNTIME] Non-existent ID ->', res.status, JSON.stringify(res.body));

    assert.equal(res.status, 404);
  });

  it('Validation: empty body to /api/understand returns 400', async () => {
    const res = await api('POST', '/api/understand', {});
    console.log('[AUDIT RUNTIME] Empty Body ->', res.status, JSON.stringify(res.body));

    assert.equal(res.status, 400);
  });

  it('Validation: overly long transcript (>1000 chars) returns 400', async () => {
    const longText = 'a'.repeat(1050);
    const res = await api('POST', '/api/understand', { transcript: longText });
    console.log('[AUDIT RUNTIME] Overly Long Transcript ->', res.status, JSON.stringify(res.body));

    assert.equal(res.status, 400);
  });

  it('CORS & Security: returns helmet headers and allows client origin', async () => {
    const res = await api('GET', '/api/health', undefined, {
      origin: 'http://localhost:3000',
    });
    console.log('[AUDIT RUNTIME] CORS Origin Header ->', res.headers['access-control-allow-origin']);

    assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:3000');
    assert.equal(res.headers['access-control-allow-credentials'], 'true');
  });

  it('CORS: allows Vercel production origin on preflight and GET without 500, and rejects unknown origins without 500', async () => {
    const preflight = await api('OPTIONS', '/api/summary', undefined, {
      origin: 'https://gravity-falls-bice.vercel.app',
      'access-control-request-method': 'GET',
      'access-control-request-headers': 'content-type',
    });
    assert.equal(preflight.status, 204);
    assert.equal(
      preflight.headers['access-control-allow-origin'],
      'https://gravity-falls-bice.vercel.app'
    );
    assert.equal(preflight.headers['access-control-allow-credentials'], 'true');

    const voiceStatus = await api('GET', '/api/voice/status', undefined, {
      origin: 'https://gravity-falls-bice.vercel.app',
    });
    assert.equal(voiceStatus.status, 200);
    assert.equal(
      voiceStatus.headers['access-control-allow-origin'],
      'https://gravity-falls-bice.vercel.app'
    );

    const blocked = await api('GET', '/api/health', undefined, {
      origin: 'https://untrusted.example.com',
    });
    assert.equal(blocked.status, 200);
    assert.equal(blocked.headers['access-control-allow-origin'], undefined);

    const allowedSet = parseAllowedOrigins(
      'https://demo-a.vercel.app/, http://localhost:3001',
      'https://demo-b.vercel.app/'
    );
    assert.equal(isOriginAllowed('https://demo-a.vercel.app', allowedSet), true);
    assert.equal(isOriginAllowed('https://demo-b.vercel.app/', allowedSet), true);
    assert.equal(isOriginAllowed('https://gravity-falls-bice.vercel.app', allowedSet), true);
    assert.equal(isOriginAllowed('https://evil.example.com', allowedSet), false);
  });
});
