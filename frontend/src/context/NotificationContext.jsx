import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getStoredToken } from '../api/client';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [invites, setInvites] = useState([]);
  const [joinRequests, setJoinRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [queueState, setQueueState] = useState({
    status: 'idle',
    mode: null,
    target_size: 0,
    waiting_count: 0,
    waiting_users: [],
    duo_searching_total: 0,
    squad_searching_total: 0,
    joined_at: null,
  });
  const wsRef = useRef(null);

  const pushToast = useCallback((message, tone = 'info', action = null) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone, action }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchPending = useCallback(async () => {
    if (!getStoredToken()) {
      setInvites([]);
      setJoinRequests([]);
      setOutgoingRequests([]);
      return;
    }
    try {
      const { data } = await api.get('/squad/notifications/pending');
      setInvites(data.invites || []);
      setJoinRequests(data.join_requests || []);
      setOutgoingRequests(data.my_outgoing_requests || []);
    } catch {
      // silent refresh failure
    }
    try {
      const { data: qData } = await api.get('/match/queue/status');
      setQueueState((prev) => (qData.status === 'matched' ? { ...prev, status: 'idle', duo_searching_total: qData.duo_searching_total, squad_searching_total: qData.squad_searching_total } : qData));
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setInvites([]);
      setJoinRequests([]);
      setOutgoingRequests([]);
      wsRef.current?.close();
      return;
    }
    fetchPending();

    const token = getStoredToken();
    if (!token) return;
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${protocol}://${window.location.host}/ws/notifications?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onerror = () => setWsConnected(false);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.event === 'room_invite' && data.invite) {
          setInvites((prev) => (prev.some((i) => i.id === data.invite.id) ? prev : [data.invite, ...prev]));
        } else if (data.event === 'join_request' && data.request) {
          setJoinRequests((prev) => (prev.some((r) => r.id === data.request.id) ? prev : [data.request, ...prev]));
        } else if (data.event === 'join_request_approved') {
          setOutgoingRequests((prev) => prev.filter((r) => r.room_code !== data.room_code));
          pushToast(
            `@${data.host_username} approved you for Room ${data.room_code}!`,
            'success',
            { label: 'Enter Room', onClick: () => navigate(`/squad/${data.room_code}`) }
          );
          navigate(`/squad/${data.room_code}`);
        } else if (data.event === 'join_request_declined') {
          setOutgoingRequests((prev) => prev.filter((r) => r.room_code !== data.room_code));
          pushToast(`@${data.host_username} declined your request for Room ${data.room_code}.`, 'warning');
        } else if (data.event === 'invite_accepted') {
          pushToast(
            `@${data.username} accepted your invite and joined Room ${data.room_code}!`,
            'success',
            { label: 'Open Room', onClick: () => navigate(`/squad/${data.room_code}`) }
          );
        } else if (data.event === 'invite_declined') {
          pushToast(`@${data.username} declined the invite to Room ${data.room_code}.`, 'info');
        } else if (data.event === 'queue_update') {
          setQueueState((prev) => ({
            ...prev,
            mode: data.mode,
            target_size: data.target_size,
            waiting_count: data.waiting_count,
            waiting_users: data.waiting_users || [],
            duo_searching_total: data.duo_searching_total ?? prev.duo_searching_total,
            squad_searching_total: data.squad_searching_total ?? prev.squad_searching_total,
          }));
        } else if (data.event === 'match_found') {
          setQueueState((prev) => ({
            ...prev,
            status: 'idle',
            waiting_count: 0,
            waiting_users: [],
          }));
          pushToast(
            `${data.mode === 'duo' ? 'DUO' : 'SQUAD'} MATCH FOUND! Entering Room ${data.room_code} (${data.member_count}/${data.target_size})...`,
            'success'
          );
          navigate(`/squad/${data.room_code}`);
        }
      } catch {
        // ignore malformed frame
      }
    };

    const pingId = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 25000);

    return () => {
      clearInterval(pingId);
      ws.close();
    };
  }, [user?.id, fetchPending, navigate, pushToast]);

  const acceptInvite = async (inviteId) => {
    try {
      const { data } = await api.post(`/squad/invites/${inviteId}/accept`);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      pushToast(`Joined Squad Room ${data.room_code}!`, 'success');
      navigate(`/squad/${data.room_code}`);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not accept invite.', 'error');
      fetchPending();
    }
  };

  const declineInvite = async (inviteId) => {
    try {
      await api.post(`/squad/invites/${inviteId}/decline`);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
    } catch {
      fetchPending();
    }
  };

  const approveJoinRequest = async (requestId) => {
    try {
      const { data } = await api.post(`/squad/join-requests/${requestId}/approve`);
      setJoinRequests((prev) => prev.filter((r) => r.id !== requestId));
      pushToast(data.message || 'Peer approved!', 'success');
      return data;
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not approve request.', 'error');
      fetchPending();
      return null;
    }
  };

  const declineJoinRequest = async (requestId) => {
    try {
      await api.post(`/squad/join-requests/${requestId}/decline`);
      setJoinRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch {
      fetchPending();
    }
  };

  const joinQueue = async (mode, problemSlug) => {
    const { data } = await api.post('/match/queue/join', { mode, problem_slug: problemSlug });
    if (data.status === 'matched' && data.matched_room_code) {
      setQueueState((prev) => ({ ...prev, status: 'idle', waiting_count: 0, waiting_users: [] }));
      navigate(`/squad/${data.matched_room_code}`);
    } else {
      setQueueState(data);
    }
    return data;
  };

  const fillQueueNow = async () => {
    const { data } = await api.post('/match/queue/fill-now');
    if (data.status === 'matched' && data.matched_room_code) {
      setQueueState((prev) => ({ ...prev, status: 'idle', waiting_count: 0, waiting_users: [] }));
      navigate(`/squad/${data.matched_room_code}`);
    }
    return data;
  };

  const leaveQueue = async () => {
    const { data } = await api.post('/match/queue/leave');
    setQueueState(data);
    return data;
  };

  return (
    <NotificationContext.Provider
      value={{
        invites,
        joinRequests,
        outgoingRequests,
        toasts,
        wsConnected,
        queueState,
        totalPending: invites.length + joinRequests.length,
        fetchPending,
        pushToast,
        dismissToast,
        acceptInvite,
        declineInvite,
        approveJoinRequest,
        declineJoinRequest,
        joinQueue,
        fillQueueNow,
        leaveQueue,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
