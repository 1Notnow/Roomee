import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  X,
  CheckCircle2,
  ShieldCheck,
  PenTool,
  Send,
  Save,
  Building,
  User,
  Calendar,
  Plus,
  Trash2,
  AlertCircle,
  Lock,
  Sparkles,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { ElectronicSignaturePad, SignaturePayload } from './ElectronicSignaturePad.tsx';

interface StandardizedTemplate {
  id: 'STANDARD_12_MONTH' | 'FURNISHED_MONTHLY' | 'CO_LIVING_SUITE';
  name: string;
  subtitle: string;
  defaultDurationMonths: number;
  noticePeriodDays: number;
  defaultPaymentTerms: string;
  defaultConditions: string[];
}

interface PrefillProperty {
  id: string;
  title: string;
  unitId: string;
  address: string;
  neighborhood: string;
  city: string;
  propertyType: string;
  rentMonthly: number;
  depositAmount: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  amenities: string[];
  landlordId: string;
  landlordName: string;
}

interface PrefillTenant {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  idNumber: string;
  role: string;
}

interface LandlordProfile {
  id: string;
  fullName: string;
  entityName: string;
  email: string;
  phone: string;
  idNumber: string;
}

interface StandardLeaseGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (lease: any, message: string) => void;
  onError?: (errMsg: string) => void;
}

