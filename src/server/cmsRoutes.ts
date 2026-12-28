import { Router, type Request, type Response } from 'express';
import { authService } from './authService.ts';
import { cmsContentService } from './cmsContentService.ts';
import { financeRepository } from './financeDb.ts';
import type { CmsPageKey, RefundRequestStatus } from '../types/cms.ts';

export const cmsRoutes = Router();

const ALLOWED_CMS_ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'FINANCE_ADMIN',
  'VERIFICATION_ADMIN',
  'SAFETY_ADMIN',
  'SUPPORT_ADMIN',
  'ADMIN',
]);

function requireCmsAdmin(req: Request, res: Response, actionLabel = 'CMS administration'): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: `Authentication required to access ${actionLabel}.`,
    });
    return false;
  }

  const verified = authService.verifySessionToken(authHeader.slice(7).trim());
  if (!verified) {
    res.status(401).json({
      success: false,
      error: 'Invalid or expired session token.',
    });
    return false;
  }

  if (!ALLOWED_CMS_ADMIN_ROLES.has(verified.role)) {
    res.status(403).json({
      success: false,
      error: `Access denied: ${actionLabel} requires administrator privileges.`,
    });
    return false;
  }

  return true;
}

function sendCmsError(res: Response, err: any, fallbackMessage: string) {
  return res.status(err?.statusCode || 400).json({
    success: false,
    error: err?.message || fallbackMessage,
  });
}

// ============================================================================
// PUBLIC READ & CONTACT SUBMISSION ROUTES
// ============================================================================

cmsRoutes.get('/api/cms/public', (_req: Request, res: Response) => {
  return res.json({
    success: true,
    ...cmsContentService.getPublicPayload(),
  });
});

cmsRoutes.post('/api/cms/contact', (req: Request, res: Response) => {
  try {
    const inquiry = cmsContentService.submitPublicInquiry(req.body || {});
    return res.status(201).json({
      success: true,
      inquiryId: inquiry.id,
      message: 'Message received. Our support team will reply via email or phone shortly.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not submit your inquiry.');
  }
});

cmsRoutes.post('/api/cms/refunds/request', (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    const verified =
      authHeader && authHeader.startsWith('Bearer ')
        ? authService.verifySessionToken(authHeader.slice(7).trim())
        : null;

    const ticket = cmsContentService.submitPublicRefundRequest({
      ...(req.body || {}),
      userId: verified?.sub || null,
    });

    return res.status(201).json({
      success: true,
      ticket: {
        ticketCode: ticket.ticketCode,
        transactionRef: ticket.transactionRef,
        category: ticket.category,
        paymentRail: ticket.paymentRail,
        amountKsh: ticket.amountKsh,
        status: ticket.status,
        adminNote: ticket.adminNote,
        createdAt: ticket.createdAt,
      },
      message: `Refund ticket ${ticket.ticketCode} submitted. Track status anytime using your ticket or payment reference.`,
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not submit your refund request.');
  }
});

cmsRoutes.get('/api/cms/refunds/track', (req: Request, res: Response) => {
  const rawCode = String(req.query.code || '').trim().toUpperCase();
  if (!rawCode) {
    return res.status(400).json({
      success: false,
      error: 'Provide a refund ticket number or payment reference.',
    });
  }

  const cmsMatch = cmsContentService.findRefundStatusByCode(rawCode);
  if (cmsMatch) {
    return res.json({
      success: true,
      found: true,
      record: cmsMatch,
    });
  }

  const financeMatch = financeRepository
    .getAllRefunds()
    .find(
      (r) =>
        r.refund_reference.toUpperCase() === rawCode ||
        r.original_transaction_ref.toUpperCase() === rawCode
    );

  if (financeMatch) {
    return res.json({
      success: true,
      found: true,
      record: {
        ticketCode: financeMatch.refund_reference,
        transactionRef: financeMatch.original_transaction_ref,
        category: 'ESCROW_FINANCE_REFUND',
        paymentRail: financeMatch.provider,
        amountKsh: financeMatch.amount,
        status: financeMatch.status === 'COMPLETED' ? 'SETTLED' : financeMatch.status,
        adminNote: financeMatch.reason,
        createdAt: financeMatch.created_at,
        updatedAt: financeMatch.settled_at || financeMatch.created_at,
      },
    });
  }

  return res.status(404).json({
    success: false,
    found: false,
    error: `No refund record found matching '${rawCode}'. Check your reference or submit a refund request below.`,
  });
});

// ============================================================================
// SUPER ADMIN / ADMIN CMS MANAGEMENT ROUTES
// ============================================================================

cmsRoutes.get('/api/admin/cms', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'CMS content manager')) return;
  return res.json({
    success: true,
    cms: cmsContentService.getAdminState(),
    publicSnapshot: cmsContentService.getPublicPayload(),
  });
});

