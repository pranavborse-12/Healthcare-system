"""
WebSocket Connection Manager
Handles real-time updates for:
- Patient dashboard (when diagnosis is updated)
- Admin dashboard (outbreak alerts, new diagnoses)
"""
import json
from typing import Dict, List, Set
from fastapi import WebSocket


class ConnectionManager:
    def __init__(self):
        # Maps patient_id -> list of websocket connections
        self.patient_connections: Dict[str, List[WebSocket]] = {}
        # All admin connections
        self.admin_connections: List[WebSocket] = []
        # All doctor connections
        self.doctor_connections: List[WebSocket] = []

    async def connect_patient(self, patient_id: str, websocket: WebSocket):
        await websocket.accept()
        if patient_id not in self.patient_connections:
            self.patient_connections[patient_id] = []
        self.patient_connections[patient_id].append(websocket)

    async def connect_admin(self, websocket: WebSocket):
        await websocket.accept()
        self.admin_connections.append(websocket)

    async def connect_doctor(self, websocket: WebSocket):
        await websocket.accept()
        self.doctor_connections.append(websocket)

    def disconnect_patient(self, patient_id: str, websocket: WebSocket):
        if patient_id in self.patient_connections:
            try:
                self.patient_connections[patient_id].remove(websocket)
            except ValueError:
                pass

    def disconnect_admin(self, websocket: WebSocket):
        try:
            self.admin_connections.remove(websocket)
        except ValueError:
            pass

    def disconnect_doctor(self, websocket: WebSocket):
        try:
            self.doctor_connections.remove(websocket)
        except ValueError:
            pass

    async def notify_patient(self, patient_id: str, event: dict):
        """Send real-time update to a specific patient."""
        if patient_id in self.patient_connections:
            dead = []
            for ws in self.patient_connections[patient_id]:
                try:
                    await ws.send_json(event)
                except Exception:
                    dead.append(ws)
            for ws in dead:
                self.patient_connections[patient_id].remove(ws)

    async def broadcast_admin(self, event: dict):
        """Broadcast to all connected admins."""
        dead = []
        for ws in self.admin_connections:
            try:
                await ws.send_json(event)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.admin_connections.remove(ws)

    async def broadcast_doctors(self, event: dict):
        """Broadcast to all connected doctors/nurses."""
        dead = []
        for ws in self.doctor_connections:
            try:
                await ws.send_json(event)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.doctor_connections.remove(ws)

    async def notify_new_diagnosis(self, patient_id: str, diagnosis_data: dict, outbreak_alerts: list = None):
        """Called after a new diagnosis. Notifies patient + admins."""
        patient_event = {
            "type": "new_diagnosis",
            "data": diagnosis_data,
        }
        await self.notify_patient(patient_id, patient_event)

        admin_event = {
            "type": "new_diagnosis_admin",
            "data": diagnosis_data,
        }
        await self.broadcast_admin(admin_event)

        if outbreak_alerts:
            for alert in outbreak_alerts:
                alert_event = {
                    "type": "outbreak_alert",
                    "data": alert,
                }
                await self.broadcast_admin(alert_event)


# Singleton instance
manager = ConnectionManager()
