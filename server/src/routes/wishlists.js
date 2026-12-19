import { Router } from 'express';
import { z } from 'zod';
import { getRepo } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, asyncHandler } from '../middleware/validate.js';
import { getSmartWishlistSuggestions } from '../services/smartWishlist.js';
import { createId } from '../utils/inviteCode.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';

const router = Router();

const wishlistItemSchema = z.object({
  title: z.string().trim().min(2, 'Gift title must be at least 2 characters').max(120),
  notes: z.string().trim().max(400).optional().default(''),
  url: z
    .string()
    .trim()
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      'Link must start with http:// or https://'
    )
    .optional()
    .default(''),
  estimatedPrice: z.union([z.coerce.number().finite().min(0).max(100000), z.literal(''), z.null()]).optional().default(null),
  priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  category: z.string().trim().max(60).optional().default(''),
});

const SUPPORTED_CURRENCIES = new Set(['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD']);

router.use(requireAuth);

// Smart Wishlist gift discovery within event budget (or custom budget query param)
router.get(
  '/suggestions',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const rawLimit = Number(req.query.limit || 12);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50) : 12;

    let budget;
    let currency;

    if (req.query.eventId !== undefined) {
      const eventId = String(req.query.eventId || '').trim();
      if (!eventId) {
        throw badRequest('Invalid event ID.');
      }
      const event = await repo.findEventById(eventId);
      if (!event) throw notFound('Event not found.');
      const isMember =
        event.hostId === req.user.id ||
        (event.participants || []).some((p) => p.userId === req.user.id);
      if (!isMember) throw forbidden('Join this event to view tailored budget suggestions.');
      budget = Number(event.budget);
      currency = String(event.currency || 'USD').toUpperCase();
      if (!Number.isFinite(budget) || budget <= 0 || budget > 100000) {
        throw badRequest('Event budget is invalid.');
      }
    } else {
      const rawBudget = req.query.budget;
      budget = rawBudget !== undefined && String(rawBudget).trim() !== '' ? Number(rawBudget) : 30;
      if (!Number.isFinite(budget) || budget <= 0 || budget > 100000) {
        throw badRequest('Budget must be a positive number.');
      }
      currency = String(req.query.currency || 'USD').trim().toUpperCase();
      if (!SUPPORTED_CURRENCIES.has(currency)) {
        throw badRequest(`Unsupported currency "${currency}". Supported: ${[...SUPPORTED_CURRENCIES].join(', ')}.`);
      }
    }

    const result = getSmartWishlistSuggestions({
      budget,
      currency,
      category: String(req.query.category || ''),
      query: String(req.query.q || ''),
      limit,
    });

    res.json({
      budget,
      currency,
      ...result,
    });
  })
);

// List current user's own wishlist items for an event
router.get(
  '/event/:eventId/mine',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');

    const me = (event.participants || []).find((p) => p.userId === req.user.id);
    if (!me) throw forbidden('You are not a member of this event.');

    const items = await repo.listWishlistItems(event.id, me.participantId);
    res.json({ items, budget: event.budget, currency: event.currency });
  })
);

// Add item to current user's wishlist for an event
router.post(
  '/event/:eventId',
  validateBody(wishlistItemSchema),
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');

    const me = (event.participants || []).find((p) => p.userId === req.user.id);
    if (!me) throw forbidden('Join this event before adding wishlist items.');
    if (me.status === 'dropped') {
      throw forbidden('Dropped participants cannot modify wishlists for this event.');
    }

    const estimatedPrice =
      req.body.estimatedPrice === '' || req.body.estimatedPrice === null
        ? null
        : Number(req.body.estimatedPrice);

    const item = await repo.createWishlistItem({
      id: createId(),
      eventId: event.id,
      participantId: me.participantId,
      userId: req.user.id,
      title: req.body.title,
      notes: req.body.notes,
      url: req.body.url,
      estimatedPrice,
      priority: req.body.priority,
      category: req.body.category,
    });

    res.status(201).json({
      item,
      budgetWarning:
        estimatedPrice !== null && estimatedPrice > event.budget
          ? `This item exceeds the event budget of ${event.currency} ${event.budget}.`
          : null,
    });
  })
);

// Update own wishlist item
router.put(
  '/:itemId',
  validateBody(wishlistItemSchema.partial()),
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const item = await repo.findWishlistItemById(req.params.itemId);
    if (!item) throw notFound('Wishlist item not found.');
    if (item.userId !== req.user.id) {
      throw forbidden('You can only edit your own wishlist items.');
    }

    const updates = { ...req.body };
    if (updates.estimatedPrice === '') updates.estimatedPrice = null;
    if (updates.estimatedPrice !== undefined && updates.estimatedPrice !== null) {
      updates.estimatedPrice = Number(updates.estimatedPrice);
    }

    const updated = await repo.updateWishlistItem(item.id, updates);
    res.json({ item: updated });
  })
);

// Delete own wishlist item
router.delete(
  '/:itemId',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const item = await repo.findWishlistItemById(req.params.itemId);
    if (!item) throw notFound('Wishlist item not found.');
    if (item.userId !== req.user.id) {
      throw forbidden('You can only delete your own wishlist items.');
    }

    await repo.deleteWishlistItem(item.id);
    res.json({ message: 'Wishlist item removed.' });
  })
);

// View a participant's wishlist — ONLY allowed for the owner themselves OR their assigned Secret Santa giver!
router.get(
  '/event/:eventId/participant/:participantId',
  asyncHandler(async (req, res) => {
    const repo = getRepo();
    const event = await repo.findEventById(req.params.eventId);
    if (!event) throw notFound('Event not found.');

    const me = (event.participants || []).find((p) => p.userId === req.user.id);
    if (!me) throw forbidden('You are not a member of this event.');

    const targetId = req.params.participantId;
    if (!targetId) throw badRequest('Participant ID is required.');

    if (me.participantId !== targetId) {
      if (event.status === 'draft') {
        throw forbidden('Other participants’ wishlists are kept private until the draw reveals your recipient.');
      }
      const myAssignment = await repo.findAssignmentByGiver(event.id, me.participantId);
      if (!myAssignment || myAssignment.receiverId !== targetId) {
        throw forbidden('You can only view your own wishlist or your assigned Secret Santa recipient’s wishlist.');
      }
    }

    const items = await repo.listWishlistItems(event.id, targetId);
    res.json({ items });
  })
);

export default router;
