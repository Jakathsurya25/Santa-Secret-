/**
 * In-memory repository strictly for automated testing (DATA_PROVIDER=memory).
 */
const clone = (val) => (val === null || val === undefined ? val : structuredClone(val));

export function createMemoryRepo() {
  const users = new Map();
  const events = new Map();
  const assignments = new Map(); // key: `${eventId}:${giverId}`
  const wishlists = new Map();

  return {
    provider: 'memory',

    async health() {
      return { ok: true, provider: 'memory' };
    },

    reset() {
      users.clear();
      events.clear();
      assignments.clear();
      wishlists.clear();
    },

    async createUser(user) {
      const now = new Date().toISOString();
      const record = { ...clone(user), email: user.email.toLowerCase(), createdAt: now, updatedAt: now };
      users.set(record.id, record);
      return clone(record);
    },
    async findUserById(id) {
      return clone(users.get(id) || null);
    },
    async findUserByEmail(email) {
      const lower = email.toLowerCase();
      for (const u of users.values()) {
        if (u.email === lower) return clone(u);
      }
      return null;
    },
    async findUserByCognitoSub(sub) {
      for (const u of users.values()) {
        if (u.cognitoSub === sub) return clone(u);
      }
      return null;
    },

    async createEvent(event) {
      const now = new Date().toISOString();
      const record = {
        ...clone(event),
        inviteCode: event.inviteCode.toUpperCase(),
        createdAt: now,
        updatedAt: now,
      };
      events.set(record.id, record);
      return clone(record);
    },
    async findEventById(id) {
      return clone(events.get(id) || null);
    },
    async findEventByInviteCode(code) {
      const upper = code.toUpperCase();
      for (const ev of events.values()) {
        if (ev.inviteCode === upper) return clone(ev);
      }
      return null;
    },
    async listEventsForUser(userId) {
      return [...events.values()]
        .filter(
          (ev) =>
            ev.hostId === userId ||
            (ev.participants || []).some((p) => p.userId === userId)
        )
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map(clone);
    },
    async updateEvent(id, eventData) {
      const existing = events.get(id);
      if (!existing) return null;
      const updated = { ...clone(existing), ...clone(eventData), id, updatedAt: new Date().toISOString() };
      events.set(id, updated);
      return clone(updated);
    },
    async deleteEvent(id) {
      events.delete(id);
      for (const [key, a] of assignments.entries()) {
        if (a.eventId === id) assignments.delete(key);
      }
      for (const [key, w] of wishlists.entries()) {
        if (w.eventId === id) wishlists.delete(key);
      }
    },

    async replaceAssignmentsForEvent(eventId, list) {
      for (const [key, a] of assignments.entries()) {
        if (a.eventId === eventId) assignments.delete(key);
      }
      const now = new Date().toISOString();
      const saved = list.map((a) => {
        const record = { ...clone(a), eventId, createdAt: now, updatedAt: now };
        assignments.set(`${eventId}:${record.giverId}`, record);
        return clone(record);
      });
      return saved;
    },
    async listAssignmentsForEvent(eventId) {
      return [...assignments.values()].filter((a) => a.eventId === eventId).map(clone);
    },
    async findAssignmentForUser(eventId, userId) {
      for (const a of assignments.values()) {
        if (a.eventId === eventId && a.giverUserId === userId) return clone(a);
      }
      return null;
    },
    async findAssignmentByGiver(eventId, giverId) {
      return clone(assignments.get(`${eventId}:${giverId}`) || null);
    },

    async listWishlistItems(eventId, participantId) {
      return [...wishlists.values()]
        .filter((w) => w.eventId === eventId && (!participantId || w.participantId === participantId))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map(clone);
    },
    async findWishlistItemById(id) {
      return clone(wishlists.get(id) || null);
    },
    async createWishlistItem(item) {
      const now = new Date().toISOString();
      const record = { ...clone(item), createdAt: now, updatedAt: now };
      wishlists.set(record.id, record);
      return clone(record);
    },
    async updateWishlistItem(id, updates) {
      const existing = wishlists.get(id);
      if (!existing) return null;
      const updated = { ...clone(existing), ...clone(updates), id, updatedAt: new Date().toISOString() };
      wishlists.set(id, updated);
      return clone(updated);
    },
    async deleteWishlistItem(id) {
      wishlists.delete(id);
    },
  };
}

export const memoryRepo = createMemoryRepo();
