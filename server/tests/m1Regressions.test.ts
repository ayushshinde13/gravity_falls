import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { PendingAction } from '../src/models/PendingAction.js';
import { ActionLog } from '../src/models/ActionLog.js';
import { User } from '../src/models/User.js';
import { Contact } from '../src/models/Contact.js';
import { Reminder } from '../src/models/Reminder.js';
import { FavouriteItem } from '../src/models/FavouriteItem.js';
import {
  confirmPendingAction,
  cancelPendingAction,
} from '../src/services/pendingAction.service.js';
import { handleCallContact } from '../src/services/intents/callContact.handler.js';
import { understandUtterance } from '../src/services/llm/llm.service.js';
import { keywordFallback } from '../src/services/llm/keywordFallback.js';
import { env } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { ApiError } from '../src/utils/ApiError.js';

const memoryPendingActions = new Map<string, any>();
const memoryActionLogs: any[] = [];
let memoryContacts: any[] = [];
let memoryFavourites: any[] = [];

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
      'user-agent': 'm1-regression-test',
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

describe('M1 Regressions: Safety Gate, Multi-Turn, Validation, Ownership & Security', () => {
  const originals: Record<string, any> = {};

  before(() => {
    originals.PendingActionCreate = PendingAction.create;
    originals.PendingActionFindById = PendingAction.findById;
    originals.PendingActionFindOne = PendingAction.findOne;
    originals.PendingActionFindOneAndUpdate = PendingAction.findOneAndUpdate;
    originals.PendingActionFindByIdAndUpdate = PendingAction.findByIdAndUpdate;
    originals.ActionLogCreate = ActionLog.create;
    originals.ActionLogDeleteMany = ActionLog.deleteMany;
    originals.UserFindById = User.findById;
    originals.UserFindOneAndUpdate = User.findOneAndUpdate;
    originals.ContactFind = Contact.find;
    originals.ContactFindOne = Contact.findOne;
    originals.ContactFindOneAndDelete = Contact.findOneAndDelete;
    originals.ReminderFindOneAndDelete = Reminder.findOneAndDelete;
    originals.FavouriteFind = FavouriteItem.find;
    originals.FavouriteFindOneAndDelete = FavouriteItem.findOneAndDelete;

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
      if (filter.userId && existing.userId !== filter.userId) return null;
      if (filter.status && existing.status !== filter.status) return null;

      const updated = { ...existing, ...update };
      memoryPendingActions.set(id, updated);
      return opts?.new ? updated : existing;
    };

    (PendingAction as any).findByIdAndUpdate = async (id: any, update: any) => {
      const existing = memoryPendingActions.get(id.toString());
      if (!existing) return null;
      const updated = { ...existing, ...update };
      memoryPendingActions.set(id.toString(), updated);
      return updated;
    };

    (ActionLog as any).create = async (doc: any) => {
      const saved = { ...doc, _id: new mongoose.Types.ObjectId().toString(), createdAt: new Date() };
      memoryActionLogs.push(saved);
      return saved;
    };

    (ActionLog as any).deleteMany = async (filter: any) => {
      const beforeCount = memoryActionLogs.length;
      const remaining = memoryActionLogs.filter((l) => filter.userId && l.userId !== filter.userId);
      const deletedCount = beforeCount - remaining.length;
      memoryActionLogs.length = 0;
      memoryActionLogs.push(...remaining);
      return { acknowledged: true, deletedCount };
    };

    (User as any).findById = async () => null;
    (Contact as any).find = async () => memoryContacts;
    (FavouriteItem as any).find = async () => memoryFavourites;
  });

  after(() => {
    PendingAction.create = originals.PendingActionCreate;
    PendingAction.findById = originals.PendingActionFindById;
    PendingAction.findOne = originals.PendingActionFindOne;
    PendingAction.findOneAndUpdate = originals.PendingActionFindOneAndUpdate;
    PendingAction.findByIdAndUpdate = originals.PendingActionFindByIdAndUpdate;
    ActionLog.create = originals.ActionLogCreate;
    ActionLog.deleteMany = originals.ActionLogDeleteMany;
    User.findById = originals.UserFindById;
    User.findOneAndUpdate = originals.UserFindOneAndUpdate;
    Contact.find = originals.ContactFind;
    Contact.findOne = originals.ContactFindOne;
    Contact.findOneAndDelete = originals.ContactFindOneAndDelete;
    Reminder.findOneAndDelete = originals.ReminderFindOneAndDelete;
    FavouriteItem.find = originals.FavouriteFind;
    FavouriteItem.findOneAndDelete = originals.FavouriteFindOneAndDelete;
  });

  beforeEach(() => {
    memoryPendingActions.clear();
    memoryActionLogs.length = 0;
    memoryContacts = [];
    memoryFavourites = [];
  });

  it('POST /api/understand returns details: null and pendingActionId: null for unknown intent', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'Tell me a bedtime story about tigers.',
      language: 'en',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'unknown');
    assert.equal(res.body.details, null);
    assert.equal(res.body.pendingActionId, null);
    assert.equal(res.body.needsConfirmation, false);
    assert.equal(res.body.source, 'fallback');
  });

  it('POST /api/understand prompts for which service when user says "Yes." on home screen without pending task', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'Yes.',
      language: 'en',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'unknown');
    assert.equal(res.body.details, null);
    assert.equal(res.body.pendingActionId, null);
    assert.equal(res.body.needsConfirmation, false);
    assert.match(res.body.replyText, /Which service would you like/i);
  });

  it('POST /api/understand supports multi-turn clarification (pickup -> drop -> ac -> provider -> confirm) via pendingActionId', async () => {
    // Turn 1: missing pickup
    const turn1 = await api('POST', '/api/understand', {
      transcript: 'Ek cab book kar do.',
      language: 'hi',
    });
    assert.equal(turn1.status, 200);
    assert.equal(turn1.body.task, 'book_cab');
    assert.equal(turn1.body.missingField, 'pickup');
    assert.equal(turn1.body.needsConfirmation, false);
    assert.ok(turn1.body.pendingActionId);

    // Turn 2: answer pickup -> asks destination (drop)
    const turn2 = await api('POST', '/api/understand', {
      transcript: 'Connaught Place',
      language: 'hi',
      pendingActionId: turn1.body.pendingActionId,
    });
    assert.equal(turn2.status, 200);
    assert.equal(turn2.body.pendingActionId, turn1.body.pendingActionId);
    assert.equal(turn2.body.task, 'book_cab');
    assert.equal(turn2.body.details.data.pickup, 'Connaught Place');
    assert.equal(turn2.body.missingField, 'drop');
    assert.equal(turn2.body.needsConfirmation, false);

    // Turn 3: answer drop -> asks AC preference instead of guessing false
    const turn3 = await api('POST', '/api/understand', {
      transcript: 'Railway Station',
      language: 'hi',
      pendingActionId: turn1.body.pendingActionId,
    });
    assert.equal(turn3.status, 200);
    assert.equal(turn3.body.pendingActionId, turn1.body.pendingActionId);
    assert.equal(turn3.body.task, 'book_cab');
    assert.equal(turn3.body.details.data.pickup, 'Connaught Place');
    assert.equal(turn3.body.details.data.drop, 'Railway Station');
    assert.equal(turn3.body.missingField, 'ac');
    assert.equal(turn3.body.needsConfirmation, false);

    // Turn 4: answer AC -> asks cab provider options (Ola, Uber, Rapido, BluSmart, inDrive) with trip prices
    const turn4 = await api('POST', '/api/understand', {
      transcript: 'AC cab',
      language: 'hi',
      pendingActionId: turn1.body.pendingActionId,
    });
    assert.equal(turn4.status, 200);
    assert.equal(turn4.body.pendingActionId, turn1.body.pendingActionId);
    assert.equal(turn4.body.task, 'book_cab');
    assert.equal(turn4.body.missingField, 'provider');
    assert.equal(turn4.body.needsConfirmation, false);
    assert.match(turn4.body.replyText, /Ola ₹220/);
    assert.match(turn4.body.replyText, /Uber ₹240/);
    assert.match(turn4.body.replyText, /Rapido ₹190/);
    assert.equal(turn4.body.details.data.providerOptions.length, 5);

    // Turn 5: choose Uber -> reads back trip price and asks final confirmation
    const turn5 = await api('POST', '/api/understand', {
      transcript: 'Uber',
      language: 'hi',
      pendingActionId: turn1.body.pendingActionId,
    });
    assert.equal(turn5.status, 200);
    assert.equal(turn5.body.pendingActionId, turn1.body.pendingActionId);
    assert.equal(turn5.body.task, 'book_cab');
    assert.equal(turn5.body.missingField, null);
    assert.equal(turn5.body.needsConfirmation, true);
    assert.equal(turn5.body.details.data.pickup, 'Connaught Place');
    assert.equal(turn5.body.details.data.drop, 'Railway Station');
    assert.equal(turn5.body.details.data.ac, true);
    assert.equal(turn5.body.details.data.provider, 'Uber');
    assert.equal(turn5.body.details.data.fareEstimate, 240);
  });

  it('POST /api/understand extracts pickup and drop directly from "from X to Y" and presents cab options with prices', async () => {
    const res = await api('POST', '/api/understand', {
      transcript: 'Book an AC cab from Indiranagar to Airport',
      language: 'en',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.task, 'book_cab');
    assert.equal(res.body.missingField, 'provider');
    assert.equal(res.body.needsConfirmation, false);
    assert.equal(res.body.details.data.pickup, 'Indiranagar');
    assert.equal(res.body.details.data.drop, 'Airport');
    assert.equal(res.body.details.data.ac, true);
    assert.match(res.body.replyText, /Ola ₹460/);
    assert.match(res.body.replyText, /Uber ₹480/);
    assert.match(res.body.replyText, /BluSmart ₹500/);
  });

  it('POST /api/understand inConfirmationPhase: preserves confirmation on unclear speech, edits slots, and cancels cleanly', async () => {
    const turn1 = await api('POST', '/api/understand', {
      transcript: 'Book an AC Ola cab from Home to Railway Station',
      language: 'en',
    });
    assert.equal(turn1.body.needsConfirmation, true);
    assert.equal(turn1.body.details.data.ac, true);
    const actionId = turn1.body.pendingActionId;

    // Unclear speech during confirmation MUST NOT auto-confirm (needsConfirmation stays true)
    const unclear = await api('POST', '/api/understand', {
      transcript: 'blah blah weather today',
      language: 'en',
      pendingActionId: actionId,
      inConfirmationPhase: true,
    });
    assert.equal(unclear.status, 200);
    assert.equal(unclear.body.task, 'book_cab');
    assert.equal(unclear.body.needsConfirmation, true);
    assert.equal(unclear.body.pendingActionId, actionId);

    // Mid-confirmation edit updates PendingAction slots
    const edit = await api('POST', '/api/understand', {
      transcript: 'Non-AC cab',
      language: 'en',
      pendingActionId: actionId,
      inConfirmationPhase: true,
    });
    assert.equal(edit.status, 200);
    assert.equal(edit.body.task, 'book_cab');
    assert.equal(edit.body.needsConfirmation, true);
    assert.equal(edit.body.details.data.ac, false);
    assert.equal(memoryPendingActions.get(actionId).slots.ac, false);

    // Explicit yes preserves pendingActionId with needsConfirmation: false
    const yesRes = await api('POST', '/api/understand', {
      transcript: 'Yes',
      language: 'en',
      pendingActionId: actionId,
      inConfirmationPhase: true,
    });
    assert.equal(yesRes.status, 200);
    assert.equal(yesRes.body.task, 'book_cab');
    assert.equal(yesRes.body.needsConfirmation, false);
    assert.equal(yesRes.body.pendingActionId, actionId);

    // Explicit no cancels PendingAction and returns details: null
    const noRes = await api('POST', '/api/understand', {
      transcript: 'Cancel',
      language: 'en',
      pendingActionId: actionId,
      inConfirmationPhase: true,
    });
    assert.equal(noRes.status, 200);
    assert.equal(noRes.body.task, 'unknown');
    assert.equal(noRes.body.details, null);
    assert.equal(noRes.body.pendingActionId, null);
    assert.equal(memoryPendingActions.get(actionId).status, 'cancelled');
  });

  it('call_contact, set_reminder, order_items clarify missing slots, align masks, and use DB contacts/favourites', async () => {
    // Missing slots ask clarifying questions
    const callMissing = await api('POST', '/api/understand', {
      transcript: 'Please call someone',
      language: 'en',
    });
    assert.equal(callMissing.body.task, 'call_contact');
    assert.equal(callMissing.body.missingField, 'contactName');
    assert.equal(callMissing.body.needsConfirmation, false);

    const remMissing = await api('POST', '/api/understand', {
      transcript: 'Set a medicine reminder',
      language: 'en',
    });
    assert.equal(remMissing.body.task, 'set_reminder');
    assert.equal(remMissing.body.missingField, 'medicine');
    assert.equal(remMissing.body.needsConfirmation, false);

    const orderMissing = await api('POST', '/api/understand', {
      transcript: 'Please order something',
      language: 'en',
    });
    assert.equal(orderMissing.body.task, 'order_items');
    assert.equal(orderMissing.body.missingField, 'items');
    assert.equal(orderMissing.body.needsConfirmation, false);

    // Aligned phone masks for Riya (+91 98100 •••21) and Dr. Sharma (+91 98101 •••65)
    const callRiya = await api('POST', '/api/understand', {
      transcript: 'Call Riya',
      language: 'en',
    });
    assert.equal(callRiya.body.details.data.phoneMask, '+91 98100 •••21');

    const callSharma = await api('POST', '/api/understand', {
      transcript: 'Call Dr. Sharma',
      language: 'en',
    });
    assert.equal(callSharma.body.details.data.phoneMask, '+91 98101 •••65');

    // DB contacts & favourites take precedence when populated
    memoryContacts = [
      {
        name: 'Kaka',
        relation: 'Uncle',
        phone: '+91 98305 11189',
        aliases: ['kaka', 'uncle'],
        isEmergency: false,
      },
    ];
    memoryFavourites = [
      {
        label: 'Darjeeling First Flush Tea',
        price: 350,
        aliases: ['darjeeling', 'tea'],
      },
    ];

    const dbCall = await api('POST', '/api/understand', {
      transcript: 'Call Kaka',
      language: 'en',
    });
    assert.equal(dbCall.body.task, 'call_contact');
    assert.equal(dbCall.body.details.data.contactName, 'Kaka');
    assert.equal(dbCall.body.details.data.phoneMask, '+91 98305 •••89');

    const dbOrder = await api('POST', '/api/understand', {
      transcript: 'Order darjeeling tea',
      language: 'en',
    });
    assert.equal(dbOrder.body.task, 'order_items');
    assert.deepEqual(dbOrder.body.details.data.items, ['Darjeeling First Flush Tea']);
    assert.equal(dbOrder.body.details.data.totalEstimate, 350);
  });

  it('returns HTTP 400 for invalid ObjectIds on /api/actions/:id/* and DELETE /api/{contacts,reminders,favourites}/:id, and 404 for valid missing ObjectId', async () => {
    (Contact as any).findOneAndDelete = async () => null;
    (Reminder as any).findOneAndDelete = async () => null;
    (FavouriteItem as any).findOneAndDelete = async () => null;

    const r1 = await api('POST', '/api/actions/action-123/confirm');
    const r2 = await api('POST', '/api/actions/non_existent_id_999/cancel');
    const r3 = await api('DELETE', '/api/contacts/not-an-objectid');
    const r4 = await api('DELETE', '/api/reminders/not-an-objectid');
    const r5 = await api('DELETE', '/api/favourites/not-an-objectid');
    const r6 = await api('DELETE', '/api/contacts/65f300000000000000000099');

    assert.equal(r1.status, 400);
    assert.equal(r2.status, 400);
    assert.equal(r3.status, 400);
    assert.equal(r4.status, 400);
    assert.equal(r5.status, 400);
    assert.equal(r6.status, 404);
  });

  it('enforces PendingAction userId ownership isolation and incomplete action guard, plus POST /api/actions', async () => {
    const createRes = await api('POST', '/api/actions', {
      task: 'pay_bill',
      slots: { provider: 'CESC', consumerId: 'CESC-700019', amount: 1420 },
      readbackText: 'Pay CESC bill?',
      language: 'en',
    });
    assert.equal(createRes.status, 201);
    assert.ok(mongoose.isValidObjectId(createRes.body.pendingActionId));

    const foreignId = '65f400000000000000000001';
    memoryPendingActions.set(foreignId, {
      _id: foreignId,
      userId: 'other_user',
      task: 'pay_bill',
      slots: { amount: 1420 },
      readbackText: 'Pay?',
      language: 'en',
      status: 'pending',
      expiresAt: new Date(Date.now() + 300000),
    });

    await assert.rejects(
      () => confirmPendingAction(foreignId, 'demo_user_india'),
      (err: any) => err instanceof ApiError && err.statusCode === 404
    );
    await assert.rejects(
      () => cancelPendingAction(foreignId, 'demo_user_india'),
      (err: any) => err instanceof ApiError && err.statusCode === 404
    );
    assert.equal(memoryPendingActions.get(foreignId).status, 'pending');

    // Incomplete action (missingField set) cannot be confirmed
    const incompleteId = '65f400000000000000000002';
    memoryPendingActions.set(incompleteId, {
      _id: incompleteId,
      userId: 'demo_user_india',
      task: 'book_cab',
      slots: { pickup: 'Home' },
      missingField: 'drop',
      readbackText: 'Where?',
      language: 'en',
      status: 'pending',
      expiresAt: new Date(Date.now() + 300000),
    });

    const incRes = await api('POST', `/api/actions/${incompleteId}/confirm`);
    assert.equal(incRes.status, 400);
    assert.equal(memoryPendingActions.get(incompleteId).status, 'pending');
  });

  it('PATCH /api/users/me upserts unseeded demo user cleanly without $set / $setOnInsert conflict', async () => {
    let capturedUpdate: any = null;
    let capturedOptions: any = null;

    (User as any).findOneAndUpdate = async (filter: any, update: any, options: any) => {
      capturedUpdate = update;
      capturedOptions = options;
      return {
        _id: filter._id,
        ...update.$setOnInsert,
        ...update.$set,
      };
    };

    const res = await api('PATCH', '/api/users/me', {
      homeAddress: 'Indiranagar, Bengaluru',
      voiceRate: 0.75,
    });

    assert.equal(res.status, 200);
    assert.equal(capturedOptions.upsert, true);
    assert.equal(capturedOptions.new, true);
    const setKeys = Object.keys(capturedUpdate.$set || {});
    const setOnInsertKeys = Object.keys(capturedUpdate.$setOnInsert || {});
    const overlap = setKeys.filter((k) => setOnInsertKeys.includes(k));
    assert.deepEqual(overlap, []);
    assert.equal(res.body.data.name, 'Demo User (India)');
    assert.equal(res.body.data.homeAddress, 'Indiranagar, Bengaluru');
    assert.equal(res.body.data.voiceRate, 0.75);
  });

  it('DELETE /api/history returns { success: true, count, message }', async () => {
    memoryActionLogs.push(
      { _id: '1', userId: 'demo_user_india', task: 'pay_bill' },
      { _id: '2', userId: 'demo_user_india', task: 'book_cab' }
    );

    const res = await api('DELETE', '/api/history');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.count, 2);
    assert.equal(res.body.message, 'History cleared successfully');
  });

  it('handleCallContact escapes RegExp metacharacters safely', async () => {
    let capturedQuery: any = null;
    (Contact as any).findOne = async (query: any) => {
      capturedQuery = query;
      return {
        name: 'Dr. Sharma',
        relation: 'Neighbour & Family Doctor',
        phone: '+91 98101 98765',
      };
    };

    const res1 = await handleCallContact('demo_user_india', { contactName: 'Dr. Sharma' });
    assert.equal(res1.call.phone, '+91 98101 98765');
    assert.equal(res1.call.relation, 'Neighbour & Family Doctor');
    assert.equal(capturedQuery.$or[0].name.source, 'Dr\\. Sharma');

    const res2 = await handleCallContact('demo_user_india', { contactName: 'bad([regex*' });
    assert.equal(res2.call.contactName, 'bad([regex*');
    assert.equal(capturedQuery.$or[0].name.source, 'bad\\(\\[regex\\*');
  });

  it('llm.service.ts Gemini branch trims LLM_API_KEY and sends x-goog-api-key header without query param', async () => {
    const origFetch = globalThis.fetch;
    const origProvider = env.LLM_PROVIDER;
    const origKey = env.LLM_API_KEY;
    const origModel = env.LLM_MODEL;

    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};

    (env as any).LLM_PROVIDER = 'gemini';
    (env as any).LLM_API_KEY = '  secret-gemini-key-123  ';
    (env as any).LLM_MODEL = 'gemini-2.0-flash ';

    globalThis.fetch = (async (url: any, init?: any) => {
      capturedUrl = String(url);
      capturedHeaders = init?.headers || {};
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      language: 'en',
                      task: 'pay_bill',
                      slots: { amount: 1420, consumerId: 'CESC-700019' },
                      missingField: null,
                      replyText: 'Pay CESC bill?',
                      needsConfirmation: true,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      const out = await understandUtterance({
        transcript: 'Pay my electricity bill',
        language: 'en',
      });

      assert.equal(out.decisionSource, 'llm');
      assert.equal(out.task, 'pay_bill');
      assert.ok(!capturedUrl.includes('?key='), 'API key must not be in query string');
      assert.ok(capturedUrl.includes('/models/gemini-2.0-flash:generateContent'));
      assert.equal(capturedHeaders['x-goog-api-key'], 'secret-gemini-key-123');
    } finally {
      globalThis.fetch = origFetch;
      (env as any).LLM_PROVIDER = origProvider;
      (env as any).LLM_API_KEY = origKey;
      (env as any).LLM_MODEL = origModel;
    }
  });

  it('rateLimiter sets ratelimit-limit header to 100', async () => {
    const res = await api('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(String(res.headers['ratelimit-limit']), '100');
  });

  it('connectDB propagates connection errors fail-fast', async () => {
    const origConnect = mongoose.connect;
    (mongoose as any).connect = async () => {
      throw new Error('ECONNREFUSED');
    };

    try {
      await assert.rejects(() => connectDB(), /ECONNREFUSED/);
    } finally {
      (mongoose as any).connect = origConnect;
    }
  });

  it('errorHandler returns HTTP 400 for Mongoose CastError', () => {
    const castErr = new mongoose.Error.CastError('ObjectId', 'bad-id', '_id');
    let statusCode = 0;
    let payload: any = null;
    const mockRes = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(body: any) {
        payload = body;
      },
    } as any;

    errorHandler(castErr, {} as any, mockRes, (() => {}) as any);
    assert.equal(statusCode, 400);
    assert.deepEqual(payload, { success: false, error: 'Invalid ID format' });
  });

  it('llm.service.ts post-LLM guard blocks auto-confirm on unclear speech during inConfirmationPhase', async () => {
    const origFetch = globalThis.fetch;
    const origProvider = env.LLM_PROVIDER;
    const origKey = env.LLM_API_KEY;
    const origModel = env.LLM_MODEL;

    let mockPayload: Record<string, unknown> = {
      language: 'en',
      task: 'pay_bill',
      slots: { amount: 1420, consumerId: 'CESC-700019' },
      missingField: null,
      replyText: 'Bill paid!',
      needsConfirmation: false,
    };

    (env as any).LLM_PROVIDER = 'gemini';
    (env as any).LLM_API_KEY = 'test-gemini-key';
    (env as any).LLM_MODEL = 'gemini-2.0-flash';

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(mockPayload) }],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    try {
      const unclearRes = await understandUtterance({
        transcript: 'hmm maybe',
        language: 'en',
        multiTurn: {
          existingTask: 'pay_bill',
          existingSlots: { amount: 1420, consumerId: 'CESC-700019' },
          missingField: null,
          inConfirmationPhase: true,
        },
      });
      assert.equal(unclearRes.decisionSource, 'llm');
      assert.equal(unclearRes.task, 'pay_bill');
      assert.equal(unclearRes.needsConfirmation, true);
      assert.equal(unclearRes.missingField, null);

      mockPayload = {
        language: 'en',
        task: 'unknown',
        slots: {},
        missingField: 'amount',
        replyText: '',
        needsConfirmation: false,
      };
      const unknownRes = await understandUtterance({
        transcript: 'hmm maybe',
        language: 'en',
        multiTurn: {
          existingTask: 'pay_bill',
          existingSlots: { amount: 1420, consumerId: 'CESC-700019' },
          missingField: null,
          inConfirmationPhase: true,
        },
      });
      assert.equal(unknownRes.decisionSource, 'llm');
      assert.equal(unknownRes.task, 'pay_bill');
      assert.deepEqual(unknownRes.slots, { amount: 1420, consumerId: 'CESC-700019' });
      assert.equal(unknownRes.needsConfirmation, true);
      assert.equal(unknownRes.missingField, null);

      mockPayload = {
        language: 'en',
        task: 'pay_bill',
        slots: { amount: 1420, consumerId: 'CESC-700019' },
        missingField: null,
        replyText: 'Confirmed.',
        needsConfirmation: false,
      };
      const yesRes = await understandUtterance({
        transcript: 'yes',
        language: 'en',
        multiTurn: {
          existingTask: 'pay_bill',
          existingSlots: { amount: 1420, consumerId: 'CESC-700019' },
          missingField: null,
          inConfirmationPhase: true,
        },
      });
      assert.equal(yesRes.decisionSource, 'llm');
      assert.equal(yesRes.task, 'pay_bill');
      assert.equal(yesRes.needsConfirmation, false);
    } finally {
      globalThis.fetch = origFetch;
      (env as any).LLM_PROVIDER = origProvider;
      (env as any).LLM_API_KEY = origKey;
      (env as any).LLM_MODEL = origModel;
    }
  });

  it('POST /api/understand does not echo expired or foreign pendingActionId during confirmation', async () => {
    const expiredId = '65f500000000000000000001';
    memoryPendingActions.set(expiredId, {
      _id: expiredId,
      userId: 'demo_user_india',
      task: 'pay_bill',
      slots: { amount: 1420, consumerId: 'CESC-700019' },
      readbackText: 'Pay CESC bill?',
      language: 'en',
      status: 'pending',
      expiresAt: new Date(Date.now() - 60000),
    });

    const expiredRes = await api('POST', '/api/understand', {
      transcript: 'Yes',
      language: 'en',
      pendingActionId: expiredId,
      existingTask: 'pay_bill',
      existingSlots: { amount: 1420, consumerId: 'CESC-700019' },
      inConfirmationPhase: true,
    });
    assert.equal(expiredRes.status, 200);
    assert.equal(expiredRes.body.task, 'pay_bill');
    assert.equal(expiredRes.body.needsConfirmation, false);
    assert.equal(expiredRes.body.pendingActionId, null);

    const foreignId = '65f500000000000000000002';
    memoryPendingActions.set(foreignId, {
      _id: foreignId,
      userId: 'other_user',
      task: 'pay_bill',
      slots: { amount: 1420, consumerId: 'CESC-700019' },
      readbackText: 'Pay CESC bill?',
      language: 'en',
      status: 'pending',
      expiresAt: new Date(Date.now() + 300000),
    });

    const foreignRes = await api('POST', '/api/understand', {
      transcript: 'Yes',
      language: 'en',
      pendingActionId: foreignId,
      existingTask: 'pay_bill',
      existingSlots: { amount: 1420, consumerId: 'CESC-700019' },
      inConfirmationPhase: true,
    });
    assert.equal(foreignRes.status, 200);
    assert.equal(foreignRes.body.task, 'pay_bill');
    assert.equal(foreignRes.body.needsConfirmation, false);
    assert.equal(foreignRes.body.pendingActionId, null);
  });

  it('keywordFallback uses whole-word/token-boundary contact matching without substring false positives', () => {
    const personRes = keywordFallback('call a person', 'en');
    assert.equal(personRes.task, 'call_contact');
    assert.equal(personRes.missingField, 'contactName');
    assert.equal(personRes.needsConfirmation, false);
    assert.equal(personRes.slots.contactName, undefined);

    const chosenRes = keywordFallback('call the chosen one', 'en');
    assert.equal(chosenRes.task, 'call_contact');
    assert.equal(chosenRes.missingField, 'contactName');
    assert.equal(chosenRes.needsConfirmation, false);
    assert.equal(chosenRes.slots.contactName, undefined);

    const sonRes = keywordFallback('call my son', 'en');
    assert.equal(sonRes.task, 'call_contact');
    assert.equal(sonRes.missingField, null);
    assert.equal(sonRes.needsConfirmation, true);
    assert.equal(sonRes.slots.contactName, 'Rahul');

    const drSharmaRes = keywordFallback('call dr sharma', 'en');
    assert.equal(drSharmaRes.task, 'call_contact');
    assert.equal(drSharmaRes.missingField, null);
    assert.equal(drSharmaRes.needsConfirmation, true);
    assert.equal(drSharmaRes.slots.contactName, 'Dr. Sharma');
  });

  it('keywordFallback never confirms mixed yes+no or "not now" cancellations during confirmation phase, while "no, make it AC" edits slots', () => {
    const multiTurn = {
      existingTask: 'book_cab' as const,
      existingSlots: {
        pickup: 'Home',
        drop: 'Railway Station',
        ac: false,
        fareEstimate: 180,
      },
      missingField: null,
      inConfirmationPhase: true,
    };

    const cancellationPhrases = [
      'okay, cancel',
      'yes, cancel it',
      'theek hai, nahi chahiye',
      'not now',
      'no, not now',
    ];

    for (const phrase of cancellationPhrases) {
      const res = keywordFallback(phrase, 'en', { multiTurn });
      assert.equal(res.task, 'unknown', `Expected "${phrase}" to cancel instead of confirming`);
      assert.equal(res.needsConfirmation, false, `Expected "${phrase}" not to leave confirmation pending`);
    }

    const editRes = keywordFallback('no, make it AC', 'en', { multiTurn });
    assert.equal(editRes.task, 'book_cab');
    assert.equal(editRes.needsConfirmation, true);
    assert.equal(editRes.slots.ac, true);
    assert.equal(editRes.slots.fareEstimate, 220);
  });

  it('llm.service.ts post-LLM guard blocks mixed yes+no and "not now" cancellations from confirming while allowing unknown cancel and slot edits', async () => {
    const origFetch = globalThis.fetch;
    const origProvider = env.LLM_PROVIDER;
    const origKey = env.LLM_API_KEY;
    const origModel = env.LLM_MODEL;

    const multiTurn = {
      existingTask: 'book_cab' as const,
      existingSlots: {
        pickup: 'Home',
        drop: 'Howrah Station',
        ac: false,
        fareEstimate: 180,
      },
      missingField: null,
      inConfirmationPhase: true,
    };

    let mockPayload: Record<string, unknown> = {
      language: 'en',
      task: 'book_cab',
      slots: multiTurn.existingSlots,
      missingField: null,
      replyText: 'Cab booked!',
      needsConfirmation: false,
    };

    (env as any).LLM_PROVIDER = 'gemini';
    (env as any).LLM_API_KEY = 'test-gemini-key';
    (env as any).LLM_MODEL = 'gemini-2.0-flash';

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(mockPayload) }],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    try {
      const mixedAndNoPhrases = [
        'okay, cancel',
        'yes, cancel it',
        'theek hai, nahi chahiye',
        'not now',
        'no, not now',
      ];

      for (const phrase of mixedAndNoPhrases) {
        const guarded = await understandUtterance({
          transcript: phrase,
          language: 'en',
          multiTurn,
        });
        assert.equal(guarded.decisionSource, 'llm');
        assert.equal(guarded.needsConfirmation, true, `Expected post-LLM guard to block auto-confirm for "${phrase}"`);
      }

      mockPayload = {
        language: 'en',
        task: 'unknown',
        slots: {},
        missingField: null,
        replyText: 'Okay, cancelled.',
        needsConfirmation: false,
      };
      for (const phrase of ['okay, cancel', 'not now']) {
        const cancelled = await understandUtterance({
          transcript: phrase,
          language: 'en',
          multiTurn,
        });
        assert.equal(cancelled.decisionSource, 'llm');
        assert.equal(cancelled.task, 'unknown');
        assert.equal(cancelled.needsConfirmation, false);
      }

      mockPayload = {
        language: 'en',
        task: 'book_cab',
        slots: {
          pickup: 'Home',
          drop: 'Howrah Station',
          ac: true,
          fareEstimate: 220,
        },
        missingField: null,
        replyText: 'Cab from Home to Howrah Station (AC), estimated fare ₹220. Should I book it?',
        needsConfirmation: true,
      };
      const edited = await understandUtterance({
        transcript: 'no, make it AC',
        language: 'en',
        multiTurn,
      });
      assert.equal(edited.decisionSource, 'llm');
      assert.equal(edited.task, 'book_cab');
      assert.equal(edited.needsConfirmation, true);
      assert.equal(edited.slots.ac, true);

      // Post-LLM guard: if user only said "Book a cab" and LLM assumed pickup, force asking pickup first
      mockPayload = {
        language: 'en',
        task: 'book_cab',
        slots: { pickup: 'Green Park, New Delhi' },
        missingField: 'drop',
        replyText: 'Where would you like to go?',
        needsConfirmation: false,
      };
      const forcedPickup = await understandUtterance({
        transcript: 'Book a cab',
        language: 'en',
        userHome: 'Green Park, New Delhi',
      });
      assert.equal(forcedPickup.decisionSource, 'llm');
      assert.equal(forcedPickup.task, 'book_cab');
      assert.equal(forcedPickup.missingField, 'pickup');
      assert.equal(forcedPickup.needsConfirmation, false);
    } finally {
      globalThis.fetch = origFetch;
      (env as any).LLM_PROVIDER = origProvider;
      (env as any).LLM_API_KEY = origKey;
      (env as any).LLM_MODEL = origModel;
    }
  });
});
