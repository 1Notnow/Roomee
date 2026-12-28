import { Router, type Request, type Response } from 'express';
import { authService } from './authService.ts';
import {
  p2pChatService,
  normalizeCanonicalUserId,
} from './p2pChatService.ts';
import type { UserRoleType } from '../types/messaging.ts';

export const p2pChatRoutes = Router();

const ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'FINANCE_ADMIN',
  'VERIFICATION_ADMIN',
  'SAFETY_ADMIN',
  'SUPPORT_ADMIN',
  'ADMIN',
]);

function resolveVerifiedChatActor(req: Request, res: Response) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Authentication required for peer-to-peer messaging.',
    });
    return null;
  }
  const verified = authService.verifySessionToken(authHeader.slice(7).trim());
  if (!verified) {
    res.status(401).json({
      success: false,
      error: 'Session expired or invalid. Please sign in again.',
    });
    return null;
  }
  const account = authService.findById(verified.sub);
  return {
    userId: verified.sub,
    canonicalUserId: normalizeCanonicalUserId(verified.sub),
    role: verified.role,
    isAdmin: ADMIN_ROLES.has(verified.role.toUpperCase()),
    fullName: account?.fullName || 'Roomee Member',
    phoneE164: account?.phoneE164,
  };
}

function attachWhatsappTargets(
  threads: ReturnType<typeof p2pChatService.listThreadsForUser>,
  viewerId: string
) {
  return threads.map((t) => {
    const peerWhatsAppTargets: Record<string, string | null> = {};
    for (const p of t.participants) {
      if (p.id !== viewerId) {
        const contact = p2pChatService.getWhatsAppContactForUser(p.id);
        peerWhatsAppTargets[p.id] = contact?.whatsappDigits || null;
      }
    }
    return {
      ...t,
      peerWhatsAppTargets,
    };
  });
}

// 1. Directory of real users on the platform available for P2P chat & WhatsApp handoff
p2pChatRoutes.get('/api/p2p-chats/directory', (req: Request, res: Response) => {
  const actor = resolveVerifiedChatActor(req, res);
  if (!actor) return;

  const peers = p2pChatService.listDirectory(actor.userId);
  return res.json({
    success: true,
    currentUser: {
      id: actor.canonicalUserId,
      rawId: actor.userId,
      name: actor.fullName,
      role: actor.role,
    },
    peers,
  });
});

// 2. List all P2P threads where the signed-in user is a participant
p2pChatRoutes.get('/api/p2p-chats/threads', (req: Request, res: Response) => {
  const actor = resolveVerifiedChatActor(req, res);
  if (!actor) return;

  const threads = p2pChatService.listThreadsForUser(actor.userId, actor.isAdmin);
  return res.json({
    success: true,
    currentUserId: actor.canonicalUserId,
    threads: attachWhatsappTargets(threads, actor.canonicalUserId),
  });
});

// 3. Open or create a 1-on-1 P2P thread with another real user (by ID or name/role fallback)
p2pChatRoutes.post('/api/p2p-chats/threads', (req: Request, res: Response) => {
  const actor = resolveVerifiedChatActor(req, res);
  if (!actor) return;

  const {
    targetUserId,
    targetName,
    targetRole,
    property,
    viewing,
    contextType,
  } = req.body || {};

  let resolvedTargetId = String(targetUserId || '').trim();
  if (!resolvedTargetId && targetName) {
    const queryLower = String(targetName).trim().toLowerCase();
    const firstWord = queryLower.split(/\s+/)[0];
    const matched = authService.listUsers('ALL').find((u) => {
      if (u.id === actor.userId) return false;
      const fullLower = u.fullName.toLowerCase();
      return (
        fullLower === queryLower ||
        fullLower.includes(queryLower) ||
        (firstWord.length >= 3 && fullLower.startsWith(firstWord))
      );
    });
    if (matched) {
      resolvedTargetId = matched.id;
    }
  }

  if (!resolvedTargetId) {
    return res.status(400).json({
      success: false,
      error: 'A target user ID or recipient name is required to open a P2P chat.',
    });
  }

  const thread = p2pChatService.openOrCreateDirectThread({
    initiatorId: actor.userId,
    targetUserId: resolvedTargetId,
    targetName: targetName ? String(targetName) : undefined,
    targetRole: targetRole as UserRoleType | undefined,
    property,
    viewing,
    contextType,
  });

  const [enriched] = attachWhatsappTargets([thread], actor.canonicalUserId);
  return res.json({
    success: true,
    thread: enriched,
  });
});

// 4. Send a real P2P message (delivered over WebSocket to peer — never auto-replied by a bot)
p2pChatRoutes.post('/api/p2p-chats/threads/:threadId/messages', (req: Request, res: Response) => {
  const actor = resolveVerifiedChatActor(req, res);
  if (!actor) return;

  try {
    const { threadId } = req.params;
    const { text, type, propertyCard, viewingInfo, attachment } = req.body || {};

    const result = p2pChatService.sendMessage({
      conversationId: threadId,
      senderId: actor.userId,
      text: String(text || ''),
      type,
      propertyCard,
      viewingInfo,
      attachment,
    });

    const [enriched] = attachWhatsappTargets([result.thread], actor.canonicalUserId);
    return res.json({
      success: true,
      message: result.message,
      thread: enriched,
    });
  } catch (err: any) {
    return res.status(400).json({
      success: false,
      error: err?.message || 'Failed to send peer-to-peer message.',
    });
  }
});

// 5. Mark incoming messages from peer as read (real peer read receipt)
p2pChatRoutes.post('/api/p2p-chats/threads/:threadId/read', (req: Request, res: Response) => {
  const actor = resolveVerifiedChatActor(req, res);
  if (!actor) return;

  const updated = p2pChatService.markThreadRead(req.params.threadId, actor.userId);
  if (!updated) {
    return res.status(404).json({
      success: false,
      error: 'Conversation not found or access denied.',
    });
  }
  const [enriched] = attachWhatsappTargets([updated], actor.canonicalUserId);
  return res.json({ success: true, thread: enriched });
});

// 6. Toggle block state on a P2P conversation
p2pChatRoutes.post('/api/p2p-chats/threads/:threadId/block', (req: Request, res: Response) => {
  const actor = resolveVerifiedChatActor(req, res);
  if (!actor) return;

  try {
    const updated = p2pChatService.toggleBlock(req.params.threadId, actor.userId);
    const [enriched] = attachWhatsappTargets([updated], actor.canonicalUserId);
    return res.json({ success: true, thread: enriched });
  } catch (err: any) {
    return res.status(400).json({
      success: false,
      error: err?.message || 'Failed to update block status.',
    });
  }
});

// 7. Report abuse/fraud on a P2P conversation (triggers Statutory 7-Year Hold)
p2pChatRoutes.post('/api/p2p-chats/threads/:threadId/report', (req: Request, res: Response) => {
  const actor = resolveVerifiedChatActor(req, res);
  if (!actor) return;

  try {
    const updated = p2pChatService.reportThread(
      {
        ...(req.body || {}),
        conversationId: req.params.threadId,
      },
      actor.userId
    );
    const [enriched] = attachWhatsappTargets([updated], actor.canonicalUserId);
    return res.json({ success: true, thread: enriched });
  } catch (err: any) {
    return res.status(400).json({
      success: false,
      error: err?.message || 'Failed to submit safety report.',
    });
  }
});
