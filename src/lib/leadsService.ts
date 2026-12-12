import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { scoreLeadOnServer, scoreLeadsBatchOnServer } from './api.ts';
import { getDemoLeadsSeed } from './demoLeads.ts';
import type {
  ActivityChannel,
  ActivityOutcome,
  BudgetFit,
  LeadActivityRecord,
  LeadLanguage,
  LeadRecord,
  LeadSource,
  LeadStage,
  LeadUrgency,
  PreferredChannel,
  ScoreResult,
} from '../types/lead.ts';

export function generateFirestoreId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface LeadFormInput {
  name: string;
  phone: string;
  email: string;
  courseInterest: string;
  source: LeadSource;
  stage: LeadStage;
  budgetFit: BudgetFit;
  urgency: LeadUrgency;
  demoAttended: boolean;
  inboundReplies: number;
  contactCount: number;
  lastContactDate: string;
  nextFollowUpDate: string;
  preferredChannel: PreferredChannel;
  preferredLanguage: LeadLanguage;
  notes: string;
}

export async function ensureUserProfile(user: User): Promise<{ centreName: string; demoSeeded: boolean }> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as { centreName?: string; demoSeeded?: boolean };
      return {
        centreName: data.centreName || 'LeadSense Coaching Centre',
        demoSeeded: Boolean(data.demoSeeded),
      };
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Counsellor').slice(0, 100);
    await setDoc(ref, {
      uid: user.uid,
      displayName,
      centreName: 'LeadSense Coaching Centre',
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { centreName: 'LeadSense Coaching Centre', demoSeeded: false };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateCentreName(uid: string, centreName: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      centreName: centreName.trim().slice(0, 120) || 'LeadSense Coaching Centre',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeToLeads(
  uid: string,
  onData: (leads: LeadRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'leads'), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: LeadRecord[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<LeadRecord, 'id'>),
        id: d.id,
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'leads');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function loadLeadActivities(leadId: string): Promise<LeadActivityRecord[]> {
  const path = `leads/${leadId}/activities`;
  try {
    const q = query(
      collection(db, 'leads', leadId, 'activities'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<LeadActivityRecord, 'id'>),
      id: d.id,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createLead(
  uid: string,
  input: LeadFormInput,
  isDemo = false
): Promise<LeadRecord> {
  const scoreRes = await scoreLeadOnServer({
    source: input.source,
    stage: input.stage,
    budgetFit: input.budgetFit,
    urgency: input.urgency,
    demoAttended: input.demoAttended,
    inboundReplies: input.inboundReplies,
    contactCount: input.contactCount,
    lastContactDate: input.lastContactDate,
    preferredChannel: input.preferredChannel,
  });

  const leadId = generateFirestoreId('lead');
  const path = `leads/${leadId}`;
  const docPayload = {
    ownerId: uid,
    name: input.name.trim().slice(0, 100),
    phone: input.phone.trim().slice(0, 25),
    email: input.email.trim().slice(0, 120),
    courseInterest: input.courseInterest.trim().slice(0, 100),
    source: input.source,
    stage: input.stage,
    budgetFit: input.budgetFit,
    urgency: input.urgency,
    demoAttended: input.demoAttended,
    inboundReplies: Math.max(0, Math.min(100, Math.round(input.inboundReplies))),
    contactCount: Math.max(0, Math.min(500, Math.round(input.contactCount))),
    lastContactDate: input.lastContactDate.slice(0, 10),
    nextFollowUpDate: input.nextFollowUpDate.slice(0, 10),
    preferredChannel: input.preferredChannel,
    preferredLanguage: input.preferredLanguage,
    notes: input.notes.trim().slice(0, 500),
    isDemo,
    score: scoreRes.score,
    label: scoreRes.label,
    topReasons: scoreRes.topReasons.slice(0, 3),
    suggestedAction: scoreRes.suggestedAction,
    suggestedActionReason: scoreRes.suggestedActionReason.slice(0, 200),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'leads', leadId), docPayload);
    return {
      id: leadId,
      ...docPayload,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createLeadsBatch(
  uid: string,
  rows: LeadFormInput[],
  isDemo = false
): Promise<number> {
  if (rows.length === 0) return 0;

  const scores = await scoreLeadsBatchOnServer(
    rows.map((input) => ({
      source: input.source,
      stage: input.stage,
      budgetFit: input.budgetFit,
      urgency: input.urgency,
      demoAttended: input.demoAttended,
      inboundReplies: input.inboundReplies,
      contactCount: input.contactCount,
      lastContactDate: input.lastContactDate,
      preferredChannel: input.preferredChannel,
    }))
  );

  const batch = writeBatch(db);
  for (let i = 0; i < rows.length; i++) {
    const input = rows[i];
    const scoreRes = scores[i];
    const leadId = generateFirestoreId('lead');
    batch.set(doc(db, 'leads', leadId), {
      ownerId: uid,
      name: input.name.trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 25),
      email: input.email.trim().slice(0, 120),
      courseInterest: input.courseInterest.trim().slice(0, 100),
      source: input.source,
      stage: input.stage,
      budgetFit: input.budgetFit,
      urgency: input.urgency,
      demoAttended: input.demoAttended,
      inboundReplies: Math.max(0, Math.min(100, Math.round(input.inboundReplies))),
      contactCount: Math.max(0, Math.min(500, Math.round(input.contactCount))),
      lastContactDate: input.lastContactDate.slice(0, 10),
      nextFollowUpDate: input.nextFollowUpDate.slice(0, 10),
      preferredChannel: input.preferredChannel,
      preferredLanguage: input.preferredLanguage,
      notes: input.notes.trim().slice(0, 500),
      isDemo,
      score: scoreRes.score,
      label: scoreRes.label,
      topReasons: scoreRes.topReasons.slice(0, 3),
      suggestedAction: scoreRes.suggestedAction,
      suggestedActionReason: scoreRes.suggestedActionReason.slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return rows.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'leads');
  }
}

export async function updateLeadDetails(
  existing: LeadRecord,
  input: LeadFormInput
): Promise<ScoreResult> {
  const scoreRes = await scoreLeadOnServer({
    source: input.source,
    stage: input.stage,
    budgetFit: input.budgetFit,
    urgency: input.urgency,
    demoAttended: input.demoAttended,
    inboundReplies: input.inboundReplies,
    contactCount: existing.contactCount,
    lastContactDate: input.lastContactDate,
    preferredChannel: input.preferredChannel,
  });

  const path = `leads/${existing.id}`;
  try {
    const isClosed = existing.stage === 'enrolled' || existing.stage === 'lost';
    if (isClosed && input.stage !== 'enrolled' && input.stage !== 'lost') {
      await updateDoc(doc(db, 'leads', existing.id), {
        stage: input.stage,
        score: scoreRes.score,
        label: scoreRes.label,
        topReasons: scoreRes.topReasons.slice(0, 3),
        suggestedAction: scoreRes.suggestedAction,
        suggestedActionReason: scoreRes.suggestedActionReason.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'leads', existing.id), {
        name: input.name.trim().slice(0, 100),
        phone: input.phone.trim().slice(0, 25),
        email: input.email.trim().slice(0, 120),
        courseInterest: input.courseInterest.trim().slice(0, 100),
        source: input.source,
        stage: input.stage,
        budgetFit: input.budgetFit,
        urgency: input.urgency,
        demoAttended: input.demoAttended,
        inboundReplies: Math.max(0, Math.min(100, Math.round(input.inboundReplies))),
        lastContactDate: input.lastContactDate.slice(0, 10),
        nextFollowUpDate: input.nextFollowUpDate.slice(0, 10),
        preferredChannel: input.preferredChannel,
        preferredLanguage: input.preferredLanguage,
        notes: input.notes.trim().slice(0, 500),
        score: scoreRes.score,
        label: scoreRes.label,
        topReasons: scoreRes.topReasons.slice(0, 3),
        suggestedAction: scoreRes.suggestedAction,
        suggestedActionReason: scoreRes.suggestedActionReason.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    }
    return scoreRes;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function logLeadContact(
  uid: string,
  lead: LeadRecord,
  params: {
    channel: ActivityChannel;
    outcome: ActivityOutcome;
    summary: string;
    draftReviewed: boolean;
    language: LeadLanguage | 'none';
    newStage: LeadStage;
    demoAttended: boolean;
    inboundReplyIncrement: number;
    nextFollowUpDate: string;
  }
): Promise<void> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextReplies = Math.min(100, lead.inboundReplies + Math.max(0, params.inboundReplyIncrement));
  const nextContactCount = Math.min(500, lead.contactCount + 1);

  const scoreRes = await scoreLeadOnServer({
    source: lead.source,
    stage: params.newStage,
    budgetFit: lead.budgetFit,
    urgency: lead.urgency,
    demoAttended: params.demoAttended,
    inboundReplies: nextReplies,
    contactCount: nextContactCount,
    lastContactDate: todayIso,
    preferredChannel: lead.preferredChannel,
  });

  const activityId = generateFirestoreId('act');
  const batch = writeBatch(db);

  batch.set(doc(db, 'leads', lead.id, 'activities', activityId), {
    ownerId: uid,
    leadId: lead.id,
    channel: params.channel,
    outcome: params.outcome,
    summary: params.summary.trim().slice(0, 500),
    draftReviewed: params.draftReviewed,
    language: params.language,
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'leads', lead.id), {
    stage: params.newStage,
    demoAttended: params.demoAttended,
    inboundReplies: nextReplies,
    contactCount: nextContactCount,
    lastContactDate: todayIso,
    nextFollowUpDate: params.nextFollowUpDate.slice(0, 10),
    score: scoreRes.score,
    label: scoreRes.label,
    topReasons: scoreRes.topReasons.slice(0, 3),
    suggestedAction: scoreRes.suggestedAction,
    suggestedActionReason: scoreRes.suggestedActionReason.slice(0, 200),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `leads/${lead.id}/activities/${activityId}`);
  }
}

export async function deleteLeadWithActivities(leadId: string): Promise<void> {
  const path = `leads/${leadId}`;
  try {
    const actsSnap = await getDocs(
      query(collection(db, 'leads', leadId, 'activities'), limit(100))
    );
    const batch = writeBatch(db);
    actsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'leads', leadId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedDemoLeads(uid: string): Promise<number> {
  const seeds = getDemoLeadsSeed();
  const scores = await scoreLeadsBatchOnServer(
    seeds.map((s) => ({
      source: s.source,
      stage: s.stage,
      budgetFit: s.budgetFit,
      urgency: s.urgency,
      demoAttended: s.demoAttended,
      inboundReplies: s.inboundReplies,
      contactCount: s.contactCount,
      lastContactDate: s.lastContactDate,
      preferredChannel: s.preferredChannel,
    }))
  );

  const batch = writeBatch(db);
  for (let i = 0; i < seeds.length; i++) {
    const s = seeds[i];
    const scoreRes = scores[i];
    const leadId = generateFirestoreId('demo');

    batch.set(doc(db, 'leads', leadId), {
      ownerId: uid,
      name: s.name,
      phone: s.phone,
      email: s.email,
      courseInterest: s.courseInterest,
      source: s.source,
      stage: s.stage,
      budgetFit: s.budgetFit,
      urgency: s.urgency,
      demoAttended: s.demoAttended,
      inboundReplies: s.inboundReplies,
      contactCount: s.contactCount,
      lastContactDate: s.lastContactDate,
      nextFollowUpDate: s.nextFollowUpDate,
      preferredChannel: s.preferredChannel,
      preferredLanguage: s.preferredLanguage,
      notes: s.notes,
      isDemo: true,
      score: scoreRes.score,
      label: scoreRes.label,
      topReasons: scoreRes.topReasons.slice(0, 3),
      suggestedAction: scoreRes.suggestedAction,
      suggestedActionReason: scoreRes.suggestedActionReason.slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (s.initialActivities) {
      for (const act of s.initialActivities) {
        const actId = generateFirestoreId('act');
        batch.set(doc(db, 'leads', leadId, 'activities', actId), {
          ownerId: uid,
          leadId,
          channel: act.channel,
          outcome: act.outcome,
          summary: act.summary,
          draftReviewed: true,
          language: act.language,
          createdAt: serverTimestamp(),
        });
      }
    }
  }

  batch.update(doc(db, 'users', uid), {
    demoSeeded: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return seeds.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'leads');
  }
}

export async function clearDemoLeads(leads: LeadRecord[]): Promise<number> {
  const demoLeads = leads.filter((l) => l.isDemo);
  for (const lead of demoLeads) {
    await deleteLeadWithActivities(lead.id);
  }
  return demoLeads.length;
}