function addMonthsToDateStr(startDateStr: string, months: number): string {
  const base = Date.parse(`${startDateStr.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(base)) return '2027-11-30';
  const dt = new Date(base);
  dt.setUTCMonth(dt.getUTCMonth() + months);
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

const PRESET_COVENANTS = [
  'Quiet hours strictly observed between 10:00 PM and 6:00 AM.',
  'No unauthorized subletting or short-stay hosting without prior written landlord consent.',
  'Dedicated parking slot allocated exclusively to registered tenant.',
  'Tenant responsible for individual metered utilities (KPLC token & metered water).',
  'Routine semi-annual property maintenance inspection with 48 hours advance notice.',
  'Domestic pets permitted upon registration and inspection with caretaker.',
];

export const StandardLeaseGeneratorModal: React.FC<StandardLeaseGeneratorModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onError,
}) => {
  const [isLoadingSources, setIsLoadingSources] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [templates, setTemplates] = useState<StandardizedTemplate[]>([]);
  const [properties, setProperties] = useState<PrefillProperty[]>([]);
  const [tenants, setTenants] = useState<PrefillTenant[]>([]);
  const [landlordProfile, setLandlordProfile] = useState<LandlordProfile>({
    id: 'landlord_peter',
    fullName: 'Peter Mwangi',
    entityName: 'Peter Mwangi (Sunrise Properties Ltd)',
    email: 'peter.mwangi@roomee.co.ke',
    phone: '+254722112233',
    idNumber: '',
  });

  // Form fields
  const [templateId, setTemplateId] = useState<'STANDARD_12_MONTH' | 'FURNISHED_MONTHLY' | 'CO_LIVING_SUITE'>(
    'STANDARD_12_MONTH'
  );
  const [selectedPropertyKey, setSelectedPropertyKey] = useState<string>('');
  const [propertyId, setPropertyId] = useState('prop_sunrise');
  const [propertyTitle, setPropertyTitle] = useState('Sunrise Apartments');
  const [propertyAddress, setPropertyAddress] = useState('14 Parklands Avenue, Parklands, Nairobi');
  const [propertyType, setPropertyType] = useState('1 Bedroom Apartment');
  const [unitId, setUnitId] = useState('Unit C3');

  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [tenantId, setTenantId] = useState('user_amina_hunter');
  const [tenantName, setTenantName] = useState('Amina Abdi');
  const [tenantEmail, setTenantEmail] = useState('amina.a@example.com');
  const [tenantPhone, setTenantPhone] = useState('+254711987654');
  const [tenantIdNumber, setTenantIdNumber] = useState('');

  const [landlordName, setLandlordName] = useState('Peter Mwangi (Sunrise Properties Ltd)');
  const [landlordIdNumber, setLandlordIdNumber] = useState('');

  const [rentMonthly, setRentMonthly] = useState<number>(20000);
  const [depositAmount, setDepositAmount] = useState<number>(20000);
  const [startDate, setStartDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState<string>(() =>
    addMonthsToDateStr(new Date().toISOString().slice(0, 10), 12)
  );
  const [paymentTerms, setPaymentTerms] = useState<string>(
    'Rent payable on or before the 5th of every calendar month through Roomee verified rails (M-Pesa STK Push, Paystack, or DPO Pay). A 5-day grace period applies prior to statutory KSh 1,000 late fee.'
  );
  const [additionalConditions, setAdditionalConditions] = useState<string[]>([
    PRESET_COVENANTS[0],
    PRESET_COVENANTS[1],
    PRESET_COVENANTS[3],
  ]);
  const [customCondition, setCustomCondition] = useState('');
  const [sendImmediately, setSendImmediately] = useState(true);

  // Inline Landlord E-Signature
  const [landlordSignature, setLandlordSignature] = useState<SignaturePayload | null>(null);
  const [isLandlordSigPadOpen, setIsLandlordSigPadOpen] = useState(false);

  // Server digest & submission
  const [serverDigest, setServerDigest] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoadingSources(true);
    setLoadError(null);
    setSubmitError(null);

    authClient
      .authFetch('/api/leases/prefill-sources')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to load pre-fill sources.');
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        const tplList: StandardizedTemplate[] = Array.isArray(data.templates) ? data.templates : [];
        const propList: PrefillProperty[] = Array.isArray(data.properties) ? data.properties : [];
        const tenantList: PrefillTenant[] = Array.isArray(data.tenants) ? data.tenants : [];
        const ll: LandlordProfile | undefined = data.landlord;

        setTemplates(tplList);
        setProperties(propList);
        setTenants(tenantList);

        if (ll) {
          setLandlordProfile(ll);
          setLandlordName(ll.entityName || ll.fullName);
          setLandlordIdNumber(ll.idNumber || 'Verified on File');
        }

        if (tplList.length > 0) {
          const firstTpl = tplList[0];
          setTemplateId(firstTpl.id);
          setPaymentTerms(firstTpl.defaultPaymentTerms);
          setAdditionalConditions(firstTpl.defaultConditions);
          setEndDate(addMonthsToDateStr(startDate, firstTpl.defaultDurationMonths));
        }

        if (propList.length > 0) {
          const defaultProp = propList.find((p) => p.unitId === 'Unit C3') || propList[0];
          setSelectedPropertyKey(`${defaultProp.id}::${defaultProp.unitId}`);
          setPropertyId(defaultProp.id);
          setPropertyTitle(defaultProp.title);
          setPropertyAddress(defaultProp.address);
          setPropertyType(defaultProp.propertyType);
          setUnitId(defaultProp.unitId);
          setRentMonthly(defaultProp.rentMonthly);
          setDepositAmount(defaultProp.depositAmount);
        }

        if (tenantList.length > 0) {
          const defaultTenant =
            tenantList.find((t) => t.id === 'user_amina_hunter') ||
            tenantList.find((t) => t.id === 'user_mohammed') ||
            tenantList[0];
          setSelectedTenantId(defaultTenant.id);
          setTenantId(defaultTenant.id);
          setTenantName(defaultTenant.fullName);
          setTenantEmail(defaultTenant.email);
          setTenantPhone(defaultTenant.phone);
          setTenantIdNumber(defaultTenant.idNumber || 'Verified KYC (Masked)');
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setLoadError(err.message || 'Unable to load property and tenant pre-fill records.');
      })
      .finally(() => {
        if (active) setIsLoadingSources(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) || templates[0],
    [templates, templateId]
  );

  // Sync live SHA-256 preview digest cleanly from backend
  useEffect(() => {
    if (!isOpen || isLoadingSources) return;
    const timer = setTimeout(() => {
      authClient
        .authFetch('/api/leases/preview-document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateId,
            propertyId,
            propertyTitle,
            propertyAddress,
            propertyType,
            unitId,
            landlordName,
            landlordIdNumber,
            tenantId,
            tenantName,
            tenantEmail,
            tenantPhone,
            tenantIdNumber,
            rentMonthly,
            depositAmount,
            startDate,
            endDate,
            paymentTerms,
            additionalConditions,
          }),
        })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.documentDigest) {
            setServerDigest(data.documentDigest);
          }
        })
        .catch(() => {
          // Preview digest is advisory; keep existing digest on transient offline state
        });
    }, 280);

    return () => clearTimeout(timer);
  }, [
    isOpen,
    isLoadingSources,
    templateId,
    propertyId,
    propertyTitle,
    propertyAddress,
    propertyType,
    unitId,
    landlordName,
    landlordIdNumber,
    tenantId,
    tenantName,
    tenantEmail,
    tenantPhone,
    tenantIdNumber,
    rentMonthly,
    depositAmount,
    startDate,
    endDate,
    paymentTerms,
    additionalConditions,
  ]);

  if (!isOpen) return null;

  const handleSelectTemplate = (tpl: StandardizedTemplate) => {
    setTemplateId(tpl.id);
    setPaymentTerms(tpl.defaultPaymentTerms);
    setAdditionalConditions(tpl.defaultConditions);
    setEndDate(addMonthsToDateStr(startDate, tpl.defaultDurationMonths));
  };

  const handleSelectProperty = (key: string) => {
    setSelectedPropertyKey(key);
    if (key === '__CUSTOM__') {
      setPropertyId(`prop_custom_${Date.now()}`);
      return;
    }
    const found = properties.find((p) => `${p.id}::${p.unitId}` === key);
    if (found) {
      setPropertyId(found.id);
      setPropertyTitle(found.title);
      setPropertyAddress(found.address);
      setPropertyType(found.propertyType);
      setUnitId(found.unitId);
      setRentMonthly(found.rentMonthly);
      setDepositAmount(found.depositAmount);
    }
  };

  const handleSelectTenant = (tId: string) => {
    setSelectedTenantId(tId);
    if (tId === '__CUSTOM__') {
      setTenantId(`user_${Date.now()}`);
      setTenantName('');
      setTenantEmail('');
      setTenantPhone('');
      setTenantIdNumber('');
      return;
    }
    const found = tenants.find((t) => t.id === tId);
    if (found) {
      setTenantId(found.id);
      setTenantName(found.fullName);
      setTenantEmail(found.email);
      setTenantPhone(found.phone);
      setTenantIdNumber(found.idNumber || 'Verified KYC (Masked)');
    }
  };

  const handleAddCustomCondition = () => {
    const trimmed = customCondition.trim();
    if (!trimmed) return;
    if (!additionalConditions.includes(trimmed)) {
      setAdditionalConditions([...additionalConditions, trimmed]);
    }
    setCustomCondition('');
  };

  const handleToggleCondition = (cond: string) => {
    if (additionalConditions.includes(cond)) {
      setAdditionalConditions(additionalConditions.filter((c) => c !== cond));
    } else {
      setAdditionalConditions([...additionalConditions, cond]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!tenantName.trim() || !tenantEmail.trim()) {
      setSubmitError('Tenant legal name and email address are required.');
      return;
    }
    if (!propertyTitle.trim() || !unitId.trim()) {
      setSubmitError('Property title and unit identifier are required.');
      return;
    }
    if (!Number.isFinite(Number(rentMonthly)) || Number(rentMonthly) <= 0) {
      setSubmitError('Monthly rent must be greater than KSh 0.');
      return;
    }
    if (endDate < startDate) {
      setSubmitError('Lease expiration date must be on or after the commencement date.');
      return;
    }

    setIsSubmitting(true);
    try {
      const normalizedTenantId =
        selectedTenantId && selectedTenantId !== '__CUSTOM__'
          ? selectedTenantId
          : `user_${tenantName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

      const res = await authClient.authFetch('/api/leases/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId,
          propertyId,
          propertyTitle: propertyTitle.trim(),
          propertyAddress: propertyAddress.trim(),
          propertyType: propertyType.trim(),
          unitId: unitId.trim(),
          landlordId: landlordProfile.id,
          landlordName: landlordName.trim(),
          landlordIdNumber: landlordIdNumber.trim(),
          tenantId: normalizedTenantId,
          tenantName: tenantName.trim(),
          tenantEmail: tenantEmail.trim(),
          tenantPhone: normalizePhoneToE164(tenantPhone, 'KE') || tenantPhone.trim(),
          tenantIdNumber: tenantIdNumber.trim(),
          rentMonthly: Number(rentMonthly),
          depositAmount: Number(depositAmount),
          startDate,
          endDate,
          paymentTerms: paymentTerms.trim(),
          additionalConditions,
          landlordSignature: landlordSignature
            ? {
                signatureType: landlordSignature.signatureType,
                signatureData: landlordSignature.signatureData,
                signatureValue: landlordSignature.signatureValue || landlordSignature.signatureData,
                signerName: landlordSignature.signerName,
                signerIdNumber: landlordSignature.signerIdNumber,
                legalConsent: true,
                consentAccepted: true,
              }
            : undefined,
          sendImmediately,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.error || 'Failed to generate standardized lease agreement.';
        setSubmitError(msg);
        onError?.(msg);
        return;
      }

      onCreated(
        data.lease,
        data.message ||
          (sendImmediately
            ? `Standardized agreement dispatched to ${tenantName} for signature.`
            : 'Standardized agreement saved as DRAFT.')
      );
      onClose();
    } catch (err: any) {
      const msg = err.message || 'Network error generating agreement.';
      setSubmitError(msg);
      onError?.(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-6xl bg-white dark:bg-[#172033] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                Standardized Digital Lease Generator
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Auto-fill property, unit, and tenant records with inline KICA Sec 83B Landlord e-signature
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isLoadingSources ? (
          <div className="py-24 text-center text-xs text-slate-400 font-mono animate-pulse">
            Loading property inventory, tenant registry, and standardized lease templates...
          </div>
        ) : loadError ? (
          <div className="p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">{loadError}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            {/* LEFT WORKBENCH (7 COLS) */}
            <div className="lg:col-span-7 p-5 space-y-5 overflow-y-auto text-xs">
              {/* 1. Standardized Template Selector */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  1. Standardized Agreement Template
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {templates.map((tpl) => {
                    const active = tpl.id === templateId;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          active
                            ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 shadow-2xs'
                            : 'border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-700 bg-white dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                              {tpl.defaultDurationMonths}M · {tpl.noticePeriodDays}D NOTICE
                            </span>
                            {active && <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                          </div>
                          <p className="font-bold text-slate-900 dark:text-slate-100 leading-snug text-xs">
                            {tpl.name}
                          </p>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                          {tpl.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Property & Unit Prefill */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                    <Building className="w-4 h-4 text-teal-600" />
                    <span>2. Property & Unit Pre-fill</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">Auto-populates address, type & rates</span>
                </div>

                <select
                  aria-label="Prefill Property and Unit"
                  value={selectedPropertyKey}
                  onChange={(e) => handleSelectProperty(e.target.value)}
                  className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 outline-hidden focus:border-teal-600"
                >
                  {properties.map((p) => (
                    <option key={`${p.id}::${p.unitId}`} value={`${p.id}::${p.unitId}`}>
                      {p.title} · {p.unitId} ({p.neighborhood}) — KSh {p.rentMonthly.toLocaleString()}/mo
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Custom Property / Manual Entry</option>
                </select>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                      Property Title *
                    </label>
                    <input
                      type="text"
                      value={propertyTitle}
                      onChange={(e) => setPropertyTitle(e.target.value)}
                      className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                      Unit / Suite *
                    </label>
                    <input
                      type="text"
                      value={unitId}
                      onChange={(e) => setUnitId(e.target.value)}
                      className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                      Premises Type
                    </label>
                    <input
                      type="text"
                      value={propertyType}
                      onChange={(e) => setPropertyType(e.target.value)}
                      className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                    Physical Location / Street Address *
                  </label>
                  <input
                    type="text"
                    value={propertyAddress}
                    onChange={(e) => setPropertyAddress(e.target.value)}
                    className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>
              </div>

              {/* 3. Tenant / Applicant Prefill */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                    <User className="w-4 h-4 text-teal-600" />
                    <span>3. Tenant / Applicant Pre-fill</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">KICA Sec 83B KYC Attribution</span>
                </div>

                <select
                  aria-label="Prefill Tenant or Applicant"
                  value={selectedTenantId}
                  onChange={(e) => handleSelectTenant(e.target.value)}
                  className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 outline-hidden focus:border-teal-600"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.role}) · {t.email}
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Enter New Tenant Manually</option>
                </select>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                      Tenant Legal Name *
                    </label>
                    <input
                      type="text"
                      value={tenantName}
                      onChange={(e) => setTenantName(e.target.value)}
                      className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                      National ID / Passport *
                    </label>
                    <input
                      type="text"
                      value={tenantIdNumber}
                      onChange={(e) => setTenantIdNumber(e.target.value)}
                      className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono tabular-nums text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <PhoneInput
                      id="std-lease-tenant-phone"
                      label="Tenant Phone"
                      required
                      compact
                      defaultCountryIso="KE"
                      value={tenantPhone}
                      onChange={(val) => setTenantPhone(normalizePhoneToE164(val, 'KE') || val)}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                      Tenant Email *
                    </label>
                    <input
                      type="email"
                      value={tenantEmail}
                      onChange={(e) => setTenantEmail(e.target.value)}
                      className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* 4. Financial & Lease Dates */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                    Monthly Rent (KSh) *
                  </label>
                  <input
                    type="number"
                    min={1000}
                    value={rentMonthly}
                    onChange={(e) => setRentMonthly(Number(e.target.value))}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                    Escrow Deposit (KSh) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(Number(e.target.value))}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                    Commencement *
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartDate(nextStart);
                      if (activeTemplate) {
                        setEndDate(addMonthsToDateStr(nextStart, activeTemplate.defaultDurationMonths));
                      }
                    }}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                    Expiration *
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>
              </div>

              {/* 5. Payment Terms & Special Conditions */}
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                    Payment Terms & Automated Escrow Channels *
                  </label>
                  <textarea
                    rows={2}
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl leading-relaxed text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 block">
                    Special Covenants & House Rules ({additionalConditions.length} active)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-3 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-200 dark:border-slate-800">
                    {Array.from(new Set([...PRESET_COVENANTS, ...additionalConditions])).map((cond, idx) => (
                      <label key={idx} className="flex items-start gap-2 cursor-pointer text-[11px]">
                        <input
                          type="checkbox"
                          checked={additionalConditions.includes(cond)}
                          onChange={() => handleToggleCondition(cond)}
                          className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
                        />
                        <span className="text-slate-700 dark:text-slate-300 leading-snug">{cond}</span>
                      </label>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add custom covenant (e.g. Solar water heater access terms)..."
                      value={customCondition}
                      onChange={(e) => setCustomCondition(e.target.value)}
                      className="flex-1 p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomCondition}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Clause</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 6. Landlord / Lessor E-Signature Capture */}
              <div className="p-4 rounded-2xl border border-teal-200 dark:border-teal-800/80 bg-teal-50/50 dark:bg-teal-950/20 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-teal-950 dark:text-teal-200 text-xs flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-teal-600" />
                      <span>4. Landlord / Lessor Electronic Signature</span>
                    </h4>
                    <p className="text-[10px] text-teal-800 dark:text-teal-400">
                      Sign now to dispatch a landlord-executed agreement, or counter-sign after tenant execution.
                    </p>
                  </div>

                  {!landlordSignature ? (
                    <button
                      type="button"
                      onClick={() => setIsLandlordSigPadOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shadow-xs cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Sign as Landlord</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsLandlordSigPadOpen(true)}
                        className="px-3 py-1.5 rounded-xl border border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-200 font-bold text-[11px] whitespace-nowrap cursor-pointer"
                      >
                        Re-sign
                      </button>
                      <button
                        type="button"
                        onClick={() => setLandlordSignature(null)}
                        className="px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-bold text-[11px] whitespace-nowrap cursor-pointer flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  )}
                </div>

                {landlordSignature && (
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-teal-200 dark:border-teal-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="h-12 flex items-center">
                      {landlordSignature.signatureType === 'DRAWN' ? (
                        <img
                          src={landlordSignature.signatureData}
                          alt="Landlord Captured Signature"
                          className="max-h-11 object-contain"
                        />
                      ) : (
                        <span className="font-serif italic text-lg font-bold text-teal-900 dark:text-teal-200">
                          {landlordSignature.signerName}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 text-right">
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">
                        Landlord Signature Ready ({landlordSignature.signatureType})
                      </div>
                      <div>
                        {landlordSignature.signerName} · ID {landlordSignature.signerIdNumber}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Dispatch Preference */}
              <label className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between cursor-pointer">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100 block">
                    Dispatch Immediately for Tenant E-Signature
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    Sets status to SENT and delivers to the Tenant Portal; uncheck to save as DRAFT first.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={sendImmediately}
                  onChange={(e) => setSendImmediately(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 h-4 w-4 cursor-pointer"
                />
              </label>

              {submitError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-3 px-4 bg-teal-700 hover:bg-teal-600 text-white font-bold rounded-2xl shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <span>Generating Standardized Lease...</span>
                  ) : sendImmediately ? (
                    <>
                      <Send className="w-4 h-4" />
                      <span>
                        {landlordSignature
                          ? 'Generate, Seal & Send Agreement'
                          : 'Generate & Send for Signatures'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Save Standardized Draft</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>

            {/* RIGHT LIVE AGREEMENT PREVIEW (5 COLS) */}
            <div className="lg:col-span-5 bg-slate-50/70 dark:bg-slate-950/60 p-5 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                  <span>Live Agreement Preview</span>
                </span>
                <span className="text-[10px] font-mono text-teal-700 dark:text-teal-300 tabular-nums">
                  {landlordSignature ? '1/2 Signed (Landlord)' : 'Pending Signatures'}
                </span>
              </div>

              <div className="bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 font-serif text-[12px] leading-relaxed">
                <div className="text-center border-b border-slate-300 dark:border-slate-700 pb-3 space-y-1">
                  <p className="text-[9px] font-mono uppercase tracking-widest text-slate-500">
                    Republic of Kenya · Landlord & Tenant Act
                  </p>
                  <h4 className="font-bold text-sm uppercase text-teal-950 dark:text-teal-200 font-sans">
                    {activeTemplate?.name || 'Standard Residential Tenancy Agreement'}
                  </h4>
                  <p className="text-[10px] font-mono tabular-nums text-slate-500">
                    Term: {startDate} to {endDate}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    01. Contracting Parties
                  </div>
                  <div className="grid grid-cols-1 gap-2 font-sans text-[11px]">
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                      <span className="text-[9px] font-mono uppercase text-slate-400 block">LANDLORD / LESSOR</span>
                      <span className="font-bold block">{landlordName || 'Peter Mwangi'}</span>
                      <span className="text-[10px] font-mono tabular-nums text-slate-500">
                        ID/Reg: {landlordIdNumber || '22194011'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                      <span className="text-[9px] font-mono uppercase text-slate-400 block">TENANT / LESSEE</span>
                      <span className="font-bold block">{tenantName || 'Pending Tenant Name'}</span>
                      <span className="text-[10px] font-mono tabular-nums text-slate-500">
                        ID: {tenantIdNumber || 'Pending'} · {tenantPhone || 'Pending'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    02. Demised Premises
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">
                    {propertyType || 'Residential unit'} at <strong>{propertyTitle || 'Property'}</strong> (
                    {propertyAddress || 'Nairobi, Kenya'}), designated as <strong>{unitId || 'Unit'}</strong>.
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    03. Rent & Fiduciary Escrow
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                      <span className="text-[9px] text-slate-400 block">MONTHLY RENT</span>
                      <span className="font-bold">KSh {Number(rentMonthly || 0).toLocaleString()}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                      <span className="text-[9px] text-slate-400 block">ESCROW DEPOSIT</span>
                      <span className="font-bold text-teal-700 dark:text-teal-300">
                        KSh {Number(depositAmount || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    04. Payment Terms
                  </div>
                  <p className="text-[11px] text-slate-700 dark:text-slate-300">{paymentTerms}</p>
                </div>

                {additionalConditions.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                      05. Special Rules & Notice ({activeTemplate?.noticePeriodDays || 30} Days)
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 font-sans">
                      {additionalConditions.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 font-sans space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Execution Preview
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                      <span className="font-mono text-slate-400 block mb-1">LANDLORD</span>
                      {landlordSignature ? (
                        <div>
                          {landlordSignature.signatureType === 'DRAWN' ? (
                            <img
                              src={landlordSignature.signatureData}
                              alt="Landlord preview signature"
                              className="max-h-8 object-contain"
                            />
                          ) : (
                            <span className="font-serif italic font-bold text-teal-900 dark:text-teal-200">
                              {landlordSignature.signerName}
                            </span>
                          )}
                          <span className="block text-[9px] text-emerald-700 dark:text-emerald-400 font-mono mt-1">
                            Signed · ID {landlordSignature.signerIdNumber}
                          </span>
                        </div>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          Not signed yet
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                      <span className="font-mono text-slate-400 block mb-1">TENANT</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Pending Tenant e-signature upon dispatch
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[10px] font-mono tabular-nums text-slate-500 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1">
                    <Lock className="w-3 h-3 text-teal-600" />
                    <span>SHA-256 Digest:</span>
                  </span>
                  <span className="truncate max-w-[190px] font-bold text-teal-900 dark:text-teal-300">
                    {serverDigest ? `${serverDigest.slice(0, 18)}...` : 'Computing...'}
                  </span>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Landlord Inline Signature Capture Pad */}
      {isLandlordSigPadOpen && (
        <ElectronicSignaturePad
          signerRole="LANDLORD"
          leaseId="NEW-DRAFT"
          agreementTitle={`${propertyTitle || 'Property'} · ${unitId || 'Unit'}`}
          signerName={landlordSignature?.signerName || landlordProfile.fullName || 'Peter Mwangi'}
          signerIdNumber={landlordSignature?.signerIdNumber || landlordIdNumber || '22194011'}
          onSign={(payload) => {
            setLandlordSignature(payload);
            setIsLandlordSigPadOpen(false);
          }}
          onCancel={() => setIsLandlordSigPadOpen(false)}
        />
      )}
    </div>
  );
};
