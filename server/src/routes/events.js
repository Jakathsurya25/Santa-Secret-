import { Router } from 'express';
import { z } from 'zod';
import { getRepo } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, asyncHandler } from '../middleware/validate.js';
import { runFairDraw } from '../services/fairDraw.js';
import { recoverFromDropout } from '../services/dropoutRecovery.js';
import { createId, generateInviteCode, normalizeInviteCode } from '../utils/inviteCode.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';

const router = Router();

const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'];

const isValidCalendarDate = (val) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const createEventSchema = z.object({
  title: z.string().trim().min(3, 'Event title must be at least 3 characters').max(100),
  description: z.string().trim().max(500).optional().default(''),
  budget: z.coerce.number().finite().positive('Budget must be greater than 0').max(100000),
  currency: z.enum(SUPPORTED_CURRENCIES).optional().default('USD'),
  exchangeDate: z.string().refine(isValidCalendarDate, 'Exchange date must be a valid YYYY-MM-DD date'),
  location: z.string().trim().max(160).optional().default(''),
});

const updateEventSchema = createEventSchema.partial();

const joinEventSchema = z.object({
  inviteCode: z.string().trim().min(4, 'Invite code is required').max(20),
});

const addParticipantSchema = z.object({
  name: z.string().trim().min(2, 'Participant name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email').or(z.literal('')).optional().default(''),
});

const exclusionSchema = z.object({
  giverId: z.string().trim().min(1, 'Select the first participant'),
  receiverId: z.string().trim().min(1, 'Select the second participant'),
  mutual: z.boolean().optional().default(true),
  reason: z.string().trim().max(120).optional().default(''),
});

function isHost(event, userId) {
  return event.hostId === userId;
}

function getMemberParticipant(event, userId) {
  return (event.participants || []).find((p) => p.userId === userId) || null;
}

function expandExclusions(exclusions = []) {
  const expanded = [];
  for (const rule of exclusions) {
    expanded.push({ giverId: rule.giverId, receiverId: rule.receiverId });
    if (rule.mutual) {
      expanded.push({ giverId: rule.receiverId, receiverId: rule.giverId });
    }
  }
  return expanded;
}

function sanitizeEventForMember(event, userId) {
  const myParticipant = getMemberParticipant(event, userId);
  const host = isHost(event, userId);
  const activeParticipants = (event.participants || []).filter((p) => p.status === 'active');

  return {
    id: event.id,
    title: event.title,
    description: event.description,
    budget: event.budget,
    currency: event.currency,
    exchangeDate: event.exchangeDate,
    location: event.location,
    inviteCode: event.inviteCode,
    hostId: event.hostId,
    status: event.status,
    participants: (event.participants || []).map((p) => ({
      participantId: p.participantId,
      name: p.name,
      // Only expose emails to the host or the participant themselves for privacy
      email: host || p.userId === userId ? p.email : '',
      role: p.role,
      status: p.status,
      linkedAccount: Boolean(p.userId),
      isMe: p.userId === userId,
      joinedAt: p.joinedAt,
      droppedAt: p.droppedAt,
    })),
    exclusions: host ? event.exclusions || [] : [],
    exclusionCount: (event.exclusions || []).length,
    drawMetadata: {
      drawnAt: event.drawMetadata?.drawnAt || null,
      singleCycle: event.drawMetadata?.singleCycle || false,
      recoveryLog: (event.drawMetadata?.recoveryLog || []).map((entry) => ({
        at: entry.at,
        droppedName: entry.droppedName,
        strategy: entry.strategy,
        summary: entry.summary,
        affectedCount: entry.affectedCount,
      })),
    },
    counts: {
      activeParticipants: activeParticipants.length,
      droppedParticipants: (event.participants || []).filter((p) => p.status === 'dropped').length,
      totalParticipants: (event.participants || []).length,
    },
    permissions: {
      isHost: host,
      canDraw: host && event.status === 'draft' && activeParticipants.length >= 3,
      canManageParticipants: host,
      myParticipantId: myParticipant?.participantId || null,
      myStatus: myParticipant?.status || null,
    },
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

async function generateUniqueInviteCode(repo) {
  for (let i = 0; i < 8; i++) {
    const candidate = generateInviteCode();
    const existing = await repo.findEventByInviteCode(candidate);
    if (!existing) return candidate;
  }
  return `${generateInviteCode()}-${Math.floor(10 + Math.random() * 89)}`;
}

// All event routes require authentication
router.use(requireAuth);

// List events hosted by or joined by current user
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const events = await repo.listEventsForUser(req.user.id);
    const enriched = await Promise.all(
      events.map(async (ev) => {
        const base = sanitizeEventForMember(ev, req.user.id);
        let hasMyAssignment = false;
        let wasReassigned = false;
        if (ev.status === 'drawn' || ev.status === 'completed') {
          const mine = await repo.findAssignmentForUser(ev.id, req.user.id);
          hasMyAssignment = Boolean(mine);
          wasReassigned = Boolean(mine?.wasReassigned);
        }
        return { ...base, hasMyAssignment, wasReassigned };
      })
    );
    res.json({ events: enriched });
  })
);

