import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, default: null },
    cognitoSub: { type: String, default: null, index: true },
    avatarColor: { type: String, default: '#1f4d3a' },
  },
  { timestamps: true, versionKey: false }
);

const participantSchema = new mongoose.Schema(
  {
    participantId: { type: String, required: true },
    userId: { type: String, default: null },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    role: { type: String, enum: ['host', 'member'], default: 'member' },
    status: { type: String, enum: ['active', 'dropped'], default: 'active' },
    joinedAt: { type: Date, default: Date.now },
    droppedAt: { type: Date, default: null },
  },
  { _id: false }
);

const exclusionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    giverId: { type: String, required: true },
    receiverId: { type: String, required: true },
    mutual: { type: Boolean, default: true },
    reason: { type: String, default: '' },
  },
  { _id: false }
);

const recoveryLogSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    droppedParticipantId: { type: String, required: true },
    droppedName: { type: String, required: true },
    strategy: { type: String, required: true },
    summary: { type: String, required: true },
    affectedCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    budget: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'USD' },
    exchangeDate: { type: String, required: true },
    location: { type: String, default: '', trim: true },
    inviteCode: { type: String, required: true, unique: true, uppercase: true, index: true },
    hostId: { type: String, required: true, index: true },
    status: { type: String, enum: ['draft', 'drawn', 'completed'], default: 'draft' },
    participants: { type: [participantSchema], default: [] },
    exclusions: { type: [exclusionSchema], default: [] },
    drawMetadata: {
      drawnAt: { type: Date, default: null },
      singleCycle: { type: Boolean, default: false },
      recoveryLog: { type: [recoveryLogSchema], default: [] },
    },
  },
  { timestamps: true, versionKey: false }
);

eventSchema.index({ 'participants.userId': 1 });

const assignmentSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    eventId: { type: String, required: true, index: true },
    giverId: { type: String, required: true },
    giverUserId: { type: String, default: null, index: true },
    receiverId: { type: String, required: true },
    wasReassigned: { type: Boolean, default: false },
    reassignedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

assignmentSchema.index({ eventId: 1, giverId: 1 }, { unique: true });

const wishlistItemSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    eventId: { type: String, required: true, index: true },
    participantId: { type: String, required: true, index: true },
    userId: { type: String, default: null },
    title: { type: String, required: true, trim: true },
    notes: { type: String, default: '', trim: true },
    url: { type: String, default: '', trim: true },
    estimatedPrice: { type: Number, default: null },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    category: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const EventModel = mongoose.models.Event || mongoose.model('Event', eventSchema);
export const AssignmentModel = mongoose.models.Assignment || mongoose.model('Assignment', assignmentSchema);
export const WishlistItemModel = mongoose.models.WishlistItem || mongoose.model('WishlistItem', wishlistItemSchema);
