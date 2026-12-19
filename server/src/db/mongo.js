import mongoose from 'mongoose';
import { UserModel, EventModel, AssignmentModel, WishlistItemModel } from '../models/index.js';
import { env } from '../config/env.js';

function normalizeDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (obj._id !== undefined) {
    obj.id = obj._id;
    delete obj._id;
  }
  return obj;
}

export async function connectMongo() {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 5000,
  });
}

export async function disconnectMongo() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export const mongoRepo = {
  provider: 'mongodb',

  async health() {
    return { ok: mongoose.connection.readyState === 1, provider: 'mongodb' };
  },

  // Users
  async createUser(user) {
    const doc = await UserModel.create({ _id: user.id, ...omitId(user) });
    return normalizeDoc(doc);
  },
  async findUserById(id) {
    const doc = await UserModel.findById(id).lean();
    return normalizeDoc(doc);
  },
  async findUserByEmail(email) {
    const doc = await UserModel.findOne({ email: email.toLowerCase() }).lean();
    return normalizeDoc(doc);
  },
  async findUserByCognitoSub(sub) {
    const doc = await UserModel.findOne({ cognitoSub: sub }).lean();
    return normalizeDoc(doc);
  },

  // Events
  async createEvent(event) {
    const doc = await EventModel.create({ _id: event.id, ...omitId(event) });
    return normalizeDoc(doc);
  },
  async findEventById(id) {
    const doc = await EventModel.findById(id).lean();
    return normalizeDoc(doc);
  },
  async findEventByInviteCode(code) {
    const doc = await EventModel.findOne({ inviteCode: code.toUpperCase() }).lean();
    return normalizeDoc(doc);
  },
  async listEventsForUser(userId) {
    const docs = await EventModel.find({
      $or: [{ hostId: userId }, { 'participants.userId': userId }],
    })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(normalizeDoc);
  },
  async updateEvent(id, eventData) {
    const doc = await EventModel.findByIdAndUpdate(
      id,
      { $set: omitId(eventData) },
      { new: true, runValidators: true }
    ).lean();
    return normalizeDoc(doc);
  },
  async deleteEvent(id) {
    await Promise.all([
      EventModel.findByIdAndDelete(id),
      AssignmentModel.deleteMany({ eventId: id }),
      WishlistItemModel.deleteMany({ eventId: id }),
    ]);
  },

  // Assignments
  async replaceAssignmentsForEvent(eventId, assignments) {
    await AssignmentModel.deleteMany({ eventId });
    if (!assignments.length) return [];
    const docs = await AssignmentModel.insertMany(
      assignments.map((a) => ({ _id: a.id, ...omitId(a) }))
    );
    return docs.map(normalizeDoc);
  },
  async listAssignmentsForEvent(eventId) {
    const docs = await AssignmentModel.find({ eventId }).lean();
    return docs.map(normalizeDoc);
  },
  async findAssignmentForUser(eventId, userId) {
    const doc = await AssignmentModel.findOne({ eventId, giverUserId: userId }).lean();
    return normalizeDoc(doc);
  },
  async findAssignmentByGiver(eventId, giverId) {
    const doc = await AssignmentModel.findOne({ eventId, giverId }).lean();
    return normalizeDoc(doc);
  },

  // Wishlists
  async listWishlistItems(eventId, participantId) {
    const filter = participantId ? { eventId, participantId } : { eventId };
    const docs = await WishlistItemModel.find(filter).sort({ createdAt: -1 }).lean();
    return docs.map(normalizeDoc);
  },
  async findWishlistItemById(id) {
    const doc = await WishlistItemModel.findById(id).lean();
    return normalizeDoc(doc);
  },
  async createWishlistItem(item) {
    const doc = await WishlistItemModel.create({ _id: item.id, ...omitId(item) });
    return normalizeDoc(doc);
  },
  async updateWishlistItem(id, updates) {
    const doc = await WishlistItemModel.findByIdAndUpdate(
      id,
      { $set: omitId(updates) },
      { new: true }
    ).lean();
    return normalizeDoc(doc);
  },
  async deleteWishlistItem(id) {
    await WishlistItemModel.findByIdAndDelete(id);
  },
};

function omitId(obj) {
  const copy = { ...obj };
  delete copy.id;
  delete copy._id;
  return copy;
}