// Preview an event by invitation code before joining
router.get(
  '/preview/:inviteCode',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const code = normalizeInviteCode(req.params.inviteCode);
    const event = await repo.findEventByInviteCode(code);
    if (!event) throw notFound('No event found with that invitation code.');

    const activeCount = (event.participants || []).filter((p) => p.status === 'active').length;
    const alreadyMember = Boolean(getMemberParticipant(event, req.user.id));

    res.json({
      preview: {
        id: event.id,
        title: event.title,
        description: event.description,
        budget: event.budget,
        currency: event.currency,
        exchangeDate: event.exchangeDate,
        location: event.location,
        status: event.status,
        activeCount,
        alreadyMember,
        inviteCode: event.inviteCode,
      },
    });
  })
);

// Create a new Secret Santa event
router.post(
  '/',
  validateBody(createEventSchema),
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const inviteCode = await generateUniqueInviteCode(repo);

    const hostParticipant = {
      participantId: createId(),
      userId: req.user.id,
      name: req.user.name,
      email: req.user.email,
      role: 'host',
      status: 'active',
      joinedAt: new Date().toISOString(),
      droppedAt: null,
    };

    const event = await repo.createEvent({
      id: createId(),
      ...req.body,
      inviteCode,
      hostId: req.user.id,
      status: 'draft',
      participants: [hostParticipant],
      exclusions: [],
      drawMetadata: { drawnAt: null, singleCycle: false, recoveryLog: [] },
    });

    res.status(201).json({ event: sanitizeEventForMember(event, req.user.id) });
  })
);

// Join an event via invitation code
router.post(
  '/join',
  validateBody(joinEventSchema),
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const code = normalizeInviteCode(req.body.inviteCode);
    const event = await repo.findEventByInviteCode(code);
    if (!event) throw notFound('Invalid invitation code. Please double-check with your host.');

    const existingMember = getMemberParticipant(event, req.user.id);
    if (existingMember) {
      return res.json({
        event: sanitizeEventForMember(event, req.user.id),
        alreadyJoined: true,
        message: 'You are already part of this exchange.',
      });
    }

    if (event.status !== 'draft') {
      throw conflict('The Secret Santa draw has already happened for this event.');
    }

    // If the host pre-added this person as a guest by email, link their account cleanly!
    const guestMatch = (event.participants || []).find(
      (p) => !p.userId && p.email && p.email.toLowerCase() === req.user.email.toLowerCase()
    );

    let participants;
    if (guestMatch) {
      participants = event.participants.map((p) =>
        p.participantId === guestMatch.participantId
          ? { ...p, userId: req.user.id, name: req.user.name, status: 'active', droppedAt: null }
          : p
      );
    } else {
      participants = [
        ...(event.participants || []),
        {
          participantId: createId(),
          userId: req.user.id,
          name: req.user.name,
          email: req.user.email,
          role: 'member',
          status: 'active',
          joinedAt: new Date().toISOString(),
          droppedAt: null,
        },
      ];
    }

    const updated = await repo.updateEvent(event.id, { ...event, participants });
    res.status(201).json({
      event: sanitizeEventForMember(updated, req.user.id),
      alreadyJoined: false,
      linkedExistingSlot: Boolean(guestMatch),
      message: guestMatch
        ? 'Welcome! Your account has been linked to your invited spot.'
        : 'You joined the Secret Santa exchange!',
    });
  })
);

