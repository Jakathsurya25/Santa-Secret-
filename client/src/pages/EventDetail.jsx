import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Check,
  Calendar,
  Wallet,
  MapPin,
  Users,
  Ban,
  Gift,
  Heart,
  Sparkles,
  Trash2,
  UserPlus,
  UserMinus,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  Wand2,
  Search,
  Edit3,
  Crown,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { apiRequest, daysUntil, formatDate, formatMoney, getInitials } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Modal from '../components/Modal.jsx';
import RevealCard from '../components/RevealCard.jsx';

export default function EventDetail() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const activeTab = searchParams.get('tab') || 'overview';
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Feasibility & draw
  const [feasibility, setFeasibility] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const [showDrawModal, setShowDrawModal] = useState(false);

  // Edit / Delete event
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', description: '', budget: 30, currency: 'USD', exchangeDate: '', location: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Add participant
  const [newParticipant, setNewParticipant] = useState({ name: '', email: '' });
  const [addingParticipant, setAddingParticipant] = useState(false);

  // Dropout Recovery modal
  const [dropoutTarget, setDropoutTarget] = useState(null);
  const [recovering, setRecovering] = useState(false);

  // Exclusion form
  const [exclForm, setExclForm] = useState({ giverId: '', receiverId: '', mutual: true, reason: '' });
  const [addingExcl, setAddingExcl] = useState(false);

  // Wishlist state
  const [wishlist, setWishlist] = useState([]);
  const [wishlistError, setWishlistError] = useState('');
  const [wishForm, setWishForm] = useState({ title: '', notes: '', url: '', estimatedPrice: '', priority: 'medium', category: '' });
  const [addingWish, setAddingWish] = useState(false);

  // Smart Wishlist discovery state
  const [smartQuery, setSmartQuery] = useState('');
  const [smartCategory, setSmartCategory] = useState('');
  const [smartCategories, setSmartCategories] = useState([]);
  const [smartIdeas, setSmartIdeas] = useState([]);
  const [smartNote, setSmartNote] = useState(null);
  const [smartError, setSmartError] = useState('');
  const [smartBudgetMeta, setSmartBudgetMeta] = useState(null);
  const [loadingSmart, setLoadingSmart] = useState(false);
  const [addingSmartId, setAddingSmartId] = useState(null);

  // Private Assignment state
  const [assignmentData, setAssignmentData] = useState(null);
  const [loadingAssignment, setLoadingAssignment] = useState(false);

  const changeTab = (tab) => {
    setSearchParams({ tab }, { replace: true });
  };

  const fetchEvent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/events/${eventId}`);
      setEvent(data.event);
      setEditForm({
        title: data.event.title,
        description: data.event.description || '',
        budget: data.event.budget,
        currency: data.event.currency,
        exchangeDate: data.event.exchangeDate,
        location: data.event.location || '',
      });
    } catch (err) {
      setError(err.message || 'Could not load this event.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  const fetchFeasibility = useCallback(async () => {
    try {
      const data = await apiRequest(`/events/${eventId}/draw-feasibility`);
      setFeasibility(data);
    } catch {
      // non-host or error
    }
  }, [eventId]);

  const fetchWishlist = useCallback(async () => {
    setWishlistError('');
    try {
      const data = await apiRequest(`/wishlists/event/${eventId}/mine`);
      setWishlist(data.items || []);
    } catch (err) {
      setWishlistError(err.message || 'Could not load your wishlist.');
    }
  }, [eventId]);

  const fetchSmartIdeas = useCallback(async (q = '', category = '') => {
    if (!eventId) return;
    setLoadingSmart(true);
    setSmartError('');
    try {
      const params = new URLSearchParams({ eventId, limit: '12' });
      if (q.trim()) params.set('q', q.trim());
      if (category) params.set('category', category);
      const data = await apiRequest(`/wishlists/suggestions?${params.toString()}`);
      setSmartIdeas(data.suggestions || []);
      setSmartCategories(data.categories || []);
      setSmartNote(data.note || null);
      setSmartBudgetMeta({ budget: data.budget, currency: data.currency });
    } catch (err) {
      setSmartIdeas([]);
      setSmartError(err.message || 'Could not load Smart Wishlist recommendations.');
    } finally {
      setLoadingSmart(false);
    }
  }, [eventId]);

  const fetchAssignment = useCallback(async () => {
    setLoadingAssignment(true);
    try {
      const data = await apiRequest(`/events/${eventId}/my-assignment`);
      setAssignmentData(data);
    } catch (err) {
      setAssignmentData({ error: err.message });
    } finally {
      setLoadingAssignment(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchEvent();
  }, [fetchEvent]);

  useEffect(() => {
    if (!event) return;
    if (event.permissions?.isHost && event.status === 'draft') {
      fetchFeasibility();
    }
    if (activeTab === 'wishlist' || activeTab === 'smart') {
      fetchWishlist();
      fetchSmartIdeas(smartQuery, smartCategory);
    }
    if (activeTab === 'assignment') {
      fetchAssignment();
    }
  }, [
    event?.id,
    event?.status,
    event?.budget,
    event?.currency,
    event?.counts?.activeParticipants,
    event?.exclusionCount,
    activeTab,
    fetchFeasibility,
    fetchWishlist,
    fetchSmartIdeas,
    fetchAssignment,
  ]);

  const handleCopyCode = async () => {
    if (!event) return;
    try {
      await navigator.clipboard.writeText(event.inviteCode);
      setCopied(true);
      showToast('Invite code copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy failed — select the code manually.', 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const data = await apiRequest(`/events/${eventId}`, {
        method: 'PUT',
        body: { ...editForm, budget: Number(editForm.budget) },
      });
      setEvent(data.event);
      setShowEditModal(false);
      showToast('Event settings updated.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEvent = async () => {
    try {
      await apiRequest(`/events/${eventId}`, { method: 'DELETE' });
      showToast('Exchange deleted.');
      navigate('/dashboard');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCompleteEvent = async () => {
    try {
      const data = await apiRequest(`/events/${eventId}/complete`, { method: 'POST' });
      setEvent(data.event);
      showToast('Marked as completed! Hope everyone loved their gifts.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddParticipant = async (e) => {
    e.preventDefault();
    if (!newParticipant.name.trim()) return;
    setAddingParticipant(true);
    try {
      const data = await apiRequest(`/events/${eventId}/participants`, {
        method: 'POST',
        body: newParticipant,
      });
      setEvent(data.event);
      setNewParticipant({ name: '', email: '' });
      showToast('Participant added!');
      fetchFeasibility();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingParticipant(false);
    }
  };

  const handleRemoveParticipant = async (participantId, name) => {
    try {
      const data = await apiRequest(`/events/${eventId}/participants/${participantId}`, {
        method: 'DELETE',
      });
      setEvent(data.event);
      showToast(`${name} removed from the exchange.`);
      fetchFeasibility();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleConfirmDropout = async () => {
    if (!dropoutTarget) return;
    setRecovering(true);
    try {
      const data = await apiRequest(
        `/events/${eventId}/participants/${dropoutTarget.participantId}/dropout`,
        { method: 'POST' }
      );
      setEvent(data.event);
      setDropoutTarget(null);
      showToast(data.recovery?.summary || 'Dropout recovery completed safely.');
      if (activeTab === 'assignment') fetchAssignment();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRecovering(false);
    }
  };

  const handleAddExclusion = async (e) => {
    e.preventDefault();
    if (!exclForm.giverId || !exclForm.receiverId) {
      showToast('Please select both participants.', 'error');
      return;
    }
    setAddingExcl(true);
    try {
      const data = await apiRequest(`/events/${eventId}/exclusions`, {
        method: 'POST',
        body: exclForm,
      });
      setEvent(data.event);
      setExclForm({ giverId: '', receiverId: '', mutual: true, reason: '' });
      showToast('Exclusion rule added.');
      fetchFeasibility();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingExcl(false);
    }
  };

  const handleDeleteExclusion = async (ruleId) => {
    try {
      const data = await apiRequest(`/events/${eventId}/exclusions/${ruleId}`, {
        method: 'DELETE',
      });
      setEvent(data.event);
      showToast('Exclusion rule removed.');
      fetchFeasibility();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRunDraw = async () => {
    setDrawing(true);
    try {
      const data = await apiRequest(`/events/${eventId}/draw`, { method: 'POST' });
      setEvent(data.event);
      setShowDrawModal(false);
      showToast('FairDraw complete! Matches are now sealed and ready to reveal.');
      changeTab('assignment');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDrawing(false);
    }
  };

  const handleAddWish = async (e) => {
    e.preventDefault();
    setAddingWish(true);
    try {
      const data = await apiRequest(`/wishlists/event/${eventId}`, {
        method: 'POST',
        body: {
          ...wishForm,
          estimatedPrice: wishForm.estimatedPrice === '' ? null : Number(wishForm.estimatedPrice),
        },
      });
      setWishlist((prev) => [data.item, ...prev]);
      setWishForm({ title: '', notes: '', url: '', estimatedPrice: '', priority: 'medium', category: '' });
      if (data.budgetWarning) showToast(data.budgetWarning, 'error');
      else showToast('Added to your wishlist!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingWish(false);
    }
  };

  const handleAddSmartSuggestion = async (idea) => {
    if (event?.permissions?.myStatus === 'dropped') {
      showToast('Dropped participants cannot modify wishlists for this event.', 'error');
      return;
    }
    setAddingSmartId(idea.id);
    try {
      const data = await apiRequest(`/wishlists/event/${eventId}`, {
        method: 'POST',
        body: {
          title: idea.title,
          notes: idea.description,
          estimatedPrice: idea.estimatedPrice,
          priority: 'medium',
          category: idea.category,
        },
      });
      setWishlist((prev) => [data.item, ...prev]);
      showToast(`Added "${idea.title}" to your wishlist!`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingSmartId(null);
    }
  };

  const handleDeleteWish = async (itemId) => {
    try {
      await apiRequest(`/wishlists/${itemId}`, { method: 'DELETE' });
      setWishlist((prev) => prev.filter((i) => i.id !== itemId));
      showToast('Item removed from wishlist.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="loading-center">
        <div className="spinner" />
        <span>Loading exchange details...</span>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="container page-wrap">
        <div className="empty-state" style={{ maxWidth: 560, margin: '40px auto' }}>
          <AlertCircle size={38} color="var(--berry-600)" />
          <h3>Unable to open this exchange</h3>
          <p>{error || 'Event not found.'}</p>
          <Link to="/dashboard" className="btn btn-primary">
            <ArrowLeft size={16} /> Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isHost = event.permissions?.isHost;
  const isDropped = event.permissions?.myStatus === 'dropped';
  const activeParticipants = event.participants.filter((p) => p.status === 'active');
  const participantMap = new Map(event.participants.map((p) => [p.participantId, p]));
  const savedWishTitles = new Set(wishlist.map((w) => w.title.trim().toLowerCase()));
  const countdown = daysUntil(event.exchangeDate);
  const effectiveSmartBudget = smartBudgetMeta?.budget ?? event.budget;
  const effectiveSmartCurrency = smartBudgetMeta?.currency ?? event.currency;

  const smartWishlistPanel = (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Wand2 size={20} color="var(--gold-500)" />
          <h2 style={{ fontSize: '1.35rem', color: 'var(--forest-950)' }}>
            Smart Wishlist Discovery
          </h2>
        </div>
        <span className="badge badge-forest">
          Max {formatMoney(effectiveSmartBudget, effectiveSmartCurrency)}
        </span>
      </div>
      <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginBottom: 16 }}>
        Curated gift ideas automatically matched under your <strong>{formatMoney(effectiveSmartBudget, effectiveSmartCurrency)}</strong> budget.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchSmartIdeas(smartQuery, smartCategory);
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            placeholder="Search coffee, cozy, travel, tech..."
            aria-label="Search Smart Wishlist ideas"
            value={smartQuery}
            onChange={(e) => setSmartQuery(e.target.value)}
            style={{
              flex: 1,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid var(--border-strong)',
              background: 'var(--cream-50)',
              fontSize: '0.9rem',
            }}
          />
          <button type="submit" className="btn btn-secondary btn-sm" disabled={loadingSmart}>
            <Search size={15} /> {loadingSmart ? 'Finding...' : 'Find'}
          </button>
        </div>
        <select
          aria-label="Filter Smart Wishlist by category"
          value={smartCategory}
          onChange={(e) => {
            setSmartCategory(e.target.value);
            fetchSmartIdeas(smartQuery, e.target.value);
          }}
          style={{
            padding: '9px 12px',
            borderRadius: 10,
            border: '1px solid var(--border-strong)',
            background: 'var(--cream-50)',
            fontSize: '0.88rem',
          }}
        >
          <option value="">All categories</option>
          {smartCategories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </form>

      {smartError && (
        <div className="alert alert-error" style={{ marginBottom: 14, alignItems: 'center' }}>
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1, fontSize: '0.88rem' }}>{smartError}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fetchSmartIdeas(smartQuery, smartCategory)}
          >
            Retry
          </button>
        </div>
      )}

      {smartNote && !smartError && (
        <div className="alert alert-gold" style={{ marginBottom: 14, fontSize: '0.84rem' }}>
          {smartNote}
        </div>
      )}

      {loadingSmart ? (
        <div className="loading-center" style={{ minHeight: 160 }}>
          <div className="spinner" />
          <span>Curating budget-matched ideas...</span>
        </div>
      ) : smartError ? null : smartIdeas.length === 0 ? (
        <div className="card-cream" style={{ textAlign: 'center', color: 'var(--ink-secondary)' }}>
          <p style={{ marginBottom: 12 }}>
            No ideas matched that search under {formatMoney(effectiveSmartBudget, effectiveSmartCurrency)}. Try another keyword or clear filters!
          </p>
          {(smartQuery || smartCategory) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSmartQuery('');
                setSmartCategory('');
                fetchSmartIdeas('', '');
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="list-stack">
          {smartIdeas.map((idea) => {
            const alreadySaved = savedWishTitles.has(idea.title.trim().toLowerCase());
            const isAdding = addingSmartId === idea.id;
            return (
              <div key={idea.id} className="suggestion-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <strong style={{ color: 'var(--forest-950)', fontSize: '0.96rem' }}>{idea.title}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{idea.category}</div>
                  </div>
                  <span className="badge badge-forest">{formatMoney(idea.estimatedPrice, idea.currency || effectiveSmartCurrency)}</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>{idea.description}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="badge badge-gold">{idea.budgetFit}</span>
                  <button
                    type="button"
                    onClick={() => handleAddSmartSuggestion(idea)}
                    className={`btn btn-sm ${alreadySaved ? 'btn-secondary' : 'btn-primary'}`}
                    disabled={isAdding || alreadySaved || isDropped}
                  >
                    {alreadySaved ? (
                      <>
                        <Check size={14} /> Added
                      </>
                    ) : isAdding ? (
                      'Adding...'
                    ) : isDropped ? (
                      'Unavailable'
                    ) : (
                      '+ Add to wishlist'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="container page-wrap fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <Link to="/dashboard" className="btn btn-ghost btn-sm">
          <ArrowLeft size={16} /> Dashboard
        </Link>
        {isHost && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={() => setShowEditModal(true)} className="btn btn-secondary btn-sm">
              <Edit3 size={15} /> Edit
            </button>
            {event.status === 'drawn' && (
              <button onClick={handleCompleteEvent} className="btn btn-secondary btn-sm">
                <CheckCircle2 size={15} /> Mark Completed
              </button>
            )}
            <button onClick={() => setShowDeleteModal(true)} className="btn btn-danger-outline btn-sm">
              <Trash2 size={15} /> Delete
            </button>
          </div>
        )}
      </div>

      {/* Header Banner */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 }}>
          <div style={{ flex: '1 1 380px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <StatusBadge status={event.status} />
              {isHost && (
                <span className="badge badge-forest">
                  <Crown size={12} /> Host
                </span>
              )}
              {event.drawMetadata?.singleCycle && (
                <span className="badge badge-cream">
                  <ShieldCheck size={12} /> Single-Cycle FairDraw
                </span>
              )}
            </div>
            <h1 style={{ fontSize: 'clamp(1.8rem, 3.2vw, 2.5rem)', color: 'var(--forest-950)', marginBottom: 8 }}>
              {event.title}
            </h1>
            {event.description && (
              <p style={{ color: 'var(--ink-secondary)', maxWidth: 640, marginBottom: 16 }}>
                {event.description}
              </p>
            )}
            <div className="meta-list">
              <span>
                <Wallet size={16} color="var(--forest-700)" />
                Budget: <strong>{formatMoney(event.budget, event.currency)}</strong>
              </span>
              <span>
                <Calendar size={16} color="var(--forest-700)" />
                {formatDate(event.exchangeDate)}
                {countdown !== null && countdown >= 0 && event.status !== 'completed' && (
                  <strong style={{ color: 'var(--berry-600)' }}> ({countdown === 0 ? 'Today!' : `${countdown}d left`})</strong>
                )}
              </span>
              {event.location && (
                <span>
                  <MapPin size={16} color="var(--forest-700)" />
                  {event.location}
                </span>
              )}
              <span>
                <Users size={16} color="var(--forest-700)" />
                {event.counts.activeParticipants} active
              </span>
            </div>
          </div>

          <div style={{ minWidth: 250, flex: '0 1 290px' }}>
            <div className="invite-box">
              <div>
                <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)', fontWeight: 700 }}>
                  Invitation Code
                </div>
                <div className="invite-code">{event.inviteCode}</div>
              </div>
              <button onClick={handleCopyCode} className="btn btn-secondary btn-sm">
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            {event.status === 'drawn' && event.permissions.myStatus === 'active' && (
              <button
                onClick={() => changeTab('assignment')}
                className="btn btn-berry btn-block"
                style={{ marginTop: 12 }}
              >
                <Gift size={16} /> Reveal My Secret Match
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="tabs-bar" role="tablist">
        <button className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => changeTab('overview')}>
          <Sparkles size={15} /> Overview
        </button>
        <button className={`tab-btn ${activeTab === 'participants' ? 'active' : ''}`} onClick={() => changeTab('participants')}>
          <Users size={15} /> Participants ({event.counts.activeParticipants})
        </button>
        {isHost && (
          <button className={`tab-btn ${activeTab === 'exclusions' ? 'active' : ''}`} onClick={() => changeTab('exclusions')}>
            <Ban size={15} /> Exclusions ({event.exclusionCount})
          </button>
        )}
        <button className={`tab-btn ${activeTab === 'wishlist' ? 'active' : ''}`} onClick={() => changeTab('wishlist')}>
          <Heart size={15} /> My Wishlist
        </button>
        <button className={`tab-btn ${activeTab === 'smart' ? 'active' : ''}`} onClick={() => changeTab('smart')}>
          <Wand2 size={15} /> Smart Wishlist
        </button>
        <button className={`tab-btn ${activeTab === 'assignment' ? 'active' : ''}`} onClick={() => changeTab('assignment')}>
          <Lock size={15} /> My Match
        </button>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="two-col-split fade-in">
          <div className="card">
            <h2 style={{ fontSize: '1.45rem', color: 'var(--forest-950)', marginBottom: 14 }}>
              FairDraw Engine Status
            </h2>

            {event.status === 'draft' ? (
              <>
                <p style={{ color: 'var(--ink-secondary)', marginBottom: 18 }}>
                  {isHost
                    ? 'When everyone has joined and exclusion rules are ready, launch the FairDraw Engine to lock confidential one-to-one assignments.'
                    : 'Your host is gathering everyone and setting up the draw. Add your wishlist items now so your Secret Santa is ready!'}
                </p>

                {isHost && (
                  <div className="form-stack">
                    {feasibility ? (
                      <div className={`alert ${feasibility.feasible ? 'alert-success' : 'alert-error'}`}>
                        {feasibility.feasible ? <ShieldCheck size={19} style={{ flexShrink: 0 }} /> : <AlertCircle size={19} style={{ flexShrink: 0 }} />}
                        <div>
                          <strong>{feasibility.feasible ? 'Ready to draw' : 'Action needed'}</strong>
                          <div style={{ fontSize: '0.88rem' }}>{feasibility.reason}</div>
                        </div>
                      </div>
                    ) : (
                      <div className="alert alert-gold">
                        <AlertCircle size={18} />
                        <span>Add at least 3 active participants to check draw feasibility.</span>
                      </div>
                    )}

                    <button
                      onClick={() => setShowDrawModal(true)}
                      disabled={!feasibility?.feasible || drawing}
                      className="btn btn-berry btn-lg"
                    >
                      <Sparkles size={18} /> Run FairDraw Engine
                    </button>
                  </div>
                )}

                {!isHost && (
                  <button onClick={() => changeTab('wishlist')} className="btn btn-primary">
                    <Heart size={16} /> Build my wishlist
                  </button>
                )}
              </>
            ) : (
              <div className="form-stack">
                <div className="alert alert-success">
                  <ShieldCheck size={20} style={{ flexShrink: 0 }} />
                  <div>
                    <strong>Draw locked &amp; verified.</strong>
                    <div style={{ fontSize: '0.88rem' }}>
                      Generated on {event.drawMetadata?.drawnAt ? new Date(event.drawMetadata.drawnAt).toLocaleString() : '—'}. Nobody—including the host—can view other participants&apos; secret matches.
                    </div>
                  </div>
                </div>
                {event.permissions.myStatus === 'active' && (
                  <button onClick={() => changeTab('assignment')} className="btn btn-berry btn-lg">
                    <Gift size={18} /> Open my private envelope
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.45rem', color: 'var(--forest-950)', marginBottom: 14 }}>
              Exchange Summary
            </h2>
            <div className="list-stack">
              <div className="list-row">
                <span style={{ color: 'var(--ink-secondary)' }}>Active participants</span>
                <strong>{event.counts.activeParticipants}</strong>
              </div>
              <div className="list-row">
                <span style={{ color: 'var(--ink-secondary)' }}>Exclusion rules</span>
                <strong>{event.exclusionCount}</strong>
              </div>
              <div className="list-row">
                <span style={{ color: 'var(--ink-secondary)' }}>Gift budget cap</span>
                <strong>{formatMoney(event.budget, event.currency)}</strong>
              </div>
              <div className="list-row">
                <span style={{ color: 'var(--ink-secondary)' }}>Dropout recoveries</span>
                <strong>{event.drawMetadata?.recoveryLog?.length || 0}</strong>
              </div>
            </div>

            {event.drawMetadata?.recoveryLog?.length > 0 && (
              <div style={{ marginTop: 22 }}>
                <h3 style={{ fontSize: '1.08rem', color: 'var(--forest-900)', marginBottom: 10 }}>
                  Dropout Recovery Log
                </h3>
                <div className="list-stack">
                  {event.drawMetadata.recoveryLog.map((entry, idx) => (
                    <div key={idx} className="alert alert-gold" style={{ flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '0.84rem' }}>
                        <strong><RefreshCw size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />{entry.droppedName} dropped out</strong>
                        <span className="badge badge-cream">{entry.strategy.replace('_', ' ')}</span>
                      </div>
                      <span style={{ fontSize: '0.84rem' }}>{entry.summary}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PARTICIPANTS TAB */}
      {activeTab === 'participants' && (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {isHost && event.status === 'draft' && (
            <div className="card">
              <h2 style={{ fontSize: '1.35rem', color: 'var(--forest-950)', marginBottom: 6 }}>
                Add a participant manually
              </h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginBottom: 16 }}>
                Great for family members or colleagues who haven&apos;t signed up yet. If you include their email, their account will link automatically when they join.
              </p>
              <form onSubmit={handleAddParticipant} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
                <div className="field" style={{ flex: '1 1 200px' }}>
                  <label htmlFor="part-name">Name</label>
                  <input
                    id="part-name"
                    placeholder="Maya Lin"
                    value={newParticipant.name}
                    onChange={(e) => setNewParticipant((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="field" style={{ flex: '1 1 240px' }}>
                  <label htmlFor="part-email">Email (optional)</label>
                  <input
                    id="part-email"
                    type="email"
                    placeholder="maya@example.com"
                    value={newParticipant.email}
                    onChange={(e) => setNewParticipant((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={addingParticipant}>
                  <UserPlus size={16} /> {addingParticipant ? 'Adding...' : 'Add person'}
                </button>
              </form>
            </div>
          )}

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.35rem', color: 'var(--forest-950)' }}>
                Participants ({event.counts.activeParticipants} active)
              </h2>
              {event.status === 'drawn' && (
                <span className="badge badge-gold">
                  <RefreshCw size={12} /> Dropout Recovery active
                </span>
              )}
            </div>

            <div className="list-stack">
              {event.participants.map((p) => {
                const canRemovePreDraw =
                  event.status === 'draft' &&
                  p.role !== 'host' &&
                  (isHost || p.isMe);

                const canTriggerDropout =
                  event.status === 'drawn' &&
                  p.status === 'active' &&
                  !(p.role === 'host' && isHost) &&
                  (isHost || p.isMe);

                return (
                  <div key={p.participantId} className={`list-row ${p.status === 'dropped' ? 'dropped' : ''}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span className="avatar" style={{ background: p.status === 'dropped' ? '#7a827d' : p.role === 'host' ? '#153328' : '#2f6c52' }}>
                        {getInitials(p.name)}
                      </span>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ color: 'var(--forest-950)' }}>{p.name}</strong>
                          {p.role === 'host' && <span className="badge badge-forest">Host</span>}
                          {p.isMe && <span className="badge badge-cream">You</span>}
                          {p.status === 'dropped' && <StatusBadge status="dropped" />}
                          {!p.linkedAccount && p.status === 'active' && (
                            <span className="badge badge-gold">Invited guest</span>
                          )}
                        </div>
                        {p.email && (
                          <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>{p.email}</div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      {canRemovePreDraw && (
                        <button
                          onClick={() => handleRemoveParticipant(p.participantId, p.name)}
                          className="btn btn-danger-outline btn-sm"
                        >
                          <UserMinus size={14} /> {p.isMe ? 'Leave' : 'Remove'}
                        </button>
                      )}
                      {canTriggerDropout && (
                        <button
                          onClick={() => setDropoutTarget(p)}
                          className="btn btn-danger-outline btn-sm"
                        >
                          <RefreshCw size={14} /> {p.isMe ? 'Drop out' : 'Mark dropped'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* EXCLUSIONS TAB (Host only) */}
      {activeTab === 'exclusions' && isHost && (
        <div className="two-col-split fade-in">
          <div className="card">
            <h2 style={{ fontSize: '1.35rem', color: 'var(--forest-950)', marginBottom: 6 }}>
              Add exclusion rule
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginBottom: 18 }}>
              Self-assignment is always blocked automatically. Add rules here to prevent partners, siblings, or teammates from drawing each other.
            </p>

            {event.status !== 'draft' ? (
              <div className="alert alert-gold">
                <Lock size={18} />
                <span>Exclusion rules are locked because the draw has already happened.</span>
              </div>
            ) : (
              <form onSubmit={handleAddExclusion} className="form-stack">
                <div className="field">
                  <label htmlFor="ex-giver">First participant</label>
                  <select
                    id="ex-giver"
                    value={exclForm.giverId}
                    onChange={(e) => setExclForm((f) => ({ ...f, giverId: e.target.value }))}
                    required
                  >
                    <option value="">Select person...</option>
                    {activeParticipants.map((p) => (
                      <option key={p.participantId} value={p.participantId}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="ex-recv">Cannot draw</label>
                  <select
                    id="ex-recv"
                    value={exclForm.receiverId}
                    onChange={(e) => setExclForm((f) => ({ ...f, receiverId: e.target.value }))}
                    required
                  >
                    <option value="">Select person...</option>
                    {activeParticipants
                      .filter((p) => p.participantId !== exclForm.giverId)
                      .map((p) => (
                        <option key={p.participantId} value={p.participantId}>{p.name}</option>
                      ))}
                  </select>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.92rem', cursor: 'pointer', color: 'var(--forest-900)' }}>
                  <input
                    type="checkbox"
                    checked={exclForm.mutual}
                    onChange={(e) => setExclForm((f) => ({ ...f, mutual: e.target.checked }))}
                  />
                  Mutual exclusion (neither can draw the other)
                </label>

                <div className="field">
                  <label htmlFor="ex-reason">Reason (optional)</label>
                  <input
                    id="ex-reason"
                    placeholder="e.g., Partners, roommates, drew last year"
                    value={exclForm.reason}
                    onChange={(e) => setExclForm((f) => ({ ...f, reason: e.target.value }))}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={addingExcl || activeParticipants.length < 2}>
                  <Ban size={16} /> {addingExcl ? 'Saving...' : 'Add exclusion'}
                </button>
              </form>
            )}
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.35rem', color: 'var(--forest-950)', marginBottom: 14 }}>
              Active Rules ({event.exclusions.length})
            </h2>

            {feasibility && event.status === 'draft' && (
              <div className={`alert ${feasibility.feasible ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: 16 }}>
                {feasibility.feasible ? <ShieldCheck size={18} /> : <AlertCircle size={18} />}
                <span style={{ fontSize: '0.88rem' }}>{feasibility.reason}</span>
              </div>
            )}

            {event.exclusions.length === 0 ? (
              <div className="card-cream" style={{ textAlign: 'center', color: 'var(--ink-secondary)' }}>
                No exclusion rules yet. Only self-assignments are blocked.
              </div>
            ) : (
              <div className="list-stack">
                {event.exclusions.map((rule) => {
                  const a = participantMap.get(rule.giverId)?.name || 'Unknown';
                  const b = participantMap.get(rule.receiverId)?.name || 'Unknown';
                  return (
                    <div key={rule.id} className="list-row">
                      <div>
                        <strong style={{ color: 'var(--forest-950)' }}>
                          {a} {rule.mutual ? '↔' : '→'} {b}
                        </strong>
                        <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)' }}>
                          {rule.mutual ? 'Mutual exclusion' : 'One-way exclusion'}
                          {rule.reason ? ` · ${rule.reason}` : ''}
                        </div>
                      </div>
                      {event.status === 'draft' && (
                        <button
                          onClick={() => handleDeleteExclusion(rule.id)}
                          className="btn btn-ghost btn-sm"
                          aria-label="Remove exclusion rule"
                        >
                          <Trash2 size={15} color="var(--berry-600)" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* WISHLIST + SMART WISHLIST TAB */}
      {activeTab === 'wishlist' && (
        <div className="two-col-split fade-in">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div className="card">
              <h2 style={{ fontSize: '1.35rem', color: 'var(--forest-950)', marginBottom: 6 }}>
                Add to your wishlist
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginBottom: 16 }}>
                Only your Secret Santa will see these ideas. Event budget: <strong>{formatMoney(event.budget, event.currency)}</strong>.
              </p>

              <form onSubmit={handleAddWish} className="form-stack">
                <div className="field">
                  <label htmlFor="w-title">Gift idea</label>
                  <input
                    id="w-title"
                    placeholder="e.g., Ceramic pour-over mug"
                    value={wishForm.title}
                    onChange={(e) => setWishForm((f) => ({ ...f, title: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="w-price">Est. price ({event.currency})</label>
                    <input
                      id="w-price"
                      type="number"
                      min={0}
                      step="any"
                      placeholder={String(Math.round(event.budget * 0.75))}
                      value={wishForm.estimatedPrice}
                      onChange={(e) => setWishForm((f) => ({ ...f, estimatedPrice: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="w-priority">Priority</label>
                    <select
                      id="w-priority"
                      value={wishForm.priority}
                      onChange={(e) => setWishForm((f) => ({ ...f, priority: e.target.value }))}
                    >
                      <option value="high">Top wish</option>
                      <option value="medium">Would love</option>
                      <option value="low">Nice bonus</option>
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="w-notes">Notes (size, color, scent...)</label>
                  <input
                    id="w-notes"
                    placeholder="Forest green or cream preferred"
                    value={wishForm.notes}
                    onChange={(e) => setWishForm((f) => ({ ...f, notes: e.target.value }))}
                  />
                </div>

                <div className="field">
                  <label htmlFor="w-url">Product link (optional)</label>
                  <input
                    id="w-url"
                    type="url"
                    placeholder="https://..."
                    value={wishForm.url}
                    onChange={(e) => setWishForm((f) => ({ ...f, url: e.target.value }))}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={addingWish}>
                  <Heart size={16} /> {addingWish ? 'Adding...' : 'Add wish'}
                </button>
              </form>
            </div>

            <div className="card">
              <h3 style={{ fontSize: '1.25rem', color: 'var(--forest-950)', marginBottom: 14 }}>
                Your Saved Wishes ({wishlist.length})
              </h3>
              {wishlistError && (
                <div className="alert alert-error" style={{ marginBottom: 14, alignItems: 'center' }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: '0.88rem' }}>{wishlistError}</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={fetchWishlist}>
                    Retry
                  </button>
                </div>
              )}
              {wishlist.length === 0 ? (
                <div className="card-cream" style={{ textAlign: 'center', color: 'var(--ink-secondary)' }}>
                  No items saved yet. Add one above or pick from Smart Wishlist suggestions!
                </div>
              ) : (
                <div className="list-stack">
                  {wishlist.map((item) => (
                    <div key={item.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <strong style={{ color: 'var(--forest-950)' }}>{item.title}</strong>
                          {item.priority === 'high' && <span className="badge badge-berry">Top wish</span>}
                          {item.estimatedPrice !== null && (
                            <span className={`badge ${item.estimatedPrice > event.budget ? 'badge-berry' : 'badge-forest'}`}>
                              {formatMoney(item.estimatedPrice, event.currency)}
                            </span>
                          )}
                        </div>
                        {item.notes && <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>{item.notes}</p>}
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.82rem', color: 'var(--forest-700)', fontWeight: 600, marginTop: 4 }}
                          >
                            Open link <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteWish(item.id)}
                        className="btn btn-ghost btn-sm"
                        aria-label={`Remove ${item.title}`}
                      >
                        <Trash2 size={15} color="var(--berry-600)" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SMART WISHLIST ENGINE */}
          {smartWishlistPanel}
        </div>
      )}

      {/* DEDICATED SMART WISHLIST TAB */}
      {activeTab === 'smart' && (
        <div className="fade-in" style={{ maxWidth: 820, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              Add any suggestion below and view it anytime inside <strong>My Wishlist</strong>.
            </p>
            <button type="button" onClick={() => changeTab('wishlist')} className="btn btn-secondary btn-sm">
              <Heart size={14} /> My Wishlist ({wishlist.length})
            </button>
          </div>
          {smartWishlistPanel}
        </div>
      )}

      {/* PRIVATE ASSIGNMENT TAB */}
      {activeTab === 'assignment' && (
        <div className="fade-in">
          {loadingAssignment ? (
            <div className="loading-center">
              <div className="spinner" />
              <span>Unlocking your private envelope...</span>
            </div>
          ) : assignmentData?.error ? (
            <div className="empty-state" style={{ maxWidth: 560, margin: '0 auto' }}>
              <AlertCircle size={38} color="var(--berry-600)" />
              <h3>Assignment unavailable</h3>
              <p>{assignmentData.error}</p>
            </div>
          ) : assignmentData?.status !== 'assigned' ? (
            <div className="empty-state" style={{ maxWidth: 580, margin: '0 auto' }}>
              <Gift size={42} color="var(--forest-700)" />
              <h3>The draw hasn&apos;t happened yet</h3>
              <p>
                {isHost
                  ? 'Once everyone has joined and your exclusion rules are set, launch the FairDraw Engine from the Overview tab.'
                  : 'Hang tight! Your host will trigger the FairDraw once everyone joins. Meanwhile, add a few wishes so your Secret Santa knows what you love.'}
              </p>
              <button
                onClick={() => changeTab(isHost ? 'overview' : 'wishlist')}
                className="btn btn-primary"
              >
                {isHost ? 'Go to Overview' : 'Update my wishlist'}
              </button>
            </div>
          ) : (
            <RevealCard assignment={assignmentData.assignment} />
          )}
        </div>
      )}

      {/* CONFIRM DRAW MODAL */}
      <Modal
        open={showDrawModal}
        title="Run FairDraw Engine?"
        onClose={() => !drawing && setShowDrawModal(false)}
      >
        <p style={{ color: 'var(--ink-secondary)', marginBottom: 16 }}>
          This will generate confidential Secret Santa matches for <strong>{event.counts.activeParticipants} active participants</strong> while enforcing all <strong>{event.exclusionCount} exclusion rules</strong>.
        </p>
        <div className="alert alert-gold" style={{ marginBottom: 20 }}>
          <Lock size={18} style={{ flexShrink: 0 }} />
          <span style={{ fontSize: '0.88rem' }}>
            Once locked, duplicate draws are disabled to protect secrecy. If someone cancels later, use Dropout Recovery.
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button onClick={() => setShowDrawModal(false)} className="btn btn-secondary" disabled={drawing}>
            Cancel
          </button>
          <button onClick={handleRunDraw} className="btn btn-berry" disabled={drawing}>
            {drawing ? 'Drawing...' : 'Lock & Draw Names'}
          </button>
        </div>
      </Modal>

      {/* DROPOUT RECOVERY MODAL */}
      <Modal
        open={Boolean(dropoutTarget)}
        title="Safe Dropout Recovery"
        onClose={() => !recovering && setDropoutTarget(null)}
      >
        {dropoutTarget && (
          <>
            <p style={{ color: 'var(--ink-secondary)', marginBottom: 16 }}>
              Mark <strong>{dropoutTarget.name}</strong> as dropped out? Our Dropout Recovery engine will automatically reassign their giver to their recipient (or perform a minimal 2-edge swap if an exclusion applies) so everyone else&apos;s secret match stays intact.
            </p>
            <div className="alert alert-success" style={{ marginBottom: 20 }}>
              <ShieldCheck size={18} style={{ flexShrink: 0 }} />
              <span style={{ fontSize: '0.87rem' }}>
                No secret pairings will be revealed to you or the group during recovery.
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button onClick={() => setDropoutTarget(null)} className="btn btn-secondary" disabled={recovering}>
                Cancel
              </button>
              <button onClick={handleConfirmDropout} className="btn btn-berry" disabled={recovering}>
                {recovering ? 'Recovering...' : 'Run Dropout Recovery'}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* EDIT EVENT MODAL */}
      <Modal open={showEditModal} title="Edit Exchange Details" onClose={() => setShowEditModal(false)}>
        <form onSubmit={handleSaveEdit} className="form-stack">
          <div className="field">
            <label>Title</label>
            <input
              value={editForm.title}
              onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </div>
          <div className="field">
            <label>Description</label>
            <textarea
              rows={2}
              value={editForm.description}
              onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Budget</label>
              <input
                type="number"
                min={1}
                step="any"
                value={editForm.budget}
                onChange={(e) => setEditForm((f) => ({ ...f, budget: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label>Exchange date</label>
              <input
                type="date"
                value={editForm.exchangeDate}
                onChange={(e) => setEditForm((f) => ({ ...f, exchangeDate: e.target.value }))}
                required
              />
            </div>
          </div>
          <div className="field">
            <label>Location</label>
            <input
              value={editForm.location}
              onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" onClick={() => setShowEditModal(false)} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* DELETE EVENT MODAL */}
      <Modal open={showDeleteModal} title="Delete this exchange?" onClose={() => setShowDeleteModal(false)}>
        <p style={{ color: 'var(--ink-secondary)', marginBottom: 20 }}>
          This will permanently remove <strong>{event.title}</strong>, all wishlists, and all secret assignments. This action cannot be undone.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button onClick={() => setShowDeleteModal(false)} className="btn btn-secondary">Cancel</button>
          <button onClick={handleDeleteEvent} className="btn btn-berry">Delete permanently</button>
        </div>
      </Modal>
    </div>
  );
}