cmsRoutes.patch('/api/admin/cms/pages/:pageKey/status', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'page visibility toggles')) return;
  try {
    const pageKey = String(req.params.pageKey || '').toLowerCase() as CmsPageKey;
    const enabled = Boolean(req.body?.enabled);
    const cms = cmsContentService.setPageEnabled(pageKey, enabled);
    return res.json({
      success: true,
      cms,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: `${pageKey.toUpperCase()} page ${enabled ? 'enabled' : 'disabled'}.`,
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update page visibility.');
  }
});

// Contact configuration, channels, FAQs & inquiries
cmsRoutes.put('/api/admin/cms/contact', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact page settings')) return;
  try {
    const contact = cmsContentService.updateContactConfig(req.body || {});
    return res.json({
      success: true,
      contact,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Contact page details updated.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update contact page.');
  }
});

cmsRoutes.post('/api/admin/cms/contact/channels', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact channels')) return;
  try {
    const contact = cmsContentService.addContactChannel(req.body || {});
    return res.status(201).json({
      success: true,
      contact,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Contact channel added.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not add contact channel.');
  }
});

cmsRoutes.patch('/api/admin/cms/contact/channels/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact channels')) return;
  try {
    const contact = cmsContentService.updateContactChannel(String(req.params.id), req.body || {});
    return res.json({
      success: true,
      contact,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Contact channel updated.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update contact channel.');
  }
});

cmsRoutes.delete('/api/admin/cms/contact/channels/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact channels')) return;
  try {
    const contact = cmsContentService.removeContactChannel(String(req.params.id));
    return res.json({
      success: true,
      contact,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Contact channel removed.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not remove contact channel.');
  }
});

cmsRoutes.post('/api/admin/cms/contact/faqs', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact FAQs')) return;
  try {
    const contact = cmsContentService.addContactFaq(req.body || {});
    return res.status(201).json({
      success: true,
      contact,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Contact FAQ added.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not add FAQ item.');
  }
});

cmsRoutes.patch('/api/admin/cms/contact/faqs/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact FAQs')) return;
  try {
    const contact = cmsContentService.updateContactFaq(String(req.params.id), req.body || {});
    return res.json({
      success: true,
      contact,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Contact FAQ updated.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update FAQ item.');
  }
});

cmsRoutes.delete('/api/admin/cms/contact/faqs/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact FAQs')) return;
  try {
    const contact = cmsContentService.removeContactFaq(String(req.params.id));
    return res.json({
      success: true,
      contact,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Contact FAQ removed.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not remove FAQ item.');
  }
});

cmsRoutes.patch('/api/admin/cms/inquiries/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact inquiries')) return;
  try {
    const status = String(req.body?.status || '').toUpperCase() as any;
    const inquiries = cmsContentService.updateInquiryStatus(String(req.params.id), status);
    return res.json({
      success: true,
      inquiries,
      message: `Inquiry marked ${status}.`,
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update inquiry status.');
  }
});

cmsRoutes.delete('/api/admin/cms/inquiries/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'contact inquiries')) return;
  try {
    const inquiries = cmsContentService.deleteInquiry(String(req.params.id));
    return res.json({
      success: true,
      inquiries,
      message: 'Inquiry deleted.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not delete inquiry.');
  }
});

// Blog page header & articles
cmsRoutes.put('/api/admin/cms/blog', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'blog settings')) return;
  try {
    const blog = cmsContentService.updateBlogConfig(req.body || {});
    return res.json({
      success: true,
      blog,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Blog settings updated.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update blog settings.');
  }
});

cmsRoutes.post('/api/admin/cms/blog/posts', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'blog articles')) return;
  try {
    const blog = cmsContentService.addBlogPost(req.body || {});
    return res.status(201).json({
      success: true,
      blog,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Blog post published.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not publish blog post.');
  }
});