// Get event detail (only host or participants)
router.get(
  '/:eventId',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');

    const member = getMemberParticipant(event, req.user.id);
    if (!isHost(event, req.user.id) && !member) {
      throw forbidden('Join this event with an invitation code to view it.');
    }

    const response = sanitizeEventForMember(event, req.user.id);
    if (event.status === 'drawn' || event.status === 'completed') {
      const myAssignment = await repo.findAssignmentForUser(event.id, req.user.id);
      response.hasMyAssignment = Boolean(myAssignment);
      response.wasReassigned = Boolean(myAssignment?.wasReassigned);
    }
    res.json({ event: response });
  })
);

// Update event settings (host only)
router.put(
  '/:eventId',
  validateBody(updateEventSchema),
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');
    if (!isHost(event, req.user.id)) throw forbidden('Only the event host can edit event settings.');

    const updated = await repo.updateEvent(event.id, { ...event, ...req.body });
    res.json({ event: sanitizeEventForMember(updated, req.user.id) });
  })
);

// Mark event completed (host only)
router.post(
  '/:eventId/complete',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');
    if (!isHost(event, req.user.id)) throw forbidden('Only the event host can mark this exchange complete.');
    if (event.status !== 'drawn') throw badRequest('Only a drawn exchange can be marked complete.');

    const updated = await repo.updateEvent(event.id, { ...event, status: 'completed' });
    res.json({ event: sanitizeEventForMember(updated, req.user.id) });
  })
);

// Delete event (host only)
router.delete(
  '/:eventId',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');
    if (!isHost(event, req.user.id)) throw forbidden('Only the event host can delete this event.');

    await repo.deleteEvent(event.id);
    res.json({ message: 'Event deleted successfully.' });
  })
);

// Host adds a participant (optionally links if matching registered user email exists)
router.post(
  '/:eventId/participants',
  validateBody(addParticipantSchema),
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');
    if (!isHost(event, req.user.id)) throw forbidden('Only the event host can add participants.');
    if (event.status !== 'draft') {
      throw conflict('Cannot add new participants after the draw has already been locked.');
    }

    const email = (req.body.email || '').trim().toLowerCase();
    if (email) {
      const dup = (event.participants || []).some((p) => p.email && p.email.toLowerCase() === email);
      if (dup) throw conflict('A participant with that email is already in this event.');
    }

    const linkedUser = email ? await repo.findUserByEmail(email) : null;
    if (linkedUser && (event.participants || []).some((p) => p.userId === linkedUser.id)) {
      throw conflict('This user is already a participant in this event.');
    }

    const newParticipant = {
      participantId: createId(),
      userId: linkedUser?.id || null,
      name: req.body.name.trim(),
      email,
      role: 'member',
      status: 'active',
      joinedAt: new Date().toISOString(),
      droppedAt: null,
    };

    const updated = await repo.updateEvent(event.id, {
      ...event,
      participants: [...(event.participants || []), newParticipant],
    });

    res.status(201).json({ event: sanitizeEventForMember(updated, req.user.id) });
  })
);

// Remove participant before draw (host only; or member can leave themselves before draw)
router.delete(
  '/:eventId/participants/:participantId',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');

    const target = (event.participants || []).find(
      (p) => p.participantId === req.params.participantId
    );
    if (!target) throw notFound('Participant not found.');

    const host = isHost(event, req.user.id);
    const isSelf = target.userId === req.user.id;
    if (!host && !isSelf) throw forbidden('You do not have permission to remove this participant.');
    if (target.role === 'host') throw badRequest('The event host cannot be removed from their own event.');
    if (event.status !== 'draft') {
      throw conflict('Use Dropout Recovery to safely handle cancellations after the draw.');
    }

    const participants = event.participants.filter((p) => p.participantId !== target.participantId);
    const exclusions = (event.exclusions || []).filter(
      (ex) => ex.giverId !== target.participantId && ex.receiverId !== target.participantId
    );

    const updated = await repo.updateEvent(event.id, { ...event, participants, exclusions });
    res.json({ event: sanitizeEventForMember(updated, req.user.id) });
  })
);

