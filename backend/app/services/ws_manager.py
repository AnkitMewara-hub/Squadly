"""In-memory WebSocket connection managers for QuadCode.

1. `ws_manager`: room-scoped real-time presence, chat, approach pings, and timer sync.
2. `notify_manager`: user-scoped global notification channel so room invite popups
   and join-approval popups appear immediately regardless of which page the user is viewing.
"""

from collections import defaultdict
from typing import Any

from fastapi import WebSocket


class RoomConnectionManager:
    """Tracks live WebSocket connections grouped by `room_code`."""

    def __init__(self) -> None:
        self._rooms: dict[str, dict[int, WebSocket]] = defaultdict(dict)

    async def connect(self, room_code: str, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self._rooms[room_code][user_id] = websocket

    def disconnect(self, room_code: str, user_id: int, websocket: WebSocket | None = None) -> None:
        room = self._rooms.get(room_code)
        if not room:
            return
        # Only remove if this exact socket is still registered (prevents StrictMode/reconnect race)
        if websocket is not None and room.get(user_id) is not websocket:
            return
        room.pop(user_id, None)
        if not room:
            self._rooms.pop(room_code, None)

    def online_user_ids(self, room_code: str) -> list[int]:
        return list(self._rooms.get(room_code, {}).keys())

    async def send_to_user_in_room(self, room_code: str, target_user_id: int, payload: dict[str, Any]) -> None:
        """Relay a targeted WebRTC SDP/ICE message to a single peer inside a room."""
        ws = self._rooms.get(room_code, {}).get(target_user_id)
        if not ws:
            return
        try:
            await ws.send_json(payload)
        except Exception:
            self.disconnect(room_code, target_user_id, ws)

    async def broadcast(self, room_code: str, payload: dict[str, Any], exclude_user_id: int | None = None) -> None:
        """Send a JSON event to every active peer in the room."""
        connections = list(self._rooms.get(room_code, {}).items())
        stale: list[tuple[int, WebSocket]] = []
        for user_id, ws in connections:
            if exclude_user_id is not None and user_id == exclude_user_id:
                continue
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append((user_id, ws))
        for user_id, ws in stale:
            self.disconnect(room_code, user_id, ws)


class UserNotificationManager:
    """Tracks global per-user WebSockets (supports multiple open browser tabs per user)."""

    def __init__(self) -> None:
        self._users: dict[int, set[WebSocket]] = defaultdict(set)

    async def connect(self, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self._users[user_id].add(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket) -> None:
        sockets = self._users.get(user_id)
        if not sockets:
            return
        sockets.discard(websocket)
        if not sockets:
            self._users.pop(user_id, None)

    def is_connected(self, user_id: int) -> bool:
        return bool(self._users.get(user_id))

    async def send_to_user(self, user_id: int, payload: dict[str, Any]) -> None:
        sockets = list(self._users.get(user_id, set()))
        stale: list[WebSocket] = []
        for ws in sockets:
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(user_id, ws)


ws_manager = RoomConnectionManager()
contest_ws_manager = RoomConnectionManager()
notify_manager = UserNotificationManager()