cmsRoutes.patch('/api/admin/cms/blog/posts/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'blog articles')) return;
  try {
    const blog = cmsContentService.updateBlogPost(String(req.params.id), req.body || {});
    return res.json({
      success: true,
      blog,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Blog post updated.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update blog post.');
  }
});

cmsRoutes.delete('/api/admin/cms/blog/posts/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'blog articles')) return;
  try {
    const blog = cmsContentService.removeBlogPost(String(req.params.id));
    return res.json({
      success: true,
      blog,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Blog post removed.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not remove blog post.');
  }
});

// Terms & Conditions and Privacy Policy documents & sections
cmsRoutes.put('/api/admin/cms/legal/:docType', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'legal document settings')) return;
  try {
    const docType = String(req.params.docType || '').toLowerCase() as 'terms' | 'privacy';
    const doc = cmsContentService.updateLegalMeta(docType, req.body || {});
    return res.json({
      success: true,
      docType,
      document: doc,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: `${docType === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'} details saved.`,
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update legal document.');
  }
});

cmsRoutes.post('/api/admin/cms/legal/:docType/sections', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'legal document sections')) return;
  try {
    const docType = String(req.params.docType || '').toLowerCase() as 'terms' | 'privacy';
    const doc = cmsContentService.addLegalSection(docType, req.body || {});
    return res.status(201).json({
      success: true,
      docType,
      document: doc,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Section added.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not add section.');
  }
});

cmsRoutes.patch('/api/admin/cms/legal/:docType/sections/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'legal document sections')) return;
  try {
    const docType = String(req.params.docType || '').toLowerCase() as 'terms' | 'privacy';
    const doc = cmsContentService.updateLegalSection(
      docType,
      String(req.params.id),
      req.body || {}
    );
    return res.json({
      success: true,
      docType,
      document: doc,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Section updated.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update section.');
  }
});

cmsRoutes.delete('/api/admin/cms/legal/:docType/sections/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'legal document sections')) return;
  try {
    const docType = String(req.params.docType || '').toLowerCase() as 'terms' | 'privacy';
    const doc = cmsContentService.removeLegalSection(docType, String(req.params.id));
    return res.json({
      success: true,
      docType,
      document: doc,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Section removed.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not remove section.');
  }
});

// Refund Policy configuration & customer refund requests queue
cmsRoutes.put('/api/admin/cms/refunds', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'refund policy settings')) return;
  try {
    const refunds = cmsContentService.updateRefundMeta(req.body || {});
    return res.json({
      success: true,
      refunds,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Refund policy details saved.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update refund policy.');
  }
});

cmsRoutes.post('/api/admin/cms/refunds/sections', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'refund policy sections')) return;
  try {
    const refunds = cmsContentService.addRefundSection(req.body || {});
    return res.status(201).json({
      success: true,
      refunds,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Refund policy section added.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not add refund policy section.');
  }
});

cmsRoutes.patch('/api/admin/cms/refunds/sections/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'refund policy sections')) return;
  try {
    const refunds = cmsContentService.updateRefundSection(String(req.params.id), req.body || {});
    return res.json({
      success: true,
      refunds,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Refund policy section updated.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update refund policy section.');
  }
});

cmsRoutes.delete('/api/admin/cms/refunds/sections/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'refund policy sections')) return;
  try {
    const refunds = cmsContentService.removeRefundSection(String(req.params.id));
    return res.json({
      success: true,
      refunds,
      publicSnapshot: cmsContentService.getPublicPayload(),
      message: 'Refund policy section removed.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not remove refund policy section.');
  }
});

cmsRoutes.patch('/api/admin/cms/refund-requests/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'refund requests queue')) return;
  try {
    const status = String(req.body?.status || '').toUpperCase() as RefundRequestStatus;
    const refundRequests = cmsContentService.updateRefundRequestStatus(
      String(req.params.id),
      status,
      req.body?.adminNote
    );
    return res.json({
      success: true,
      refundRequests,
      message: `Refund request marked ${status}.`,
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not update refund request status.');
  }
});

cmsRoutes.delete('/api/admin/cms/refund-requests/:id', (req: Request, res: Response) => {
  if (!requireCmsAdmin(req, res, 'refund requests queue')) return;
  try {
    const refundRequests = cmsContentService.deleteRefundRequest(String(req.params.id));
    return res.json({
      success: true,
      refundRequests,
      message: 'Refund request removed.',
    });
  } catch (err: any) {
    return sendCmsError(res, err, 'Could not remove refund request.');
  }
});