// Dropout Recovery: safely handle participant cancellation after draw
router.post(
  '/:eventId/participants/:participantId/dropout',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');

    const target = (event.participants || []).find(
      (p) => p.participantId === req.params.participantId
    );
    if (!target) throw notFound('Participant not found.');

    const host = isHost(event, req.user.id);
    const isSelf = target.userId === req.user.id;
    if (!host && !isSelf) {
      throw forbidden('Only the event host or the participant themselves can trigger dropout recovery.');
    }
    if (target.status === 'dropped') {
      throw conflict('This participant has already dropped out.');
    }
    if (target.role === 'host' && host) {
      throw badRequest('The event host cannot drop out of a drawn exchange.');
    }
    if (event.status !== 'drawn') {
      throw conflict('Dropout Recovery is used after a draw has been generated. Remove participants directly before drawing.');
    }

    const activeIds = event.participants
      .filter((p) => p.status === 'active')
      .map((p) => p.participantId);

    const currentAssignments = await repo.listAssignmentsForEvent(event.id);
    const recovery = recoverFromDropout({
      activeParticipantIds: activeIds,
      droppedParticipantId: target.participantId,
      currentAssignments: currentAssignments.map((a) => ({
        giverId: a.giverId,
        receiverId: a.receiverId,
      })),
      exclusions: expandExclusions(event.exclusions),
    });

    if (!recovery.ok) {
      throw conflict(recovery.reason, { code: recovery.code });
    }

    const participantById = new Map(event.participants.map((p) => [p.participantId, p]));
    const affectedSet = new Set(recovery.affectedGiverIds);
    const nowIso = new Date().toISOString();

    const newAssignments = recovery.assignments.map((pair) => {
      const giver = participantById.get(pair.giverId);
      const changed = affectedSet.has(pair.giverId);
      return {
        id: createId(),
        eventId: event.id,
        giverId: pair.giverId,
        giverUserId: giver?.userId || null,
        receiverId: pair.receiverId,
        wasReassigned: changed,
        reassignedAt: changed ? nowIso : null,
      };
    });

    await repo.replaceAssignmentsForEvent(event.id, newAssignments);

    const updatedParticipants = event.participants.map((p) =>
      p.participantId === target.participantId
        ? { ...p, status: 'dropped', droppedAt: nowIso }
        : p
    );

    const logEntry = {
      at: nowIso,
      droppedParticipantId: target.participantId,
      droppedName: target.name,
      strategy: recovery.strategy,
      summary: recovery.summary,
      affectedCount: recovery.affectedGiverIds.length,
    };

    const updatedEvent = await repo.updateEvent(event.id, {
      ...event,
      participants: updatedParticipants,
      drawMetadata: {
        ...(event.drawMetadata || {}),
        recoveryLog: [...(event.drawMetadata?.recoveryLog || []), logEntry],
      },
    });

    // IMPORTANT: Never return assignments or who was affected!
    res.json({
      event: sanitizeEventForMember(updatedEvent, req.user.id),
      recovery: {
        strategy: recovery.strategy,
        affectedCount: recovery.affectedGiverIds.length,
        preservedCount: recovery.preservedCount,
        summary: recovery.summary,
      },
    });
  })
);

// Exclusion rules CRUD (host only)
router.post(
  '/:eventId/exclusions',
  validateBody(exclusionSchema),
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');
    if (!isHost(event, req.user.id)) throw forbidden('Only the event host can manage exclusion rules.');
    if (event.status !== 'draft') {
      throw conflict('Cannot change exclusion rules after the draw has already happened.');
    }

    const { giverId, receiverId, mutual, reason } = req.body;
    if (giverId === receiverId) {
      throw badRequest('Self-assignment is already prevented automatically.');
    }

    const validIds = new Set(
      (event.participants || []).filter((p) => p.status === 'active').map((p) => p.participantId)
    );
    if (!validIds.has(giverId) || !validIds.has(receiverId)) {
      throw badRequest('Both participants must be active members of this event.');
    }

    const duplicate = (event.exclusions || []).some(
      (ex) =>
        (ex.giverId === giverId && ex.receiverId === receiverId) ||
        ((ex.mutual || mutual) && ex.giverId === receiverId && ex.receiverId === giverId)
    );
    if (duplicate) {
      throw conflict('An exclusion rule between these two participants already exists.');
    }

    const newRule = {
      id: createId(),
      giverId,
      receiverId,
      mutual: Boolean(mutual),
      reason: reason || '',
    };

    const updated = await repo.updateEvent(event.id, {
      ...event,
      exclusions: [...(event.exclusions || []), newRule],
    });

    res.status(201).json({ event: sanitizeEventForMember(updated, req.user.id) });
  })
);

