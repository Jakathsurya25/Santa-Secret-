/**
 * Development-only seed script.
 * Creates sample accounts, an active Secret Santa event, exclusions, and wishlists.
 * Usage: npm run seed
 */
import bcrypt from 'bcryptjs';
import { env, validateEnv } from './config/env.js';
import { initDatabase, getRepo } from './db/index.js';
import { disconnectMongo } from './db/mongo.js';
import { createId } from './utils/inviteCode.js';

async function seed() {
  if (env.isProduction) {
    throw new Error('Refusing to run development seed script in production.');
  }

  validateEnv();
  await initDatabase();
  const repo = getRepo();

  const passwordHash = await bcrypt.hash('Santa2026!', 12);

  const sampleUsers = [
    { name: 'Clara Sterling', email: 'clara@demo.local', avatarColor: '#1b4332' },
    { name: 'Arjun Mehta', email: 'arjun@demo.local', avatarColor: '#9b2226' },
    { name: 'Maya Lin', email: 'maya@demo.local', avatarColor: '#2d6a4f' },
    { name: 'Lucas Weber', email: 'lucas@demo.local', avatarColor: '#7f5539' },
    { name: 'Nadia Okafor', email: 'nadia@demo.local', avatarColor: '#3d5a80' },
  ];

  const users = [];
  for (const u of sampleUsers) {
    let existing = await repo.findUserByEmail(u.email);
    if (!existing) {
      existing = await repo.createUser({
        id: createId(),
        name: u.name,
        email: u.email,
        passwordHash,
        cognitoSub: null,
        avatarColor: u.avatarColor,
      });
    }
    users.push(existing);
  }

  const inviteCode = 'DEMO-2026';
  let event = await repo.findEventByInviteCode(inviteCode);
  if (!event) {
    const participants = users.map((u, idx) => ({
      participantId: createId(),
      userId: u.id,
      name: u.name,
      email: u.email,
      role: idx === 0 ? 'host' : 'member',
      status: 'active',
      joinedAt: new Date().toISOString(),
      droppedAt: null,
    }));

    event = await repo.createEvent({
      id: createId(),
      title: 'Evergreen Studio Holiday Exchange',
      description: 'Bring your wrapped gift to the loft lounge on Friday evening with hot cider and mince pies!',
      budget: 35,
      currency: 'USD',
      exchangeDate: '2026-12-23',
      location: 'Main Loft Lounge · 6:00 PM',
      inviteCode,
      hostId: users[0].id,
      status: 'draft',
      participants,
      exclusions: [
        {
          id: createId(),
          giverId: participants[0].participantId,
          receiverId: participants[1].participantId,
          mutual: true,
          reason: 'Partners in real life',
        },
      ],
      drawMetadata: { drawnAt: null, singleCycle: false, recoveryLog: [] },
    });

    const sampleWishes = [
      { idx: 0, title: 'Ceramic Pour-Over Coffee Dripper', price: 18, priority: 'high', category: 'Home & Kitchen', notes: 'Forest green or cream glaze would be lovely.' },
      { idx: 1, title: 'Spiced Cedar & Pine Soy Candle', price: 15, priority: 'medium', category: 'Cozy Living', notes: 'Love woody winter scents.' },
      { idx: 2, title: 'Hardcover Pocket Field Notebook Set', price: 14, priority: 'high', category: 'Books & Stationery', notes: 'Dotted pages preferred!' },
      { idx: 3, title: 'Compact Card Game Night Edition', price: 17, priority: 'medium', category: 'Games & Fun', notes: 'Fun quick strategy games for Friday nights.' },
      { idx: 4, title: 'Matcha Whisk & Bamboo Scoop Kit', price: 21, priority: 'high', category: 'Food & Drink', notes: 'Getting into homemade matcha lattes.' },
    ];

    for (const w of sampleWishes) {
      await repo.createWishlistItem({
        id: createId(),
        eventId: event.id,
        participantId: participants[w.idx].participantId,
        userId: users[w.idx].id,
        title: w.title,
        notes: w.notes,
        url: '',
        estimatedPrice: w.price,
        priority: w.priority,
        category: w.category,
      });
    }
  }

  console.log('✅ Development seed complete!');
  console.log('   Demo login  : clara@demo.local / Santa2026!');
  console.log('   Invite code : DEMO-2026');

  if (repo.provider === 'mongodb') {
    await disconnectMongo();
  }
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
