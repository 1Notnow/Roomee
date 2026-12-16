import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  Percent,
  ShieldCheck,
  BookOpen,
  Plus,
  Edit3,
  Power,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  RefreshCw,
  X,
  Lock,
  History,
  UserCheck,
} from 'lucide-react';
import { authFetch } from '../../../services/authClient.ts';

interface AdminPaymentRoutingViewProps {
  onToast: (msg: string) => void;
}

type SubView = 'routing' | 'commissions' | 'beneficiaries' | 'ledger';

const JSON_HEADERS = {
  'Content-Type': 'application/json',
};

export const AdminPaymentRoutingView: React.FC<AdminPaymentRoutingViewProps> = ({ onToast }) => {
  const [subView, setSubView] = useState<SubView>('routing');
  const [loading, setLoading] = useState(true);
  const [routingRules, setRoutingRules] = useState<any[]>([]);
  const [commissionRules, setCommissionRules] = useState<any[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<any[]>([]);
  const [auditHistory, setAuditHistory] = useState<any[]>([]);
  const [ledgerSummary, setLedgerSummary] = useState<any | null>(null);

  // Modals
  const [editingRoute, setEditingRoute] = useState<any | null>(null);
  const [routeReason, setRouteReason] = useState('Approved finance routing policy adjustment');
  const [editingRule, setEditingRule] = useState<any | null>(null);
  const [creatingRule, setCreatingRule] = useState<boolean>(false);
  const [ruleForm, setRuleForm] = useState<any>({
    category: 'RENT',
    ruleName: '',
    calculationMethod: 'PERCENTAGE',
    percentage: 2.5,
    flatFee: 0,
    minCommission: '',
    maxCommission: '',
    currency: 'KES',
    commissionPayer: 'BENEFICIARY',
    beneficiaryType: 'LANDLORD',
    settlementMethod: 'COLLECTION_AND_PAYOUT',
    effectiveStartDate: '2026-01-01',
    effectiveEndDate: '',
    propertyType: '',
    agencyId: '',
    hostId: '',
    description: '',
    reason: 'Finance committee pricing update',
  });

  // Register/Update Beneficiary Modal
  const [showBeneficiaryModal, setShowBeneficiaryModal] = useState(false);
  const [benForm, setBenForm] = useState({
    beneficiaryId: 'landlord_peter',
    beneficiaryName: 'Peter Mwangi (Sunrise Properties Ltd)',
    beneficiaryType: 'LANDLORD',
    payoutAccount: 'PAYBILL-542542-ACC-SUNRISE01',
    payoutChannel: 'MPESA_PAYBILL',
    propertyId: 'prop_sunrise',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [routingRes, commRes, benRes, ledgerRes] = await Promise.all([
        authFetch('/api/admin/payment-routing').then((r) => r.json()),
        authFetch('/api/admin/commissions').then((r) => r.json()),
        authFetch('/api/admin/beneficiaries').then((r) => r.json()),
        authFetch('/api/finance/ledger/summary?limit=60').then((r) => r.json()),
      ]);
      if (routingRes.success) setRoutingRules(routingRes.routingRules || []);
      if (commRes.success) {
        setCommissionRules(commRes.rules || []);
        setAuditHistory(commRes.auditHistory || []);
      }
      if (benRes.success) setBeneficiaries(benRes.beneficiaries || []);
      if (ledgerRes.success) setLedgerSummary(ledgerRes.ledger || null);
    } catch (err: any) {
      onToast(`Failed to load routing control center: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleRoutingRule = async (rule: any) => {
    try {
      const res = await authFetch(`/api/admin/payment-routing/${rule.id}`, {
        method: 'PATCH',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          isActive: !rule.isActive,
          reason: `${!rule.isActive ? 'Enabled' : 'Disabled'} ${rule.label} routing rule`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast(`Routing rule "${rule.label}" ${!rule.isActive ? 'enabled' : 'disabled'}.`);
        loadData();
      } else {
        onToast(data.error || 'Failed to toggle routing rule.');
      }
    } catch (err: any) {
      onToast(err.message);
    }
  };

  const handleSaveRoutingRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoute) return;
    try {
      const res = await authFetch('/api/admin/payment-routing', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          ...editingRoute,
          reason: routeReason || 'Updated routing rule',
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast(`Saved payment routing rule for ${editingRoute.transactionType}.`);
        setEditingRoute(null);
        loadData();
      } else {
        onToast(data.error || 'Failed to save routing rule.');
      }
    } catch (err: any) {
      onToast(err.message);
    }
  };

  const openEditCommissionRule = (rule: any) => {
    setEditingRule(rule);
    setCreatingRule(false);
    setRuleForm({
      ruleId: rule.id,
      category: rule.category,
      ruleName: rule.ruleName,
      calculationMethod: rule.calculationMethod,
      percentage: rule.percentage,
      flatFee: rule.flatFee,
      minCommission: rule.minCommission ?? '',
      maxCommission: rule.maxCommission ?? '',
      currency: rule.currency || 'KES',
      commissionPayer: rule.commissionPayer || 'BENEFICIARY',
      beneficiaryType: rule.beneficiaryType || 'LANDLORD',
      settlementMethod: rule.settlementMethod || 'COLLECTION_AND_PAYOUT',
      effectiveStartDate: (rule.effectiveStartDate || '').slice(0, 10),
      effectiveEndDate: rule.effectiveEndDate ? String(rule.effectiveEndDate).slice(0, 10) : '',
      propertyType: rule.propertyType || '',
      agencyId: rule.agencyId || '',
      hostId: rule.hostId || '',
      isActive: rule.isActive,
      description: rule.description || '',
      reason: 'Finance Admin policy adjustment',
    });
  };

  const openCreateCommissionRule = () => {
    setEditingRule(null);
    setCreatingRule(true);
    setRuleForm({
      category: 'RENT',
      ruleName: '',
      calculationMethod: 'PERCENTAGE',
      percentage: 2.5,
      flatFee: 0,
      minCommission: '',
      maxCommission: '',
      currency: 'KES',
      commissionPayer: 'BENEFICIARY',
      beneficiaryType: 'LANDLORD',
      settlementMethod: 'COLLECTION_AND_PAYOUT',
      effectiveStartDate: new Date().toISOString().slice(0, 10),
      effectiveEndDate: '',
      propertyType: '',
      agencyId: '',
      hostId: '',
      isActive: true,
      description: '',
      reason: 'New scoped commission rule created',
    });
  };

  const handleSaveCommissionRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...ruleForm,
        percentage: Number(ruleForm.percentage || 0),
        flatFee: Number(ruleForm.flatFee || 0),
        minCommission: ruleForm.minCommission === '' ? null : Number(ruleForm.minCommission),
        maxCommission: ruleForm.maxCommission === '' ? null : Number(ruleForm.maxCommission),
        effectiveStartDate: ruleForm.effectiveStartDate
          ? new Date(`${ruleForm.effectiveStartDate}T00:00:00.000Z`).toISOString()
          : undefined,
        effectiveEndDate: ruleForm.effectiveEndDate
          ? new Date(`${ruleForm.effectiveEndDate}T23:59:59.000Z`).toISOString()
          : null,
        propertyType: ruleForm.propertyType || undefined,
        agencyId: ruleForm.agencyId || undefined,
        hostId: ruleForm.hostId || undefined,
      };
      const endpoint = creatingRule ? '/api/admin/commissions/rules' : '/api/admin/commissions';
      const res = await authFetch(endpoint, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        onToast(
          creatingRule
            ? `Created rule "${data.rule.ruleName}" (v1).`
            : `Updated rule "${data.rule.ruleName}" to v${data.rule.version}. Historical transactions remain unchanged.`
        );
        setEditingRule(null);
        setCreatingRule(false);
        loadData();
      } else {
        onToast(data.error || 'Commission rule update failed.');
      }
    } catch (err: any) {
      onToast(err.message);
    }
  };

  const handleVerifyBeneficiary = async (beneficiaryId: string, status: 'VERIFIED' | 'REJECTED' | 'REVERIFICATION_REQUIRED') => {
    try {
      const res = await authFetch(`/api/admin/beneficiaries/${beneficiaryId}/verify`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          verificationStatus: status,
          notes: `Finance Admin marked account ${status}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast(`Beneficiary ${data.beneficiary.beneficiaryName} is now ${status}.`);
        loadData();
      } else {
        onToast(data.error || 'Verification update failed.');
      }
    } catch (err: any) {
      onToast(err.message);
    }
  };

  const handleSaveBeneficiaryAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/beneficiaries', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(benForm),
      });
      const data = await res.json();
      if (data.success) {
        onToast(
          `Saved account for ${data.beneficiary.beneficiaryName}. Status: ${data.beneficiary.verificationStatus}`
        );
        setShowBeneficiaryModal(false);
        loadData();
      } else {
        onToast(data.error || 'Failed to update beneficiary.');
      }
    } catch (err: any) {
      onToast(err.message);
    }
  };

  return (
    <div className="space-y-5 font-sans">
      {/* Control Center Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] p-5 sm:p-6 text-white shadow-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-semibold text-white">
              Multi-Beneficiary Payment Routing &amp; Commission Engine
            </h2>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#14B8A6]/15 text-[#14B8A6] border border-[#14B8A6]/30">
              FINANCE_ADMIN
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Configure payment recipients, commission tiers, beneficiary verification gates, and inspect double-entry ledger balance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {ledgerSummary && (
            <div
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 ${
                ledgerSummary.isBalanced
                  ? 'bg-[#16A34A]/15 border-[#16A34A]/40 text-emerald-300'
                  : 'bg-[#DC2626]/15 border-[#DC2626]/40 text-rose-300'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Ledger: {ledgerSummary.isBalanced ? 'DR = CR Balanced' : 'Imbalance'}</span>
            </div>
          )}
          <button
            type="button"
            onClick={loadData}
            className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'routing', label: 'Payment Routing Rules', icon: GitBranch, count: routingRules.length },
          { id: 'commissions', label: 'Commission Engine', icon: Percent, count: commissionRules.length },
          { id: 'beneficiaries', label: 'Beneficiary Verification', icon: UserCheck, count: beneficiaries.length },
          { id: 'ledger', label: 'Double-Entry Ledger & Audit', icon: BookOpen, count: ledgerSummary?.entryCount },
        ].map((item) => {
          const Icon = item.icon;
          const active = subView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubView(item.id as SubView)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'roomee-glass-panel text-slate-600 dark:text-slate-300 hover:bg-slate-50/80 dark:hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.count !== undefined && (
                <span className={`text-[11px] px-1.5 rounded-full tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300'}`}>
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ============================================================ */}
      {/* 1. PAYMENT ROUTING RULES TABLE                               */}
      {/* ============================================================ */}
      {subView === 'routing' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Every payment explicitly resolves a verified beneficiary and settlement rule on the backend.
            </span>
            <button
              type="button"
              onClick={() =>
                setEditingRoute({
                  transactionType: 'RENT',
                  label: 'New Routing Rule',
                  payerRole: 'TENANT',
                  beneficiaryId: 'landlord_peter',
                  beneficiaryName: 'Verified Landlord / Property Owner',
                  beneficiaryType: 'LANDLORD',
                  preferredProvider: 'mpesa',
                  commissionRuleId: commissionRules[0]?.id || 'rule_rent_default',
                  settlementMethod: 'COLLECTION_AND_PAYOUT',
                  isActive: true,
                })
              }
              className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Routing Rule</span>
            </button>
          </div>

          <div className="roomee-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Transaction Type</th>
                    <th className="py-3 px-4">Payer</th>
                    <th className="py-3 px-4">Beneficiary</th>
                    <th className="py-3 px-4">Beneficiary Type</th>
                    <th className="py-3 px-4">Payment Provider</th>
                    <th className="py-3 px-4">Commission Rule</th>
                    <th className="py-3 px-4">Settlement Method</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                  {routingRules.map((rt) => {
                    const comm = commissionRules.find((c) => c.id === rt.commissionRuleId);
                    return (
                      <tr key={rt.id} className="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{rt.label}</div>
                          <div className="text-[11px] font-mono text-slate-400">{rt.transactionType}</div>
                        </td>
                        <td className="py-3 px-4 font-medium">{rt.payerRole}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{rt.beneficiaryName}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] border border-teal-200/60 dark:border-[#14B8A6]/30">
                            {rt.beneficiaryType}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] uppercase">{rt.preferredProvider}</td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {comm ? comm.ruleName : rt.commissionRuleId}
                          </div>
                          {comm && (
                            <div className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                              {comm.calculationMethod} {comm.calculationMethod === 'EXEMPT' ? '(0%)' : `${comm.percentage}%`}
                              {comm.flatFee > 0 ? ` + KSh ${comm.flatFee}` : ''}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px]">{rt.settlementMethod}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              rt.isActive
                                ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/50'
                                : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                            }`}
                          >
                            {rt.isActive ? 'ACTIVE' : 'DISABLED'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingRoute({ ...rt })}
                            className="px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 transition-colors"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleRoutingRule(rt)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 transition-colors"
                          >
                            <Power className="w-3 h-3" />
                            <span>{rt.isActive ? 'Disable' : 'Enable'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 2. COMMISSION ENGINE RULES                                   */}
      {/* ============================================================ */}
      {subView === 'commissions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-[#F59E0B]" />
              <span>
                Updating a commission rule increments its version and applies only to future transactions. Historical transactions remain immutable.
              </span>
            </div>
            <button
              type="button"
              onClick={openCreateCommissionRule}
              className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Custom Rule</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {commissionRules.map((rule) => (
              <div
                key={rule.id}
                className="roomee-glass-card p-4 rounded-2xl space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono font-semibold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                        {rule.category} · v{rule.version}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {rule.ruleName}
                      </h4>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                        rule.isActive
                          ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/50'
                          : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                      }`}
                    >
                      {rule.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Method:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{rule.calculationMethod}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Rate / Fixed:</span>
                      <span className="font-semibold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                        {rule.calculationMethod === 'EXEMPT'
                          ? 'Exempt (0%)'
                          : `${rule.percentage}%${rule.flatFee > 0 ? ` + ${rule.currency} ${rule.flatFee}` : ''}`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Payer / Beneficiary:</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {rule.commissionPayer} → {rule.beneficiaryType}
                      </span>
                    </div>
                    {(rule.minCommission != null || rule.maxCommission != null) && (
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Min / Max Cap:</span>
                        <span className="tabular-nums text-slate-700 dark:text-slate-300">
                          {rule.minCommission ?? '0'} – {rule.maxCommission ?? '∞'} {rule.currency}
                        </span>
                      </div>
                    )}
                    {(rule.propertyType || rule.agencyId || rule.hostId) && (
                      <div className="flex justify-between text-[#0F766E] dark:text-[#14B8A6]">
                        <span>Scoped Override:</span>
                        <span className="font-mono">
                          {rule.agencyId || rule.hostId || rule.propertyType}
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {rule.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                  <span>Updated {new Date(rule.updatedAt).toLocaleDateString()}</span>
                  <button
                    type="button"
                    onClick={() => openEditCommissionRule(rule)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 font-semibold cursor-pointer transition-colors"
                  >
                    Configure Rule
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 3. BENEFICIARY VERIFICATION REGISTRY                         */}
      {/* ============================================================ */}
      {subView === 'beneficiaries' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Rent, security deposits, property sales, and agency settlements are blocked if beneficiary status is not VERIFIED. Modifying payout details automatically triggers REVERIFICATION_REQUIRED.
            </span>
            <button
              type="button"
              onClick={() => setShowBeneficiaryModal(true)}
              className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register / Update Account</span>
            </button>
          </div>

          <div className="roomee-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Beneficiary</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Payout Channel &amp; Account</th>
                    <th className="py-3 px-4">Checks (ID / Ownership / Account)</th>
                    <th className="py-3 px-4">Verification Status</th>
                    <th className="py-3 px-4 text-right">Admin Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                  {beneficiaries.map((b) => (
                    <tr key={b.beneficiaryId} className="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{b.beneficiaryName}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {b.beneficiaryId}{b.propertyTitle ? ` · ${b.propertyTitle}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 font-mono text-[11px] font-semibold">
                          {b.beneficiaryType}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-slate-900 dark:text-slate-100">{b.payoutAccount}</div>
                        <div className="text-[11px] text-slate-400">{b.payoutChannel}</div>
                      </td>
                      <td className="py-3 px-4 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className={b.identityVerified ? 'text-[#16A34A]' : 'text-[#F59E0B]'}>
                            {b.identityVerified ? '✓ ID' : '○ ID'}
                          </span>
                          <span className={b.ownershipAuthorityVerified ? 'text-[#16A34A]' : 'text-[#F59E0B]'}>
                            {b.ownershipAuthorityVerified ? '✓ Authority' : '○ Authority'}
                          </span>
                          <span className={b.payoutAccountVerified ? 'text-[#16A34A]' : 'text-[#F59E0B]'}>
                            {b.payoutAccountVerified ? '✓ Account' : '○ Account'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            b.verificationStatus === 'VERIFIED'
                              ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/50'
                              : b.verificationStatus === 'REVERIFICATION_REQUIRED'
                              ? 'bg-amber-50 text-[#F59E0B] border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/50'
                              : b.verificationStatus === 'REJECTED'
                              ? 'bg-rose-50 text-[#DC2626] border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/50'
                              : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                          }`}
                        >
                          {b.verificationStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        {b.verificationStatus !== 'VERIFIED' && (
                          <button
                            type="button"
                            onClick={() => handleVerifyBeneficiary(b.beneficiaryId, 'VERIFIED')}
                            className="px-2.5 py-1 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            Approve &amp; Verify
                          </button>
                        )}
                        {b.beneficiaryType !== 'PLATFORM' && b.verificationStatus !== 'REJECTED' && (
                          <button
                            type="button"
                            onClick={() => handleVerifyBeneficiary(b.beneficiaryId, 'REJECTED')}
                            className="px-2.5 py-1 rounded-lg border border-rose-200/80 dark:border-rose-800/50 text-[#DC2626] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            Reject
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 4. DOUBLE-ENTRY FINANCIAL LEDGER & AUDIT TRAIL               */}
      {/* ============================================================ */}
      {subView === 'ledger' && ledgerSummary && (
        <div className="space-y-5">
          {/* Trial Balance Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="roomee-glass-card p-4 rounded-2xl">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Ledger Debits (KES Eq.)</span>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                KSh {Number(ledgerSummary.totalDebits).toLocaleString()}
              </div>
            </div>
            <div className="roomee-glass-card p-4 rounded-2xl">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Ledger Credits (KES Eq.)</span>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                KSh {Number(ledgerSummary.totalCredits).toLocaleString()}
              </div>
            </div>
            <div className="roomee-glass-card p-4 rounded-2xl border-emerald-300/70 dark:border-emerald-700/50">
              <span className="text-xs font-medium text-[#16A34A] dark:text-emerald-400">Trial Balance Proof</span>
              <div className="text-xl font-bold text-[#16A34A] dark:text-emerald-300 mt-1">
                {ledgerSummary.isBalanced ? 'Balanced (DR === CR)' : 'Variance Detected'}
              </div>
            </div>
          </div>

          {/* Separated Ledger Accounts Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(ledgerSummary.accounts || {}).map(([key, acct]: [string, any]) => (
              <div
                key={key}
                className="roomee-glass-card p-3.5 rounded-2xl space-y-1 text-xs"
              >
                <div className="font-semibold text-slate-900 dark:text-slate-100">{acct.label}</div>
                <div className="text-[11px] font-mono text-slate-400">{key}</div>
                <div className="flex justify-between pt-1 text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>DR: KSh {Number(acct.debits).toLocaleString()}</span>
                  <span>CR: KSh {Number(acct.credits).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Balanced Journal Entries */}
          <div className="roomee-glass-panel rounded-3xl overflow-hidden">
            <div className="p-4 border-b border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Double-Entry Journal Postings ({ledgerSummary.entryCount} entries)
              </h4>
              <span className="text-xs text-slate-500 dark:text-slate-400">Traceable to transaction &amp; payout IDs</span>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full min-w-[720px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Reference</th>
                    <th className="py-2.5 px-4">Account</th>
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4 text-right">Debit</th>
                    <th className="py-2.5 px-4 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                  {(ledgerSummary.postings || []).slice(0, 30).map((p: any) => (
                    <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors">
                      <td className="py-2 px-4 font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100">{p.reference}</td>
                      <td className="py-2 px-4">
                        <div className="font-medium">{p.account_name}</div>
                        <div className="text-[11px] font-mono text-slate-400">{p.account_code}</div>
                      </td>
                      <td className="py-2 px-4 text-slate-600 dark:text-slate-400">{p.description}</td>
                      <td className="py-2 px-4 text-right tabular-nums">
                        {p.debit > 0 ? `${p.currency} ${p.debit.toLocaleString()}` : '—'}
                      </td>
                      <td className="py-2 px-4 text-right tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                        {p.credit > 0 ? `${p.currency} ${p.credit.toLocaleString()}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Configuration Audit Trail */}
          {auditHistory.length > 0 && (
            <div className="roomee-glass-panel p-4 rounded-3xl space-y-2.5">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <History className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>Commission, Routing &amp; Verification Audit Log</span>
              </h4>
              <div className="divide-y divide-slate-200/60 dark:divide-white/10 text-xs">
                {auditHistory.slice(0, 12).map((ev) => (
                  <div key={ev.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{ev.action}</span> ·{' '}
                      <span className="font-mono text-[#0F766E] dark:text-[#14B8A6]">{ev.category}</span>
                      <p className="text-slate-500 dark:text-slate-400">{ev.reason}</p>
                    </div>
                    <span className="text-[11px] tabular-nums text-slate-400 shrink-0">
                      by {ev.updatedBy} · {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: EDIT / CREATE ROUTING RULE                            */}
      {/* ============================================================ */}
      {editingRoute && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveRoutingRule}
            className="w-full max-w-lg roomee-glass-modal rounded-3xl p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Configure Payment Beneficiary Routing
              </h3>
              <button type="button" onClick={() => setEditingRoute(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Transaction Type</label>
                <input
                  type="text"
                  required
                  value={editingRoute.transactionType}
                  onChange={(e) => setEditingRoute({ ...editingRoute, transactionType: e.target.value.toUpperCase() })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Rule Label</label>
                <input
                  type="text"
                  required
                  value={editingRoute.label}
                  onChange={(e) => setEditingRoute({ ...editingRoute, label: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Beneficiary Type</label>
                <select
                  value={editingRoute.beneficiaryType}
                  onChange={(e) => setEditingRoute({ ...editingRoute, beneficiaryType: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                >
                  <option value="LANDLORD">LANDLORD</option>
                  <option value="HOST">HOST</option>
                  <option value="HUNTER">HUNTER</option>
                  <option value="AGENCY">AGENCY</option>
                  <option value="PLATFORM">PLATFORM</option>
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Default Beneficiary Name</label>
                <input
                  type="text"
                  required
                  value={editingRoute.beneficiaryName}
                  onChange={(e) => setEditingRoute({ ...editingRoute, beneficiaryName: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Payment Provider</label>
                <select
                  value={editingRoute.preferredProvider}
                  onChange={(e) => setEditingRoute({ ...editingRoute, preferredProvider: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                >
                  <option value="mpesa">M-Pesa Daraja</option>
                  <option value="paystack">Paystack</option>
                  <option value="dpopay">DPO Pay</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Settlement Method</label>
                <select
                  value={editingRoute.settlementMethod}
                  onChange={(e) => setEditingRoute({ ...editingRoute, settlementMethod: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                >
                  <option value="COLLECTION_AND_PAYOUT">COLLECTION_AND_PAYOUT</option>
                  <option value="DIRECT_SPLIT">DIRECT_SPLIT</option>
                  <option value="ESCROW_HOLD">ESCROW_HOLD</option>
                  <option value="ORIGINAL_RAIL_REVERSAL">ORIGINAL_RAIL_REVERSAL</option>
                  <option value="PLATFORM_DIRECT">PLATFORM_DIRECT</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Linked Commission Rule</label>
                <select
                  value={editingRoute.commissionRuleId}
                  onChange={(e) => setEditingRoute({ ...editingRoute, commissionRuleId: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                >
                  {commissionRules.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.ruleName} ({c.calculationMethod} - {c.percentage}%)
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Audit Reason</label>
                <input
                  type="text"
                  required
                  value={routeReason}
                  onChange={(e) => setRouteReason(e.target.value)}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold cursor-pointer transition-colors"
              >
                Confirm &amp; Save Routing Rule
              </button>
              <button
                type="button"
                onClick={() => setEditingRoute(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: CREATE / EDIT COMMISSION RULE                         */}
      {/* ============================================================ */}
      {(editingRule || creatingRule) && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveCommissionRule}
            className="w-full max-w-lg roomee-glass-modal rounded-3xl p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {creatingRule ? 'Create Custom Commission Rule' : `Edit Rule: ${editingRule.ruleName} (v${editingRule.version})`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingRule(null);
                  setCreatingRule(false);
                }}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Rule Name</label>
                <input
                  type="text"
                  required
                  value={ruleForm.ruleName}
                  onChange={(e) => setRuleForm({ ...ruleForm, ruleName: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Transaction Category</label>
                <select
                  value={ruleForm.category}
                  onChange={(e) => setRuleForm({ ...ruleForm, category: e.target.value })}
                  disabled={!creatingRule}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                >
                  {[
                    'RESERVATION',
                    'VIEWING_FEE',
                    'HOST_EARNINGS',
                    'RENT',
                    'DEPOSIT',
                    'PROPERTY_SALE',
                    'AGENCY_SERVICE',
                    'FEATURED_LISTING',
                    'PLATFORM_SERVICE',
                    'REFUND',
                    'REIMBURSEMENT',
                  ].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Calculation Method</label>
                <select
                  value={ruleForm.calculationMethod}
                  onChange={(e) => setRuleForm({ ...ruleForm, calculationMethod: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                >
                  <option value="PERCENTAGE">PERCENTAGE</option>
                  <option value="FIXED">FIXED</option>
                  <option value="PERCENTAGE_PLUS_FIXED">PERCENTAGE_PLUS_FIXED</option>
                  <option value="TIERED">TIERED</option>
                  <option value="EXEMPT">EXEMPT</option>
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Commission Payer</label>
                <select
                  value={ruleForm.commissionPayer}
                  onChange={(e) => setRuleForm({ ...ruleForm, commissionPayer: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                >
                  <option value="BENEFICIARY">BENEFICIARY</option>
                  <option value="PAYER">PAYER</option>
                  <option value="SPLIT">SPLIT</option>
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Percentage Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  disabled={ruleForm.calculationMethod === 'EXEMPT' || ruleForm.calculationMethod === 'FIXED'}
                  value={ruleForm.percentage}
                  onChange={(e) => setRuleForm({ ...ruleForm, percentage: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input tabular-nums"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Fixed Amount ({ruleForm.currency})</label>
                <input
                  type="number"
                  min={0}
                  disabled={ruleForm.calculationMethod === 'EXEMPT' || ruleForm.calculationMethod === 'PERCENTAGE'}
                  value={ruleForm.flatFee}
                  onChange={(e) => setRuleForm({ ...ruleForm, flatFee: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input tabular-nums"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Min Commission</label>
                <input
                  type="number"
                  placeholder="Optional"
                  value={ruleForm.minCommission}
                  onChange={(e) => setRuleForm({ ...ruleForm, minCommission: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input tabular-nums"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Max Commission</label>
                <input
                  type="number"
                  placeholder="Optional"
                  value={ruleForm.maxCommission}
                  onChange={(e) => setRuleForm({ ...ruleForm, maxCommission: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input tabular-nums"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Scoped Property Type (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. VILLA or COMMERCIAL"
                  value={ruleForm.propertyType}
                  onChange={(e) => setRuleForm({ ...ruleForm, propertyType: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Scoped Agency / Host ID (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. agt_sarah_prime"
                  value={ruleForm.agencyId}
                  onChange={(e) => setRuleForm({ ...ruleForm, agencyId: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Audit Change Reason</label>
                <input
                  type="text"
                  required
                  value={ruleForm.reason}
                  onChange={(e) => setRuleForm({ ...ruleForm, reason: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold cursor-pointer transition-colors"
              >
                {creatingRule ? 'Confirm & Create Rule' : 'Confirm & Increment Version'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingRule(null);
                  setCreatingRule(false);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: REGISTER / UPDATE BENEFICIARY ACCOUNT                 */}
      {/* ============================================================ */}
      {showBeneficiaryModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveBeneficiaryAccount}
            className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Register / Modify Beneficiary Payout Account
              </h3>
              <button type="button" onClick={() => setShowBeneficiaryModal(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/50 text-[11px] text-amber-800 dark:text-amber-300">
              Security rule: Changing the payout account for an existing verified beneficiary resets status to REVERIFICATION_REQUIRED until re-approved.
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Beneficiary ID</label>
                <input
                  type="text"
                  required
                  value={benForm.beneficiaryId}
                  onChange={(e) => setBenForm({ ...benForm, beneficiaryId: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input font-mono"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Beneficiary Legal Name</label>
                <input
                  type="text"
                  required
                  value={benForm.beneficiaryName}
                  onChange={(e) => setBenForm({ ...benForm, beneficiaryName: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Beneficiary Type</label>
                  <select
                    value={benForm.beneficiaryType}
                    onChange={(e) => setBenForm({ ...benForm, beneficiaryType: e.target.value })}
                    className="w-full p-2.5 rounded-xl roomee-glass-input"
                  >
                    <option value="LANDLORD">LANDLORD</option>
                    <option value="HOST">HOST</option>
                    <option value="AGENCY">AGENCY</option>
                    <option value="HUNTER">HUNTER</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Payout Channel</label>
                  <select
                    value={benForm.payoutChannel}
                    onChange={(e) => setBenForm({ ...benForm, payoutChannel: e.target.value })}
                    className="w-full p-2.5 rounded-xl roomee-glass-input"
                  >
                    <option value="MPESA_PAYBILL">MPESA_PAYBILL</option>
                    <option value="MPESA_TILL">MPESA_TILL</option>
                    <option value="MPESA_B2C">MPESA_B2C</option>
                    <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Payout Account / Phone / IBAN</label>
                <input
                  type="text"
                  required
                  value={benForm.payoutAccount}
                  onChange={(e) => setBenForm({ ...benForm, payoutAccount: e.target.value })}
                  className="w-full p-2.5 rounded-xl roomee-glass-input font-mono"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold cursor-pointer transition-colors"
              >
                Save Beneficiary Account
              </button>
              <button
                type="button"
                onClick={() => setShowBeneficiaryModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