router.delete(
  '/:eventId/exclusions/:ruleId',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');
    if (!isHost(event, req.user.id)) throw forbidden('Only the event host can manage exclusion rules.');
    if (event.status !== 'draft') {
      throw conflict('Cannot modify exclusions after the draw has happened.');
    }

    const exclusions = (event.exclusions || []).filter((ex) => ex.id !== req.params.ruleId);
    const updated = await repo.updateEvent(event.id, { ...event, exclusions });
    res.json({ event: sanitizeEventForMember(updated, req.user.id) });
  })
);

// Check FairDraw feasibility without locking or revealing any assignment
router.get(
  '/:eventId/draw-feasibility',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');
    if (!isHost(event, req.user.id)) throw forbidden('Only the event host can run a feasibility check.');

    const activeIds = (event.participants || [])
      .filter((p) => p.status === 'active')
      .map((p) => p.participantId);

    const check = runFairDraw(activeIds, expandExclusions(event.exclusions));
    res.json({
      feasible: check.ok,
      activeCount: activeIds.length,
      exclusionCount: (event.exclusions || []).length,
      reason: check.ok ? 'Valid FairDraw assignment is guaranteed possible.' : check.reason,
      code: check.ok ? 'OK' : check.code,
    });
  })
);

// Run FairDraw Engine (host only, prevents duplicate draws!)
router.post(
  '/:eventId/draw',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');
    if (!isHost(event, req.user.id)) throw forbidden('Only the event host can start the Secret Santa draw.');
    if (event.status !== 'draft') {
      throw conflict('This event has already been drawn. Duplicate draws are disabled to protect existing assignments.');
    }

    const activeParticipants = (event.participants || []).filter((p) => p.status === 'active');
    const activeIds = activeParticipants.map((p) => p.participantId);

    const result = runFairDraw(activeIds, expandExclusions(event.exclusions), {
      preferSingleCycle: true,
    });

    if (!result.ok) {
      throw conflict(result.reason, { code: result.code });
    }

    const participantById = new Map(activeParticipants.map((p) => [p.participantId, p]));
    const assignmentRecords = result.assignments.map((pair) => {
      const giver = participantById.get(pair.giverId);
      return {
        id: createId(),
        eventId: event.id,
        giverId: pair.giverId,
        giverUserId: giver?.userId || null,
        receiverId: pair.receiverId,
        wasReassigned: false,
        reassignedAt: null,
      };
    });

    await repo.replaceAssignmentsForEvent(event.id, assignmentRecords);

    const updated = await repo.updateEvent(event.id, {
      ...event,
      status: 'drawn',
      drawMetadata: {
        drawnAt: new Date().toISOString(),
        singleCycle: Boolean(result.metrics?.singleCycle),
        recoveryLog: event.drawMetadata?.recoveryLog || [],
      },
    });

    // STRICT PRIVACY: Never return any assignment pairs in the draw response!
    res.json({
      event: sanitizeEventForMember(updated, req.user.id),
      drawSummary: {
        assignedCount: assignmentRecords.length,
        singleCycle: Boolean(result.metrics?.singleCycle),
        message: 'FairDraw complete! Every participant can now privately reveal their match.',
      },
    });
  })
);

// Private assignment reveal — ONLY returns the caller's own Secret Santa recipient
router.get(
  '/:eventId/my-assignment',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');

    const me = getMemberParticipant(event, req.user.id);
    if (!me) throw forbidden('You are not a participant in this event.');
    if (me.status === 'dropped') {
      throw forbidden('You have dropped out of this event and no longer hold an active assignment.');
    }
    if (event.status === 'draft') {
      return res.json({ status: 'pending', assignment: null });
    }

    const mine = await repo.findAssignmentByGiver(event.id, me.participantId);
    if (!mine || mine.giverUserId !== req.user.id) {
      return res.json({ status: 'pending', assignment: null });
    }

    const recipient = (event.participants || []).find((p) => p.participantId === mine.receiverId);
    if (!recipient) {
      throw notFound('Assigned recipient could not be found.');
    }

    const wishlist = await repo.listWishlistItems(event.id, recipient.participantId);

    res.json({
      status: 'assigned',
      assignment: {
        eventId: event.id,
        eventTitle: event.title,
        budget: event.budget,
        currency: event.currency,
        exchangeDate: event.exchangeDate,
        location: event.location,
        recipient: {
          participantId: recipient.participantId,
          name: recipient.name,
          wishlist,
        },
        wasReassigned: Boolean(mine.wasReassigned),
        reassignedAt: mine.reassignedAt || null,
      },
    });
  })
);

export default router;
