import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Contact } from '../models/Contact.js';
import { Reminder } from '../models/Reminder.js';
import { FavouriteItem } from '../models/FavouriteItem.js';
import { PendingAction } from '../models/PendingAction.js';
import { ActionLog } from '../models/ActionLog.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const contactsData = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'contacts.json'), 'utf-8')
);
const favouritesData = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'favourites.json'), 'utf-8')
);

const DEMO_USER_ID = 'demo_user_india';

export async function seed(): Promise<void> {
  await connectDB();
  logger.info('Starting database seed...');

  // Clear existing demo data
  await User.deleteMany({ _id: DEMO_USER_ID });
  await Contact.deleteMany({ userId: DEMO_USER_ID });
  await Reminder.deleteMany({ userId: DEMO_USER_ID });
  await FavouriteItem.deleteMany({ userId: DEMO_USER_ID });
  await PendingAction.deleteMany({ userId: DEMO_USER_ID });
  await ActionLog.deleteMany({ userId: DEMO_USER_ID });

  // 1. Create Demo User
  await User.create({
    _id: DEMO_USER_ID,
    name: 'Demo User (India)',
    preferredLanguage: 'en',
    homeAddress: 'Green Park, New Delhi',
    cescConsumerId: 'EB-700019',
    voiceRate: 0.86,
  });
  logger.info('Demo user created (Demo User (India), Green Park, New Delhi)');

  // 2. Create Contacts
  for (const c of contactsData) {
    await Contact.create({
      userId: DEMO_USER_ID,
      name: c.name,
      relation: c.relation,
      phone: c.phone,
      aliases: c.aliases,
      isEmergency: c.isEmergency,
    });
  }
  logger.info(`Inserted ${contactsData.length} contacts`);

  // 3. Create Daily Reminders
  await Reminder.create([
    {
      userId: DEMO_USER_ID,
      medicine: 'Metformin (500mg)',
      scheduleTime: '8:00 AM',
      repeat: 'daily',
      active: true,
    },
    {
      userId: DEMO_USER_ID,
      medicine: 'BP Tablet (Amlodipine)',
      scheduleTime: '8:00 PM',
      repeat: 'daily',
      active: true,
    },
  ]);
  logger.info('Inserted 2 daily medicine reminders');

  // 4. Create Favourite Items
  for (const f of favouritesData) {
    await FavouriteItem.create({
      userId: DEMO_USER_ID,
      label: f.label,
      category: f.category,
      price: f.price,
      aliases: f.aliases,
    });
  }
  logger.info(`Inserted ${favouritesData.length} favourite items`);

  // 5. Initial ActionLog history
  await ActionLog.create([
    {
      userId: DEMO_USER_ID,
      task: 'pay_bill',
      summary: 'Electricity Bill (EB-700019) — ₹1420',
      metadata: { provider: 'State Electricity Board', amount: 1420 },
      status: 'completed',
      createdAt: new Date(Date.now() - 86400000 * 2),
    },
    {
      userId: DEMO_USER_ID,
      task: 'book_cab',
      summary: 'Green Park → Railway Station (Non-AC, ~₹180)',
      metadata: { pickup: 'Green Park, New Delhi', drop: 'Railway Station', ac: false, fare: 180 },
      status: 'completed',
      createdAt: new Date(Date.now() - 86400000),
    },
  ]);
  logger.info('Inserted initial action history logs');

  logger.info('Database seeded successfully!');
}

if (process.argv[1]?.includes('seed.ts')) {
  seed()
    .then(async () => {
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error('Seed error:', err);
      await disconnectDB();
      process.exit(1);
    });
}
