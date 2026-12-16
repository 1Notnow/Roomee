import React, { useState, useEffect } from 'react';
import { 
  LandlordProfile, 
  ONBOARDING_STEPS, 
  OnboardingStepId, 
  IdDocumentType, 
  OwnershipCapacity, 
  PropertyProofType,
  PayoutMethod 
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { KENYA_COUNTIES } from '../../data/kenyaCounties.ts';
import { authClient } from '../../services/authClient.ts';
import type { PortalKycDocumentRequirement, PortalKycPolicy } from '../../types/kycPolicy.ts';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { LandlordRulesModal } from './LandlordRulesModal.tsx';
import { SelfieVerificationModal } from './SelfieVerificationModal.tsx';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { 
  User, 
  UserCheck,
  ShieldCheck, 
  Phone, 
  Building2, 
  CreditCard, 
  CheckCircle, 
  ArrowRight, 
  ArrowLeft, 
  Upload, 
  Camera, 
  FileText, 
  Check, 
  AlertCircle, 
  Sparkles, 
  Scale, 
  HelpCircle,
  ExternalLink,
  ChevronRight,
  Eye,
  Lock,
  Clock,
  Landmark
} from 'lucide-react';

interface LandlordOnboardingViewProps {
  onComplete: () => void;
  onExit: () => void;
}

export const LandlordOnboardingView: React.FC<LandlordOnboardingViewProps> = ({
  onComplete,
  onExit,
}) => {
  const [profile, setProfile] = useState<LandlordProfile>(() => LandlordDb.getProfile());
  const [currentStep, setCurrentStep] = useState<OnboardingStepId>(
    (profile.currentStep as OnboardingStepId) || 1
  );

  // Modals
  const [legalModalType, setLegalModalType] = useState<'rules' | 'terms' | 'privacy' | null>(null);
  const [showSelfieModal, setShowSelfieModal] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [landlordPolicy, setLandlordPolicy] = useState<PortalKycPolicy | null>(null);
  const [extraDocValues, setExtraDocValues] = useState<
    Record<string, { referenceNumber: string; fileName: string }>
  >({});

  useEffect(() => {
    let active = true;
    authClient
      .getPortalKycPolicy('LANDLORD')
      .then((res) => {
        if (active && res?.policy) {
          setLandlordPolicy(res.policy);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const enabledPolicyDocs: PortalKycDocumentRequirement[] = (landlordPolicy?.documents || []).filter(
    (d) => d.enabled
  );
  const getLandlordRule = (docKey: string): PortalKycDocumentRequirement | undefined =>
    landlordPolicy ? enabledPolicyDocs.find((d) => d.docKey === docKey) : undefined;

  const isRuleRequired = (docKey: string, defaultVal: boolean): boolean => {
    if (!landlordPolicy) return defaultVal;
    if (!landlordPolicy.kycEnabled) return false;
    const rule = getLandlordRule(docKey);
    return Boolean(rule && rule.enabled && rule.required);
  };

  const isRuleEnabled = (docKey: string, defaultVal: boolean): boolean => {
    if (!landlordPolicy) return defaultVal;
    if (!landlordPolicy.kycEnabled) return false;
    const rule = getLandlordRule(docKey);
    return Boolean(rule && rule.enabled);
  };

  const extraLandlordDocs = landlordPolicy?.kycEnabled
    ? enabledPolicyDocs.filter(
        (d) =>
          ![
            'government_id',
            'selfie_liveness',
            'property_authority_doc',
            'kra_pin',
            'payout_ownership',
          ].includes(d.docKey)
      )
    : [];

  // Sample ID and Document mock URLs
  const sampleFrontId = 'https://images.unsplash.com/photo-1633265486064-086b219458ec?auto=format&fit=crop&w=600&q=80';
  const sampleBackId = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80';
  const sampleDeedUrl = 'https://images.unsplash.com/photo-1554415707-9e49017a80b0?auto=format&fit=crop&w=600&q=80';

  // Update handlers
  const handlePersonalChange = (field: keyof LandlordProfile['personal'], value: string) => {
    setValidationError(null);
    const updated = { ...profile.personal, [field]: value };
    const saved = LandlordDb.updatePersonal(updated);
    setProfile(saved);
  };

  const handleIdentityChange = (field: keyof LandlordProfile['identity'], value: any) => {
    setValidationError(null);
    const updated = { ...profile.identity, [field]: value };
    const saved = LandlordDb.updateIdentity(updated);
    setProfile(saved);
  };

  const handleContactChange = (field: keyof LandlordProfile['contact'], value: string) => {
    setValidationError(null);
    const updated = { ...profile.contact, [field]: value };
    const saved = LandlordDb.updateContact(updated);
    setProfile(saved);
  };

  const handlePropertyChange = (field: keyof LandlordProfile['propertyAuthority'], value: any) => {
    setValidationError(null);
    const updated = { ...profile.propertyAuthority, [field]: value };
    const saved = LandlordDb.updatePropertyAuthority(updated);
    setProfile(saved);
  };

  const handlePayoutChange = (field: keyof LandlordProfile['payout'], value: any) => {
    setValidationError(null);
    const updated = { ...profile.payout, [field]: value };
    const saved = LandlordDb.updatePayout(updated);
    setProfile(saved);
  };

  const handleLegalToggle = (field: keyof LandlordProfile['legalAcceptance']) => {
    setValidationError(null);
    const updated = { 
      ...profile.legalAcceptance, 
      [field]: !profile.legalAcceptance[field] 
    };
    const saved = LandlordDb.updateLegalAcceptance(updated);
    setProfile(saved);
  };

  // Step validation
  const validateStep = (step: OnboardingStepId): boolean => {
    if (step === 1) {
      if (!profile.personal.firstName.trim()) {
        setValidationError('Please enter your First Name.');
        return false;
      }
      if (!profile.personal.lastName.trim()) {
        setValidationError('Please enter your Last Name.');
        return false;
      }
      if (!normalizePhoneToE164(profile.personal.phone, 'KE')) {
        setValidationError('Please enter a valid mobile number (e.g. 0712345678 or +254712345678).');
        return false;
      }
      if (!profile.personal.email.trim() || !profile.personal.email.includes('@')) {
        setValidationError('Please enter a valid Email Address.');
        return false;
      }
    }

    if (step === 2) {
      const govRequired = isRuleRequired('government_id', true);
      const govRule = getLandlordRule('government_id');
      const selfieRequired = isRuleRequired('selfie_liveness', true);

      if (govRequired) {
        if ((!govRule || govRule.requiresReferenceNumber) && !profile.identity.idNumber.trim()) {
          setValidationError(`Please enter your ${profile.identity.idType} Number.`);
          return false;
        }
        if (!govRule || govRule.requiresFileUpload) {
          if (!profile.identity.frontIdUrl && !profile.identity.frontIdFileName) {
            setValidationError('Please upload the front copy of your National ID / Passport.');
            return false;
          }
          if (!profile.identity.backIdUrl && !profile.identity.backIdFileName) {
            setValidationError('Please upload the back copy of your National ID / Passport.');
            return false;
          }
        }
      }
      if (selfieRequired && !profile.identity.selfieVerified) {
        setValidationError('Please complete the selfie identity verification.');
        return false;
      }
    }

    if (step === 3) {
      if (!profile.contact.primaryPhone.trim()) {
        setValidationError('Please enter a Primary Phone Number.');
        return false;
      }
      if (!profile.contact.email.trim() || !profile.contact.email.includes('@')) {
        setValidationError('Please enter your Contact Email.');
        return false;
      }
    }

    if (step === 4) {
      if (!profile.propertyAuthority.estateName.trim()) {
        setValidationError('Please enter the Property / Building / Estate Name.');
        return false;
      }
      const authorityRequired = isRuleRequired('property_authority_doc', true);
      const authorityRule = getLandlordRule('property_authority_doc');
      if (authorityRequired) {
        if (
          (!authorityRule || authorityRule.requiresReferenceNumber) &&
          !profile.propertyAuthority.lrNumber.trim()
        ) {
          setValidationError('Please provide the Land Reference Number (LR No.) or Title Deed Number.');
          return false;
        }
        if (
          (!authorityRule || authorityRule.requiresFileUpload) &&
          !profile.propertyAuthority.documentUrl &&
          !profile.propertyAuthority.documentFileName
        ) {
          setValidationError('Please upload your Title Deed, Lease, or Management Authority document.');
          return false;
        }
      }
      if (!profile.propertyAuthority.propertyAddress.trim()) {
        setValidationError('Please enter the Property Physical Address.');
        return false;
      }

      for (const extraDoc of extraLandlordDocs) {
        if (!extraDoc.required) continue;
        const val = extraDocValues[extraDoc.id] || { referenceNumber: '', fileName: '' };
        if (extraDoc.requiresReferenceNumber && !val.referenceNumber.trim()) {
          setValidationError(`Please enter the required reference number for "${extraDoc.label}".`);
          return false;
        }
        if (
          extraDoc.requiresFileUpload &&
          extraDoc.acceptedFormats !== 'REFERENCE_ONLY' &&
          !val.fileName.trim()
        ) {
          setValidationError(`Please attach the required file for "${extraDoc.label}".`);
          return false;
        }
      }
    }

    if (step === 5) {
      const payoutRequired = isRuleRequired('payout_ownership', true);
      const kraRequired = isRuleRequired('kra_pin', false);

      if (payoutRequired) {
        if (profile.payout.method === 'mpesa') {
          if (!profile.payout.mpesaPhone.trim()) {
            setValidationError('Please enter your M-Pesa Phone or Till Number.');
            return false;
          }
          if (!profile.payout.mpesaAccountName.trim()) {
            setValidationError('Please enter the M-Pesa Account Holder Name.');
            return false;
          }
        } else {
          if (!profile.payout.bankAccountNumber.trim()) {
            setValidationError('Please enter your Bank Account Number.');
            return false;
          }
          if (!profile.payout.bankAccountName.trim()) {
            setValidationError('Please enter the Bank Account Name.');
            return false;
          }
        }
      }

      if (kraRequired && !profile.payout.kraPin?.trim()) {
        setValidationError('KRA PIN is required by Super Admin KYC policy.');
        return false;
      }
    }

    if (step === 6) {
      if (!profile.legalAcceptance.acceptedTerms) {
        setValidationError('You must accept the Terms of Service to proceed.');
        return false;
      }
      if (!profile.legalAcceptance.acceptedPrivacy) {
        setValidationError('You must accept the Privacy Policy to proceed.');
        return false;
      }
      if (!profile.legalAcceptance.acceptedLandlordRules) {
        setValidationError('You must accept the Roomee Landlord Rules to proceed.');
        return false;
      }
    }

    setValidationError(null);
    return true;
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) return;
    if (currentStep < 6) {
      const nextStep = (currentStep + 1) as OnboardingStepId;
      setCurrentStep(nextStep);
      LandlordDb.setStep(nextStep);
    }
  };

  const handleBack = () => {
    setValidationError(null);
    if (currentStep > 1) {
      const prevStep = (currentStep - 1) as OnboardingStepId;
      setCurrentStep(prevStep);
      LandlordDb.setStep(prevStep);
    } else {
      onExit();
    }
  };

  const handleFillSample = () => {
    const updated = LandlordDb.fillSampleData();
    setProfile(updated);
    setCurrentStep(6);
    setValidationError(null);
  };

  const handleFileUpload = (
    file: File | undefined,
    onLoaded: (dataUrl: string, fileName: string) => void
  ) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setValidationError('File size must be under 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitForReview = async () => {
    if (!validateStep(6)) return;
    setIsSubmitting(true);
    setValidationError(null);

    try {
      const token = authClient.getStoredToken();
      if (token && (!landlordPolicy || landlordPolicy.kycEnabled)) {
        const submittedDocuments: Array<{
          docId?: string;
          docKey: string;
          label?: string;
          referenceNumber?: string;
          fileName?: string;
        }> = [];

        const govRule = getLandlordRule('government_id');
        if (govRule && (profile.identity.idNumber || profile.identity.frontIdFileName)) {
          submittedDocuments.push({
            docId: govRule.id,
            docKey: govRule.docKey,
            label: govRule.label,
            referenceNumber: profile.identity.idNumber.trim() || undefined,
            fileName: profile.identity.frontIdFileName || undefined,
          });
        }

        const selfieRule = getLandlordRule('selfie_liveness');
        if (selfieRule && profile.identity.selfieVerified) {
          submittedDocuments.push({
            docId: selfieRule.id,
            docKey: selfieRule.docKey,
            label: selfieRule.label,
            fileName: 'selfie_liveness_verified.jpg',
          });
        }

        const authRule = getLandlordRule('property_authority_doc');
        if (authRule && (profile.propertyAuthority.lrNumber || profile.propertyAuthority.documentFileName)) {
          submittedDocuments.push({
            docId: authRule.id,
            docKey: authRule.docKey,
            label: authRule.label,
            referenceNumber: profile.propertyAuthority.lrNumber.trim() || undefined,
            fileName: profile.propertyAuthority.documentFileName || undefined,
          });
        }

        const kraRule = getLandlordRule('kra_pin');
        if (kraRule && profile.payout.kraPin?.trim()) {
          submittedDocuments.push({
            docId: kraRule.id,
            docKey: kraRule.docKey,
            label: kraRule.label,
            referenceNumber: profile.payout.kraPin.trim(),
          });
        }

        const payoutAcct =
          profile.payout.method === 'mpesa'
            ? profile.payout.mpesaPhone
            : profile.payout.bankAccountNumber;
        const payoutRule = getLandlordRule('payout_ownership');
        if (payoutRule && payoutAcct?.trim()) {
          submittedDocuments.push({
            docId: payoutRule.id,
            docKey: payoutRule.docKey,
            label: payoutRule.label,
            referenceNumber: payoutAcct.trim(),
          });
        }

        for (const extraDoc of extraLandlordDocs) {
          const val = extraDocValues[extraDoc.id];
          if (val && (val.referenceNumber.trim() || val.fileName.trim())) {
            submittedDocuments.push({
              docId: extraDoc.id,
              docKey: extraDoc.docKey,
              label: extraDoc.label,
              referenceNumber: val.referenceNumber.trim() || undefined,
              fileName: val.fileName.trim() || undefined,
            });
          }
        }

        const res = await authClient.submitMyKycVerification({
          applicantName: `${profile.personal.firstName} ${profile.personal.lastName}`.trim(),
          organizationName: profile.propertyAuthority.estateName,
          entityType:
            profile.propertyAuthority.ownershipCapacity === 'Corporate / Real Estate Developer' ||
            profile.propertyAuthority.ownershipCapacity === 'Licensed Agent'
              ? 'CORPORATE'
              : 'INDIVIDUAL',
          phone: profile.personal.phone || profile.contact.primaryPhone,
          idDocumentType: profile.identity.idType === 'Passport' ? 'PASSPORT' : 'NATIONAL_ID',
          idNumber: profile.identity.idNumber.trim() || undefined,
          kraPin: profile.payout.kraPin || '',
          countyCity: profile.propertyAuthority.county || 'Nairobi',
          payoutChannel: profile.payout.method === 'mpesa' ? 'MPESA_PAYBILL' : 'BANK_TRANSFER',
          payoutAccount: payoutAcct || undefined,
          propertyTitle: profile.propertyAuthority.estateName,
          authorityRole: profile.propertyAuthority.ownershipCapacity,
          authorityDocumentType: profile.propertyAuthority.documentType,
          lrNumber: profile.propertyAuthority.lrNumber.trim() || undefined,
          selfieVerified: profile.identity.selfieVerified,
          submittedDocuments,
        });

        if (!res.ok || !res.success) {
          setValidationError(res.error || 'Unable to submit verification dossier. Check all fields.');
          setIsSubmitting(false);
          return;
        }
      }

      const submitted = LandlordDb.submitForVerification();
      setProfile(submitted);
      setIsSubmitting(false);
      onComplete();
    } catch (err: any) {
      setValidationError(err?.message || 'Unable to submit verification application.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full roomee-ambient-canvas flex flex-col justify-between overflow-y-auto no-scrollbar font-sans pb-8">
      {/* Top Navbar */}
      <div className="sticky top-0 z-40 roomee-glass-nav px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={handleBack}
            className="w-8 h-8 rounded-full hover:bg-slate-200/60 dark:hover:bg-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <RoomeeLogo size="sm" showSubtitle={false} />
        </div>

        {/* Step Indicator */}
        <div className="hidden sm:flex items-center gap-1">
          {ONBOARDING_STEPS.map((s) => {
            const isCurrent = s.id === currentStep;
            const isDone = s.id < currentStep;
            return (
              <button
                key={s.id}
                onClick={() => {
                  if (s.id < currentStep || validateStep(currentStep)) {
                    setCurrentStep(s.id);
                    LandlordDb.setStep(s.id);
                  }
                }}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer tabular-nums ${
                  isCurrent
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : isDone
                    ? 'bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]'
                    : 'bg-slate-200/60 dark:bg-white/5 text-slate-500 dark:text-[#94A3B8]'
                }`}
              >
                {s.id}. {s.title.split(' ')[0]}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleFillSample}
            title="Instant 1-Click Demo Fill"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-bold border border-amber-500/30 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>Sample Data</span>
          </button>
        </div>
      </div>

      {/* Progress Bar (Mobile) */}
      <div className="w-full bg-slate-200/70 dark:bg-white/10 h-1.5 sm:hidden">
        <div
          className="bg-[#14B8A6] h-1.5 transition-all duration-300"
          style={{ width: `${(currentStep / 6) * 100}%` }}
        />
      </div>

      {/* Header Banner */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white px-5 py-6 sm:px-8 sm:py-7 border-b border-white/10">
        <div className="max-w-xl mx-auto text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#14B8A6]/15 border border-[#14B8A6]/30 text-[#14B8A6] text-[10px] font-mono font-bold tracking-widest uppercase mb-2 tabular-nums">
            <span>Account Verification Required</span>
            <span className="text-slate-400">·</span>
            <span>Step {currentStep} of 6</span>
          </div>
          
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Verify Your Account &amp; Authority
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-300 font-medium max-w-md mx-auto leading-snug">
            Complete identity and ownership verification right after creating your account. Unverified accounts cannot list properties or add units.
          </p>
        </div>
      </div>

      {/* Main Form Container */}
      <div className="flex-1 max-w-xl w-full mx-auto p-4 sm:p-6">
        {/* Error notification */}
        {validationError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* ================= STEP 1: PERSONAL INFORMATION ================= */}
        {currentStep === 1 && (
          <div className="roomee-glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#0F766E]/20">
                <User className="w-4 h-4 text-teal-100" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  1. Personal Information
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Enter your official legal name as it appears on your government identification.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. David"
                  value={profile.personal.firstName}
                  onChange={(e) => handlePersonalChange('firstName', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Middle Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Kiprono"
                  value={profile.personal.middleName}
                  onChange={(e) => handlePersonalChange('middleName', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Last Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Koech"
                value={profile.personal.lastName}
                onChange={(e) => handlePersonalChange('lastName', e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <PhoneInput
                  id="landlord-personal-phone"
                  label="Phone Number"
                  required
                  defaultCountryIso="KE"
                  value={profile.personal.phone}
                  onChange={(val) => handlePersonalChange('phone', normalizePhoneToE164(val, 'KE') || val)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  placeholder="david.koech@example.com"
                  value={profile.personal.email}
                  onChange={(e) => handlePersonalChange('email', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                />
              </div>
            </div>

            <div className="p-3 bg-[#0F766E]/10 rounded-2xl border border-[#14B8A6]/30 flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-[#94A3B8]">
              <ShieldCheck className="w-4 h-4 text-[#14B8A6] shrink-0 mt-0.5" />
              <span>
                Your legal identity will be cross-referenced with your National ID and Ministry of Lands registry for landlord authenticity.
              </span>
            </div>
          </div>
        )}

        {/* ================= STEP 2: IDENTITY VERIFICATION ================= */}
        {currentStep === 2 && (
          <div className="roomee-glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#0F766E]/20">
                <ShieldCheck className="w-4 h-4 text-teal-100" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  2. Identity Verification
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Upload government ID and complete liveness selfie verification.
                </p>
              </div>
            </div>

            {/* Document Type Selector: National ID vs Passport */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Identification Document Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['National ID', 'Passport'] as IdDocumentType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleIdentityChange('idType', type)}
                    className={`h-11 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      profile.identity.idType === type
                        ? 'border-[#14B8A6] bg-[#0F766E] text-white shadow-md shadow-[#0F766E]/20'
                        : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                    }`}
                  >
                    <span>{type === 'National ID' ? '🇰🇪 National ID' : '🛂 Passport'}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* ID Number */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                {profile.identity.idType} Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder={profile.identity.idType === 'National ID' ? 'e.g. 29481033' : 'e.g. AK189204'}
                value={profile.identity.idNumber}
                onChange={(e) => handleIdentityChange('idNumber', e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-mono font-medium tabular-nums"
              />
            </div>

            {/* Upload Front & Upload Back */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Front */}
              <div className="roomee-glass-card rounded-2xl p-3 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center justify-between">
                  <span>Upload Front</span>
                  {profile.identity.frontIdUrl && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 font-bold">
                      <Check className="w-3 h-3" /> Ready
                    </span>
                  )}
                </span>
                
                {profile.identity.frontIdUrl ? (
                  <div className="relative h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900 group">
                    <img
                      src={profile.identity.frontIdUrl}
                      alt="Front ID"
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={() => handleIdentityChange('frontIdUrl', '')}
                      className="absolute inset-0 bg-slate-900/65 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[11px] font-bold transition-opacity cursor-pointer"
                    >
                      Change Photo
                    </button>
                  </div>
                ) : (
                  <div className="h-28 rounded-xl border-2 border-dashed border-slate-300 dark:border-white/20 flex flex-col items-center justify-center p-2 text-center bg-white/50 dark:bg-white/5 hover:border-[#14B8A6]/50 transition-colors gap-1">
                    <label className="cursor-pointer flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                      <Upload className="w-5 h-5 text-slate-400 dark:text-[#94A3B8]" />
                      <span>Upload ID Front</span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        className="sr-only"
                        onChange={(e) =>
                          handleFileUpload(e.target.files?.[0], (dataUrl, fileName) => {
                            handleIdentityChange('frontIdUrl', dataUrl);
                            handleIdentityChange('frontIdFileName', fileName);
                          })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        handleIdentityChange('frontIdUrl', sampleFrontId);
                        handleIdentityChange('frontIdFileName', 'National_ID_Front.jpg');
                      }}
                      className="text-[10px] font-bold text-[#0F766E] dark:text-[#14B8A6] underline cursor-pointer"
                    >
                      Use Sample Front
                    </button>
                  </div>
                )}
              </div>

              {/* Back */}
              <div className="roomee-glass-card rounded-2xl p-3 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center justify-between">
                  <span>Upload Back</span>
                  {profile.identity.backIdUrl && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 font-bold">
                      <Check className="w-3 h-3" /> Ready
                    </span>
                  )}
                </span>

                {profile.identity.backIdUrl ? (
                  <div className="relative h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900 group">
                    <img
                      src={profile.identity.backIdUrl}
                      alt="Back ID"
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={() => handleIdentityChange('backIdUrl', '')}
                      className="absolute inset-0 bg-slate-900/65 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[11px] font-bold transition-opacity cursor-pointer"
                    >
                      Change Photo
                    </button>
                  </div>
                ) : (
                  <div className="h-28 rounded-xl border-2 border-dashed border-slate-300 dark:border-white/20 flex flex-col items-center justify-center p-2 text-center bg-white/50 dark:bg-white/5 hover:border-[#14B8A6]/50 transition-colors gap-1">
                    <label className="cursor-pointer flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                      <Upload className="w-5 h-5 text-slate-400 dark:text-[#94A3B8]" />
                      <span>Upload ID Back</span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        className="sr-only"
                        onChange={(e) =>
                          handleFileUpload(e.target.files?.[0], (dataUrl, fileName) => {
                            handleIdentityChange('backIdUrl', dataUrl);
                            handleIdentityChange('backIdFileName', fileName);
                          })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        handleIdentityChange('backIdUrl', sampleBackId);
                        handleIdentityChange('backIdFileName', 'National_ID_Back.jpg');
                      }}
                      className="text-[10px] font-bold text-[#0F766E] dark:text-[#14B8A6] underline cursor-pointer"
                    >
                      Use Sample Back
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Selfie / Identity Verification */}
            <div className="border border-[#14B8A6]/30 rounded-2xl p-4 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#14B8A6]/20 border border-[#14B8A6]/40 text-[#14B8A6] flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">
                      Live Selfie Biometric Verification
                    </h3>
                    <p className="text-[10px] text-slate-300">
                      Confirms the account creator matches the ID owner
                    </p>
                  </div>
                </div>
                {profile.identity.selfieVerified ? (
                  <span className="text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-lg border border-emerald-400/30 flex items-center gap-1 shrink-0">
                    <CheckCircle className="w-3 h-3" /> VERIFIED
                  </span>
                ) : (
                  <span className="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-lg border border-amber-400/30 shrink-0">
                    REQUIRED
                  </span>
                )}
              </div>

              {profile.identity.selfieVerified ? (
                <div className="flex items-center gap-3 p-2.5 bg-white/10 border border-white/10 rounded-xl">
                  <img
                    src={profile.identity.selfieUrl}
                    alt="Selfie"
                    className="w-12 h-12 rounded-lg object-cover border border-emerald-400 shrink-0"
                  />
                  <div className="flex-1 text-[11px] min-w-0">
                    <div className="text-emerald-300 font-bold">Biometric Match Passed</div>
                    <div className="text-slate-300 text-[10px] tabular-nums">
                      Confidence Score: {profile.identity.selfieConfidence || 98.4}% · Liveness Verified
                    </div>
                  </div>
                  <button
                    onClick={() => setShowSelfieModal(true)}
                    className="text-[11px] text-[#14B8A6] underline font-semibold hover:text-teal-200 cursor-pointer shrink-0"
                  >
                    Retake
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSelfieModal(true)}
                  className="w-full h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Open Camera &amp; Verify Selfie</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ================= STEP 3: CONTACT INFORMATION ================= */}
        {currentStep === 3 && (
          <div className="roomee-glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#0F766E]/20">
                <Phone className="w-4 h-4 text-teal-100" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  3. Contact Information
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Provide primary and backup contact methods for instant viewing notifications.
                </p>
              </div>
            </div>

            <div>
              <PhoneInput
                id="landlord-primary-phone"
                label="Primary Phone"
                required
                defaultCountryIso="KE"
                value={profile.contact.primaryPhone || profile.personal.phone}
                onChange={(val) => handleContactChange('primaryPhone', normalizePhoneToE164(val, 'KE') || val)}
              />
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-1 block">
                Used for instant SMS &amp; WhatsApp alerts when a tenant requests a viewing.
              </span>
            </div>

            <div>
              <PhoneInput
                id="landlord-alt-phone"
                label="Alternative Phone (Optional / Caretaker Backup)"
                defaultCountryIso="KE"
                value={profile.contact.alternativePhone}
                onChange={(val) => handleContactChange('alternativePhone', normalizePhoneToE164(val, 'KE') || val)}
              />
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-1 block">
                Backup number in case the primary phone is unreachable during viewing dispatch.
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Official Email <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                placeholder="david.koech.properties@gmail.com"
                value={profile.contact.email || profile.personal.email}
                onChange={(e) => handleContactChange('email', e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
              />
              <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] mt-1 block">
                Lease agreements, monthly payout statements, and escrow releases will be sent here.
              </span>
            </div>
          </div>
        )}

        {/* ================= STEP 4: PROPERTY OWNERSHIP/AUTHORITY ================= */}
        {currentStep === 4 && (
          <div className="roomee-glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#0F766E]/20">
                <Building2 className="w-4 h-4 text-teal-100" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  4. Property Ownership &amp; Authority
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Verify ownership or agency authorization to list properties on Roomee.
                </p>
              </div>
            </div>

            {/* Submitter Authority & Role */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Select Your Submitter Authority &amp; Role <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    'Owner',
                    'Landlord',
                    'Licensed Agent',
                    'Property Manager',
                    'Caretaker / Representative',
                    'Corporate / Real Estate Developer',
                  ] as OwnershipCapacity[]
                ).map((roleOption) => {
                  const active =
                    profile.propertyAuthority.ownershipCapacity === roleOption ||
                    (roleOption === 'Owner' &&
                      profile.propertyAuthority.ownershipCapacity === 'Sole Property Owner') ||
                    (roleOption === 'Property Manager' &&
                      profile.propertyAuthority.ownershipCapacity === 'Authorized Property Manager');
                  return (
                    <button
                      key={roleOption}
                      type="button"
                      onClick={() => {
                        handlePropertyChange('ownershipCapacity', roleOption);
                        const defaultDocByRole: Record<string, PropertyProofType> = {
                          Owner: 'Title Deed',
                          Landlord: 'Certificate of Lease',
                          'Licensed Agent': 'EARB Practicing Certificate & Agency Mandate',
                          'Property Manager': 'Property Management Contract',
                          'Caretaker / Representative': 'Caretaker Appointment Letter & Owner ID',
                          'Corporate / Real Estate Developer': 'Title Deed',
                        };
                        if (defaultDocByRole[roleOption]) {
                          handlePropertyChange('documentType', defaultDocByRole[roleOption]);
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 text-center min-h-[52px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F766E] text-white border-[#14B8A6] shadow-md shadow-[#0F766E]/20'
                          : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                      }`}
                    >
                      <UserCheck className={`w-3.5 h-3.5 ${active ? 'text-teal-200' : 'text-slate-400 dark:text-[#94A3B8]'}`} />
                      <span className="leading-tight">{roleOption}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Property / Estate Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Koech Serene Heights"
                  value={profile.propertyAuthority.estateName}
                  onChange={(e) => handlePropertyChange('estateName', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Land Ref (LR) / Title / License No. <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. LR 209/18492/Kilimani"
                  value={profile.propertyAuthority.lrNumber}
                  onChange={(e) => handlePropertyChange('lrNumber', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-mono font-medium tabular-nums"
                />
              </div>
            </div>

            {/* Document Proof Upload */}
            <div className="roomee-glass-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] block">
                    Upload Authorization &amp; Legal Evidence <span className="text-rose-500">*</span>
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                    Tailored for {profile.propertyAuthority.ownershipCapacity}
                  </span>
                </div>
                <select
                  value={profile.propertyAuthority.documentType}
                  onChange={(e) => handlePropertyChange('documentType', e.target.value)}
                  className="text-[11px] font-bold rounded-lg px-2.5 py-1.5 roomee-glass-input max-w-full"
                >
                  <option value="Title Deed">Title Deed</option>
                  <option value="Certificate of Lease">Certificate of Lease</option>
                  <option value="Land Registry Search / Title Record">Land Registry Search / Title Record</option>
                  <option value="Letter of Allotment">Letter of Allotment</option>
                  <option value="Lease / Landlord Authorization Letter">Lease / Landlord Authorization Letter</option>
                  <option value="EARB Practicing Certificate & Agency Mandate">EARB Practicing Certificate &amp; Mandate</option>
                  <option value="Property Management Contract">Property Management Contract</option>
                  <option value="Caretaker Appointment Letter & Owner ID">Caretaker Appointment Letter &amp; Owner ID</option>
                  <option value="Power of Attorney / Management Contract">Power of Attorney / Agreement</option>
                </select>
              </div>

              {profile.propertyAuthority.documentUrl ? (
                <div className="p-3 roomee-glass-card rounded-xl flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-5 h-5 text-[#14B8A6] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {profile.propertyAuthority.documentFileName || 'Official_Title_Deed.pdf'}
                      </div>
                      <div className="text-[10px] text-slate-400 dark:text-[#94A3B8] truncate">
                        {profile.propertyAuthority.documentType} · Attached
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePropertyChange('documentUrl', '')}
                    className="text-[11px] text-rose-500 font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="h-24 rounded-xl border-2 border-dashed border-slate-300 dark:border-white/20 flex flex-col items-center justify-center bg-white/50 dark:bg-white/5 p-3 text-center gap-1 hover:border-[#14B8A6]/50 transition-colors">
                  <label className="cursor-pointer flex flex-col items-center gap-1 text-slate-600 dark:text-slate-300">
                    <Upload className="w-5 h-5 text-slate-400 dark:text-[#94A3B8]" />
                    <span className="text-[11px] font-semibold">Upload PDF, PNG, or JPG copy of proof</span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleFileUpload(e.target.files?.[0], (dataUrl, fileName) => {
                          handlePropertyChange('documentUrl', dataUrl);
                          handlePropertyChange('documentFileName', fileName);
                        })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      handlePropertyChange('documentUrl', sampleDeedUrl);
                      handlePropertyChange('documentFileName', 'Official_Authority_Proof.pdf');
                    }}
                    className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] underline cursor-pointer"
                  >
                    Use Sample Document
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Physical Address / Road <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Argwings Kodhek Rd, Kilimani"
                  value={profile.propertyAuthority.propertyAddress}
                  onChange={(e) => handlePropertyChange('propertyAddress', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  County / Region
                </label>
                <select
                  value={profile.propertyAuthority.county}
                  onChange={(e) => handlePropertyChange('county', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                >
                  {KENYA_COUNTIES.map((county) => (
                    <option key={county.code} value={county.name}>
                      {county.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Property Category
                </label>
                <input
                  type="text"
                  placeholder="e.g. Modern Apartments"
                  value={profile.propertyAuthority.propertyType}
                  onChange={(e) => handlePropertyChange('propertyType', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Total Units to List
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={profile.propertyAuthority.unitsCount}
                  onChange={(e) => handlePropertyChange('unitsCount', parseInt(e.target.value, 10) || 1)}
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-mono font-medium tabular-nums"
                />
              </div>
            </div>

            {extraLandlordDocs.length > 0 && (
              <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-3">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Super Admin Landlord Document Rules
                </div>
                {extraLandlordDocs.map((doc) => {
                  const val = extraDocValues[doc.id] || { referenceNumber: '', fileName: '' };
                  return (
                    <div
                      key={doc.id}
                      className="p-3.5 rounded-2xl roomee-glass-card space-y-2"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                        {doc.label}{' '}
                        <span className={doc.required ? 'text-rose-500' : 'text-slate-400 dark:text-[#94A3B8] font-normal'}>
                          ({doc.required ? 'Required' : 'Optional'})
                        </span>
                      </div>
                      {doc.description && (
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{doc.description}</p>
                      )}
                      {doc.requiresReferenceNumber && (
                        <input
                          type="text"
                          value={val.referenceNumber}
                          onChange={(e) =>
                            setExtraDocValues((prev) => ({
                              ...prev,
                              [doc.id]: {
                                referenceNumber: e.target.value,
                                fileName: prev[doc.id]?.fileName || '',
                              },
                            }))
                          }
                          placeholder={`Reference / Serial No. for ${doc.label}`}
                          className="w-full h-10 px-3 rounded-xl roomee-glass-input font-mono text-xs font-medium"
                        />
                      )}
                      {doc.requiresFileUpload && doc.acceptedFormats !== 'REFERENCE_ONLY' && (
                        <label className="p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-white/50 dark:bg-white/5 cursor-pointer flex items-center justify-between text-xs text-slate-700 dark:text-slate-200">
                          <span className="truncate">{val.fileName || 'Upload PDF / image...'}</span>
                          <span className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] shrink-0">
                            {val.fileName ? 'Change' : 'Choose File'}
                          </span>
                          <input
                            type="file"
                            accept={doc.acceptedFormats === 'IMAGE_ONLY' ? 'image/*' : doc.acceptedFormats === 'PDF_ONLY' ? '.pdf' : 'image/*,.pdf'}
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setExtraDocValues((prev) => ({
                                  ...prev,
                                  [doc.id]: {
                                    referenceNumber: prev[doc.id]?.referenceNumber || '',
                                    fileName: file.name,
                                  },
                                }));
                              }
                            }}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 5: PAYMENT/PAYOUT SETUP ================= */}
        {currentStep === 5 && (
          <div className="roomee-glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#0F766E]/20">
                <CreditCard className="w-4 h-4 text-teal-100" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  5. Payment &amp; Payout Setup
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Configure where tenant escrow deposits and rent payments are remitted.
                </p>
              </div>
            </div>

            {/* Payout Method Toggle: M-Pesa vs Bank */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Primary Payout Method
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handlePayoutChange('method', 'mpesa')}
                  className={`h-12 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    profile.payout.method === 'mpesa'
                      ? 'border-[#14B8A6] bg-[#0F766E] text-white shadow-md shadow-[#0F766E]/20'
                      : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${profile.payout.method === 'mpesa' ? 'bg-emerald-300' : 'bg-emerald-500'}`} />
                  <span>M-Pesa (Instant)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePayoutChange('method', 'bank')}
                  className={`h-12 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    profile.payout.method === 'bank'
                      ? 'border-[#14B8A6] bg-[#0F766E] text-white shadow-md shadow-[#0F766E]/20'
                      : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                  <span>Bank Transfer</span>
                </button>
              </div>
            </div>

            {/* M-Pesa Details */}
            {profile.payout.method === 'mpesa' && (
              <div className="p-4 rounded-2xl bg-[#0F766E]/10 border border-[#14B8A6]/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6]">
                    Safaricom M-Pesa Remittance
                  </span>
                  <div className="flex items-center gap-1">
                    {(['Phone', 'Paybill', 'Till'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handlePayoutChange('mpesaType', t)}
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                          profile.payout.mpesaType === t
                            ? 'bg-[#0F766E] text-white'
                            : 'roomee-glass-card text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  {profile.payout.mpesaType === 'Phone' ? (
                    <PhoneInput
                      id="landlord-payout-mpesa-phone"
                      label="M-Pesa Phone Number"
                      required
                      defaultCountryIso="KE"
                      value={profile.payout.mpesaPhone || profile.personal.phone}
                      onChange={(val) => handlePayoutChange('mpesaPhone', normalizePhoneToE164(val, 'KE') || val)}
                    />
                  ) : (
                    <>
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        M-Pesa {profile.payout.mpesaType} Number <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 522522"
                        value={profile.payout.mpesaPhone}
                        onChange={(e) => handlePayoutChange('mpesaPhone', e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-mono font-medium tabular-nums"
                      />
                    </>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    M-Pesa Registered Account Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. David Kiprono Koech"
                    value={profile.payout.mpesaAccountName || `${profile.personal.firstName} ${profile.personal.lastName}`.trim()}
                    onChange={(e) => handlePayoutChange('mpesaAccountName', e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                  />
                </div>
              </div>
            )}

            {/* Bank Details */}
            {profile.payout.method === 'bank' && (
              <div className="p-4 rounded-2xl roomee-glass-card space-y-3">
                <span className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] block">
                  Commercial Bank Account Details
                </span>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Bank Name
                  </label>
                  <select
                    value={profile.payout.bankName}
                    onChange={(e) => handlePayoutChange('bankName', e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                  >
                    <option value="Equity Bank Kenya">Equity Bank Kenya</option>
                    <option value="KCB Bank Kenya">KCB Bank Kenya</option>
                    <option value="Standard Chartered Kenya">Standard Chartered Kenya</option>
                    <option value="NCBA Bank Kenya">NCBA Bank Kenya</option>
                    <option value="Co-operative Bank of Kenya">Co-operative Bank of Kenya</option>
                    <option value="Absa Bank Kenya">Absa Bank Kenya</option>
                    <option value="I&M Bank Kenya">I&amp;M Bank Kenya</option>
                    <option value="Stanbic Bank Kenya">Stanbic Bank Kenya</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Account Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 0180293849102"
                      value={profile.payout.bankAccountNumber}
                      onChange={(e) => handlePayoutChange('bankAccountNumber', e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-mono font-medium tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Account Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. David Kiprono Koech"
                      value={profile.payout.bankAccountName || `${profile.personal.firstName} ${profile.personal.lastName}`.trim()}
                      onChange={(e) => handlePayoutChange('bankAccountName', e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Branch Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kilimani Prestige Branch"
                    value={profile.payout.bankBranch}
                    onChange={(e) => handlePayoutChange('bankBranch', e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-medium"
                  />
                </div>
              </div>
            )}

            {/* Payout Schedule & KRA PIN */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Payout Schedule Preference
                </label>
                <select
                  value={profile.payout.payoutSchedule}
                  onChange={(e) => handlePayoutChange('payoutSchedule', e.target.value)}
                  className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-medium"
                >
                  <option value="Instant upon Escrow Release">Instant upon Escrow Release (Recommended)</option>
                  <option value="Weekly (Every Friday)">Weekly (Every Friday)</option>
                  <option value="Monthly (1st of Month)">Monthly (1st of Month)</option>
                </select>
              </div>

              {isRuleEnabled('kra_pin', true) && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Tax / KRA PIN {isRuleRequired('kra_pin', false) ? <span className="text-rose-500">*</span> : '(Optional)'}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. A009182391Z"
                    value={profile.payout.kraPin}
                    onChange={(e) => handlePayoutChange('kraPin', e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-mono uppercase font-medium"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= STEP 6: ACCOUNT REVIEW ================= */}
        {currentStep === 6 && (
          <div className="space-y-4">
            <div className="roomee-glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#0F766E]/20">
                    <CheckCircle className="w-4 h-4 text-teal-100" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                      6. Account Review
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                      Confirm your submitted details and accept platform rules.
                    </p>
                  </div>
                </div>

                {/* Account Status Badge */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[10px] font-mono font-bold uppercase">
                  <Clock className="w-3 h-3" />
                  <span>Status: {profile.status}</span>
                </div>
              </div>

              {/* Strict Notice regarding Verified Landlord badge */}
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
                <Lock className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Verified Landlord Badge Policy</span>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300/90 mt-0.5 leading-snug">
                    The <strong>Verified Landlord</strong> badge is not displayed until Roomee Trust &amp; Safety and the administrative team approve your title deed, national identity, and biometric match.
                  </p>
                </div>
              </div>

              {/* Review Section Cards */}
              <div className="space-y-3">
                {/* 1. Personal */}
                <div className="p-3.5 rounded-2xl roomee-glass-card flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider">
                      1. Personal Information
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 truncate">
                      {profile.personal.firstName} {profile.personal.middleName} {profile.personal.lastName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-[#94A3B8] truncate tabular-nums">
                      {profile.personal.phone} · {profile.personal.email}
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentStep(1)}
                    className="text-xs text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                {/* 2. Identity */}
                <div className="p-3.5 rounded-2xl roomee-glass-card flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider">
                      2. Identity Verification
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 flex flex-wrap items-center gap-2 tabular-nums">
                      <span>
                        {profile.identity.idType}:{' '}
                        {(() => {
                          const v = (profile.identity.idNumber || '').trim();
                          if (!v) return 'Not Provided';
                          if (v.includes('•') || v.length <= 4) return '••••';
                          return `${v.slice(0, 2)}••••${v.slice(-2)}`;
                        })()}
                      </span>
                      {profile.identity.selfieVerified && (
                        <span className="text-[9px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold px-1.5 py-0.5 rounded">
                          ✓ Biometric Match
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
                      Front &amp; Back copies uploaded
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentStep(2)}
                    className="text-xs text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                {/* 3. Contact */}
                <div className="p-3.5 rounded-2xl roomee-glass-card flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider">
                      3. Contact Information
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 tabular-nums truncate">
                      Primary: {profile.contact.primaryPhone || profile.personal.phone}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-[#94A3B8] truncate tabular-nums">
                      Alt: {profile.contact.alternativePhone || 'None'} · Email: {profile.contact.email || profile.personal.email}
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentStep(3)}
                    className="text-xs text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                {/* 4. Property Ownership */}
                <div className="p-3.5 rounded-2xl roomee-glass-card flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider">
                      4. Property Ownership &amp; Authority
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 truncate">
                      {profile.propertyAuthority.estateName} ({profile.propertyAuthority.ownershipCapacity})
                    </div>
                    <div className="text-xs text-slate-500 dark:text-[#94A3B8] truncate tabular-nums">
                      LR:{' '}
                      {(() => {
                        const lr = (profile.propertyAuthority.lrNumber || '').trim();
                        if (!lr) return 'Pending';
                        if (lr.includes('•') || lr.length <= 5) return lr;
                        return `${lr.slice(0, 3)}••••${lr.slice(-2)}`;
                      })()}{' '}
                      · {profile.propertyAuthority.unitsCount} Units · {profile.propertyAuthority.documentType}
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentStep(4)}
                    className="text-xs text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                {/* 5. Payment */}
                <div className="p-3.5 rounded-2xl roomee-glass-card flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider">
                      5. Payment / Payout Setup
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 truncate">
                      {profile.payout.method === 'mpesa' ? 'M-Pesa Payout' : `${profile.payout.bankName}`}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-[#94A3B8] font-mono truncate tabular-nums">
                      {profile.payout.method === 'mpesa'
                        ? `${(() => {
                            const p = (profile.payout.mpesaPhone || '').trim();
                            if (!p) return '••••';
                            if (p.includes('•') || p.length <= 6) return p;
                            return `${p.slice(0, 4)} ••• ${p.slice(-3)}`;
                          })()} (${profile.payout.mpesaAccountName})`
                        : `${(() => {
                            const b = (profile.payout.bankAccountNumber || '').trim();
                            if (!b) return '••••';
                            if (b.includes('•') || b.length <= 4) return b;
                            return `••••${b.slice(-4)}`;
                          })()} (${profile.payout.bankAccountName})`}
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentStep(5)}
                    className="text-xs text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>

              {/* Exact Required Legal Acceptance Checkboxes */}
              <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block">
                  Mandatory Legal Compliance &amp; Rules Acceptance <span className="text-rose-500">*</span>
                </span>

                {/* 1. Terms */}
                <div className="flex items-start gap-3 p-3 rounded-2xl roomee-glass-card hover:border-[#14B8A6]/40 transition-colors">
                  <input
                    type="checkbox"
                    id="accept-terms"
                    checked={profile.legalAcceptance.acceptedTerms}
                    onChange={() => handleLegalToggle('acceptedTerms')}
                    className="w-4 h-4 rounded mt-0.5 accent-[#0F766E] cursor-pointer shrink-0"
                  />
                  <div className="flex-1 text-xs">
                    <label htmlFor="accept-terms" className="font-semibold text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
                      I accept the Roomee Landlord Terms of Service
                    </label>
                    <p className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                      Governs listing rights, escrow holding, transaction fees, and automated lease agreements.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLegalModalType('terms')}
                    className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
                  >
                    <span>Read</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                {/* 2. Privacy Policy */}
                <div className="flex items-start gap-3 p-3 rounded-2xl roomee-glass-card hover:border-[#14B8A6]/40 transition-colors">
                  <input
                    type="checkbox"
                    id="accept-privacy"
                    checked={profile.legalAcceptance.acceptedPrivacy}
                    onChange={() => handleLegalToggle('acceptedPrivacy')}
                    className="w-4 h-4 rounded mt-0.5 accent-[#0F766E] cursor-pointer shrink-0"
                  />
                  <div className="flex-1 text-xs">
                    <label htmlFor="accept-privacy" className="font-semibold text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
                      I accept the Roomee Privacy Policy
                    </label>
                    <p className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                      Complies with the Data Protection Act. ID and title documents are securely encrypted.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLegalModalType('privacy')}
                    className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
                  >
                    <span>Read</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                {/* 3. Landlord Rules */}
                <div className="flex items-start gap-3 p-3 rounded-2xl border border-[#14B8A6]/40 bg-[#0F766E]/10 hover:bg-[#0F766E]/15 transition-colors">
                  <input
                    type="checkbox"
                    id="accept-landlord-rules"
                    checked={profile.legalAcceptance.acceptedLandlordRules}
                    onChange={() => handleLegalToggle('acceptedLandlordRules')}
                    className="w-4 h-4 rounded mt-0.5 accent-[#0F766E] cursor-pointer shrink-0"
                  />
                  <div className="flex-1 text-xs">
                    <label htmlFor="accept-landlord-rules" className="font-bold text-slate-900 dark:text-[#F8FAFC] cursor-pointer flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-[#14B8A6]" />
                      <span>I agree to abide by the Official Landlord Rules</span>
                    </label>
                    <p className="text-[10px] text-slate-600 dark:text-[#94A3B8] mt-0.5">
                      Mandates truthful listing photos, zero-discrimination, prompt viewing access, and verified title authorization.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLegalModalType('rules')}
                    className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
                  >
                    <span>View Rules</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Submit Action */}
            <button
              onClick={handleSubmitForReview}
              disabled={isSubmitting}
              className={`w-full h-14 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-xl transition-colors cursor-pointer ${
                isSubmitting
                  ? 'bg-slate-600 text-slate-300 cursor-wait'
                  : 'bg-[#0F766E] hover:bg-[#115E59] text-white shadow-[#0F766E]/25'
              }`}
            >
              {isSubmitting ? (
                <span>Submitting Application to Compliance...</span>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 text-teal-200" />
                  <span>Submit Application for Verification</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Step Navigation Bar */}
        {currentStep < 6 && (
          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              onClick={handleBack}
              className="h-11 px-4 rounded-xl roomee-glass-card hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <button
              onClick={handleNext}
              className="h-11 px-6 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-[#0F766E]/25 transition-colors cursor-pointer"
            >
              <span>Continue to Step {currentStep + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Legal Modals */}
      {legalModalType && (
        <LandlordRulesModal
          type={legalModalType}
          onClose={() => setLegalModalType(null)}
          onAccept={() => {
            if (legalModalType === 'rules') handleLegalToggle('acceptedLandlordRules');
            if (legalModalType === 'terms') handleLegalToggle('acceptedTerms');
            if (legalModalType === 'privacy') handleLegalToggle('acceptedPrivacy');
          }}
          isAccepted={
            (legalModalType === 'rules' && profile.legalAcceptance.acceptedLandlordRules) ||
            (legalModalType === 'terms' && profile.legalAcceptance.acceptedTerms) ||
            (legalModalType === 'privacy' && profile.legalAcceptance.acceptedPrivacy)
          }
        />
      )}

      {/* Selfie Biometric Verification Modal */}
      {showSelfieModal && (
        <SelfieVerificationModal
          existingSelfieUrl={profile.identity.selfieUrl}
          onClose={() => setShowSelfieModal(false)}
          onVerified={(url, confidence) => {
            handleIdentityChange('selfieUrl', url);
            handleIdentityChange('selfieVerified', true);
            handleIdentityChange('selfieConfidence', confidence);
          }}
        />
      )}
    </div>
  );
};
