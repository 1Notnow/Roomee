import React, { useState, useEffect, useRef } from 'react';
import { UserRole } from '../../types/index.ts';
import { LegalModal } from './LegalModal.tsx';
import { PhoneInput } from '../common/PhoneInput.tsx';
import {
  authClient,
  AuthSessionUser,
  RoleDirectoryInfo,
} from '../../services/authClient.ts';
import {
  webauthnClient,
  BiometricSupportInfo,
  LocalBiometricPasskeyMeta,
} from '../../services/webauthnClient.ts';
import {
  ArrowRight,
  Check,
  AlertCircle,
  ArrowLeft,
  RotateCcw,
  UserPlus,
  LogIn,
  ShieldCheck,
  KeyRound,
  Lock,
  Smartphone,
  Home,
  Building2,
  User,
  Briefcase,
  Landmark,
  Eye,
  EyeOff,
  Mail,
  CheckCircle2,
  X,
  Fingerprint,
  ScanFace,
  Trash2,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { useFirebase } from '../../context/FirebaseContext.tsx';
import { useCmsContent } from '../../context/CmsContentContext.tsx';

import {
  VerifyEmailView,
  EmailVerificationDispatchMeta,
  EmailVerifiedResult,
} from './VerifyEmailView.tsx';
import { EmailVerifiedView, EmailVerifiedPayload } from './EmailVerifiedView.tsx';

interface AuthenticationViewProps {
  initialRole?: string;
  initialResetToken?: string;
  initialVerifyEmailToken?: string;
  onLoginAs: (role: UserRole, user?: AuthSessionUser | null) => void;
  onBrowseGuest?: () => void;
  onNewUserRegistered?: (phone: string) => void;
  onReplayOnboarding?: () => void;
  onClose?: () => void;
}

const FALLBACK_ROLES: RoleDirectoryInfo[] = [
  {
    role: 'HUNTER',
    title: 'Hunter',
    portalCategory: 'MARKETPLACE',
    description: 'Browse verified listings, 360° tours, market insights, and instant viewing bookings.',
    accountEmail: 'mohammed.k@roomee.co.ke',
    phoneHint: '+254712345678',
    hasPasswordSet: false,
    isStaffRole: false,
  },
  {
    role: 'AGENT',
    title: 'Real Estate Agent',
    portalCategory: 'MARKETPLACE',
    description: 'Manage agency portfolio, client leads, property viewings, and commissions.',
    accountEmail: 'sarah.wambui@primehomes.co.ke',
    phoneHint: '+254733445512',
    hasPasswordSet: false,
    isStaffRole: false,
  },
  {
    role: 'LANDLORD',
    title: 'Landlord / Owner',
    portalCategory: 'MARKETPLACE',
    description: 'List properties, manage units, issue leases, and receive rent disbursements.',
    accountEmail: 'peter@sunriseproperties.co.ke',
    phoneHint: '+254722112233',
    hasPasswordSet: false,
    isStaffRole: false,
  },
  {
    role: 'FINANCE_ADMIN',
    title: 'Finance Controller',
    portalCategory: 'ADMINISTRATION',
    description: 'Audit multi-gateway payouts, ledger reconciliations, and landlord settlements.',
    accountEmail: 'finance@roomee.co.ke',
    phoneHint: '+254700000002',
    hasPasswordSet: false,
    isStaffRole: true,
  },
  {
    role: 'SUPER_ADMIN',
    title: 'Super Admin',
    portalCategory: 'ADMINISTRATION',
    description: 'Full platform governance, KYC document policies, CMS pages, and RBAC security.',
    accountEmail: 'admin@roomee.co.ke',
    phoneHint: '+254700000001',
    hasPasswordSet: false,
    isStaffRole: true,
  },
];

const getRoleIcon = (role: string) => {
  switch (role) {
    case 'HUNTER':
      return <Home className="w-4 h-4" />;
    case 'TENANT':
      return <KeyRound className="w-4 h-4" />;
    case 'LANDLORD':
      return <Building2 className="w-4 h-4" />;
    case 'CARETAKER':
    case 'HOST':
      return <User className="w-4 h-4" />;
    case 'AGENT':
      return <Briefcase className="w-4 h-4" />;
    case 'FINANCE_ADMIN':
      return <Landmark className="w-4 h-4" />;
    default:
      return <ShieldCheck className="w-4 h-4" />;
  }
};

export const mapBackendRoleToUiRole = (backendRole?: string): UserRole => {
  const r = String(backendRole || '').toUpperCase();
  if (r === 'TENANT') return 'tenant';
  if (r === 'HOST' || r === 'CARETAKER') return 'host';
  if (r === 'LANDLORD' || r === 'PROPERTY_MANAGER') return 'landlord';
  if (r === 'AGENT') return 'agent';
  if (r.includes('ADMIN')) return 'admin';
  return 'hunter';
};

export const AuthenticationView: React.FC<AuthenticationViewProps> = ({
  initialRole,
  initialResetToken,
  initialVerifyEmailToken,
  onLoginAs,
  onBrowseGuest,
  onNewUserRegistered,
  onReplayOnboarding,
  onClose,
}) => {
  const { isDark } = useTheme();
  const { signInWithGoogle, isSigningIn: isGoogleSigningIn } = useFirebase();
  const { cms, openPublicPage } = useCmsContent();

  const [roleDirectories, setRoleDirectories] = useState<RoleDirectoryInfo[]>(FALLBACK_ROLES);
  const [selectedPortalRole, setSelectedPortalRole] = useState<string>(() => {
    const upper = initialRole ? initialRole.toUpperCase() : 'HUNTER';
    const normalized = upper === 'ADMIN' ? 'SUPER_ADMIN' : upper;
    return ['HUNTER', 'AGENT', 'LANDLORD', 'FINANCE_ADMIN', 'SUPER_ADMIN'].includes(normalized)
      ? normalized
      : 'HUNTER';
  });
  const [portalCategoryTab, setPortalCategoryTab] = useState<'MARKETPLACE' | 'ADMINISTRATION'>(() => {
    const upper = initialRole ? initialRole.toUpperCase() : '';
    return upper === 'ADMIN' || upper === 'SUPER_ADMIN' || upper === 'FINANCE_ADMIN'
      ? 'ADMINISTRATION'
      : 'MARKETPLACE';
  });
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [authMethod, setAuthMethod] = useState<'password' | 'otp' | 'biometrics'>('password');
  const [biometricSupport, setBiometricSupport] = useState<BiometricSupportInfo | null>(null);
  const [enrolledPasskeys, setEnrolledPasskeys] = useState<LocalBiometricPasskeyMeta[]>([]);
  const [biometricSubMode, setBiometricSubMode] = useState<'unlock' | 'enroll'>('unlock');
  const [enrollWithBiometricsOnLogin, setEnrollWithBiometricsOnLogin] = useState<boolean>(false);
  const [authStep, setAuthStep] = useState<
    'credentials' | 'otp_verify' | 'verify_email' | 'email_verified' | 'forgot_request' | 'reset_confirm'
  >(
    initialVerifyEmailToken
      ? 'email_verified'
      : initialResetToken
      ? 'reset_confirm'
      : 'credentials'
  );

  // Password / Claim Credential fields
  const [identifier, setIdentifier] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Phone OTP / Registration fields
  const [phoneValue, setPhoneValue] = useState<string>('');
  const [phoneValidation, setPhoneValidation] = useState<{
    valid: boolean;
    e164: string | null;
    error?: string;
  }>({ valid: false, e164: null });
  const [fullName, setFullName] = useState<string>('');
  const [emailAddress, setEmailAddress] = useState<string>('');

  // OTP state
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpCountdown, setOtpCountdown] = useState<number>(30);
  const [isResendActive, setIsResendActive] = useState<boolean>(false);
  const [sandboxOtpHint, setSandboxOtpHint] = useState<string | null>(null);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Post-registration Email Verification state
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string>('');
  const [pendingVerificationMaskedEmail, setPendingVerificationMaskedEmail] = useState<string>('');
  const [verificationDispatchMeta, setVerificationDispatchMeta] =
    useState<EmailVerificationDispatchMeta | null>(null);
  const [verifiedEmailResult, setVerifiedEmailResult] = useState<EmailVerifiedPayload | null>(null);
  const [verifyEmailExternalError, setVerifyEmailExternalError] = useState<string | null>(null);
  const [verifyEmailExternalErrorCode, setVerifyEmailExternalErrorCode] = useState<string | null>(
    null
  );
  const [needsEmailVerificationPrompt, setNeedsEmailVerificationPrompt] = useState<{
    email: string;
    maskedEmail?: string;
    expiresAt?: string | null;
    serverTime?: string;
  } | null>(null);

  // Forgot Password / Email Reset Link state
  const [resetEmail, setResetEmail] = useState<string>('');
  const [resetDispatchInfo, setResetDispatchInfo] = useState<{
    message: string;
    maskedEmail: string;
    emailTransportConfigured: boolean;
    emailDispatched: boolean;
    expiresInMinutes: number;
  } | null>(null);
  const [activeResetToken, setActiveResetToken] = useState<string>(initialResetToken || '');
  const [manualTokenInput, setManualTokenInput] = useState<string>(initialResetToken || '');
  const [verifiedResetMeta, setVerifiedResetMeta] = useState<{
    role: string;
    maskedEmail: string;
    expiresAt: string;
  } | null>(null);
  const [newResetPassword, setNewResetPassword] = useState<string>('');
  const [confirmResetPassword, setConfirmResetPassword] = useState<string>('');
  const [resetOtpSent, setResetOtpSent] = useState<boolean>(false);
  const [resetOtpHint, setResetOtpHint] = useState<string | null>(null);
  const [resetOtpCode, setResetOtpCode] = useState<string>('');
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Feedback state
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [legalModalType, setLegalModalType] = useState<'terms' | 'privacy' | null>(null);

  const loadRoles = async () => {
    try {
      const data = await authClient.getRoleDirectories();
      if (data.success && Array.isArray(data.roles) && data.roles.length > 0) {
        const scoped = data.roles.filter((r: RoleDirectoryInfo) =>
          ['HUNTER', 'AGENT', 'LANDLORD', 'FINANCE_ADMIN', 'SUPER_ADMIN'].includes(r.role)
        );
        if (scoped.length > 0) {
          setRoleDirectories(scoped);
        }
      }
    } catch {
      // Keep fallback role structure if server is temporarily unavailable
    }
  };

  useEffect(() => {
    loadRoles();
    webauthnClient.checkBiometricSupport().then(setBiometricSupport).catch(() => {});
  }, []);

  useEffect(() => {
    setEnrolledPasskeys(webauthnClient.getLocalBiometricPasskeys(selectedPortalRole));
  }, [selectedPortalRole]);

  const activeDirectory =
    roleDirectories.find((r) => r.role === selectedPortalRole) || roleDirectories[0];

  // Keep identifier cleanly aligned when switching roles without leaking another role's credentials
  useEffect(() => {
    setErrorMessage(null);
    setSuccessBanner(null);
    setNeedsEmailVerificationPrompt(null);
    setPassword('');
    setConfirmPassword('');
    if (
      !initialResetToken &&
      !initialVerifyEmailToken &&
      authStep !== 'email_verified' &&
      authStep !== 'verify_email'
    ) {
      setAuthStep('credentials');
    }
    setResetDispatchInfo(null);
    setResetOtpSent(false);
    setResetOtpHint(null);
    setResetOtpCode('');
    setOtpDigits(['', '', '', '', '', '']);
    setSandboxOtpHint(null);
    if (activeDirectory) {
      setIdentifier(activeDirectory.accountEmail);
      setResetEmail(activeDirectory.accountEmail);
      if (mode === 'login') {
        setPhoneValue(activeDirectory.phoneHint);
      }
      if (activeDirectory.isStaffRole && mode === 'register') {
        setMode('login');
      }
    }
  }, [selectedPortalRole, roleDirectories.length]);

  useEffect(() => {
    if (initialVerifyEmailToken) {
      setVerifiedEmailResult(null);
      setAuthStep('email_verified');
    }
  }, [initialVerifyEmailToken]);

  // Verify email reset link token automatically when arriving from a reset link
  useEffect(() => {
    if (!initialResetToken) return;
    let active = true;
    setActiveResetToken(initialResetToken);
    setIsLoading(true);
    setLoadingMessage('Verifying secure password reset link...');
    authClient
      .verifyPasswordResetToken(initialResetToken, initialRole)
      .then((res) => {
        if (!active) return;
        if (res.ok && res.valid) {
          setVerifiedResetMeta({
            role: res.role,
            maskedEmail: res.maskedEmail,
            expiresAt: res.expiresAt,
          });
          if (res.role) setSelectedPortalRole(res.role);
          setAuthStep('reset_confirm');
        } else {
          setErrorMessage(res.error || 'Reset link is invalid or expired.');
          setAuthStep('forgot_request');
        }
      })
      .catch(() => {
        if (active) {
          setErrorMessage('Could not verify reset link.');
          setAuthStep('forgot_request');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialResetToken, initialRole]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (authStep === 'otp_verify' && otpCountdown > 0) {
      timer = setInterval(() => {
        setOtpCountdown((prev) => {
          if (prev <= 1) {
            setIsResendActive(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [authStep, otpCountdown]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMessage('Enter the email address or E.164 phone number for this role.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    const isClaimFlow =
      activeDirectory &&
      !activeDirectory.hasPasswordSet &&
      cleanId.toLowerCase() === activeDirectory.accountEmail.toLowerCase();

    if (isClaimFlow && confirmPassword !== password) {
      setErrorMessage('Passwords do not match. Confirm your new role password.');
      return;
    }

    setIsLoading(true);
    try {
      if (isClaimFlow) {
        setLoadingMessage(`Securing ${activeDirectory.title} credentials...`);
        const res = await authClient.claimRoleCredential({
          role: selectedPortalRole,
          identifier: cleanId,
          password,
        });
        if (!res.ok || !res.success || !res.user) {
          setErrorMessage(res.error || 'Could not claim credentials for this role.');
          return;
        }
        await loadRoles();
        if (enrollWithBiometricsOnLogin) {
          setLoadingMessage(`Registering ${biometricSupport?.biometricLabel || 'Biometrics'} for ${activeDirectory.title}...`);
          const bioReg = await webauthnClient.registerDevicePasskey({
            expectedRole: selectedPortalRole,
            authToken: res.token,
          });
          setEnrolledPasskeys(webauthnClient.getLocalBiometricPasskeys(selectedPortalRole));
          if (!bioReg.success && bioReg.error) {
            setErrorMessage(bioReg.error);
            return;
          }
        }
        onLoginAs(mapBackendRoleToUiRole(res.user.role), res.user);
        return;
      }

      setLoadingMessage(`Verifying ${activeDirectory.title} credentials...`);
      setNeedsEmailVerificationPrompt(null);
      const res = await authClient.loginWithCredentials({
        identifier: cleanId,
        password,
        expectedRole: selectedPortalRole,
      });

      if (!res.ok || !res.success || !res.user) {
        if (res.code === 'EMAIL_NOT_VERIFIED') {
          const emailGuess = cleanId.includes('@') ? cleanId : '';
          setNeedsEmailVerificationPrompt({
            email: emailGuess,
            maskedEmail: res.maskedEmail,
            expiresAt: res.verificationExpiresAt,
            serverTime: res.serverTime,
          });
        }
        setErrorMessage(res.error || `Invalid credentials for ${activeDirectory.title}.`);
        return;
      }

      if (enrollWithBiometricsOnLogin) {
        setLoadingMessage(`Enrolling ${biometricSupport?.biometricLabel || 'Device Biometrics'}...`);
        const bioReg = await webauthnClient.registerDevicePasskey({
          expectedRole: selectedPortalRole,
          authToken: res.token,
        });
        setEnrolledPasskeys(webauthnClient.getLocalBiometricPasskeys(selectedPortalRole));
        if (!bioReg.success && bioReg.error) {
          setErrorMessage(bioReg.error);
          return;
        }
      }

      onLoginAs(mapBackendRoleToUiRole(res.user.role), res.user);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to verify credentials with authentication service.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBiometricSignIn = async () => {
    setErrorMessage(null);
    setSuccessBanner(null);
    setIsLoading(true);
    setLoadingMessage(
      `Prompting ${biometricSupport?.biometricLabel || 'Fingerprint / Face ID'} for ${activeDirectory?.title}...`
    );

    try {
      const bioRes = await webauthnClient.authenticateWithBiometrics({
        expectedRole: selectedPortalRole,
        identifier: identifier.trim() || undefined,
      });
      if (!bioRes.success || !bioRes.user) {
        if (bioRes.code === 'PASSKEY_NOT_FOUND') {
          setAuthMethod('biometrics');
          setBiometricSubMode('enroll');
        }
        setErrorMessage(bioRes.error || 'Biometric sign-in failed.');
        return;
      }
      onLoginAs(mapBackendRoleToUiRole(bioRes.user.role), bioRes.user);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Biometric verification failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGooglePopupSignIn = async (actionMode?: 'login' | 'register') => {
    const resolvedMode = actionMode || mode;
    setErrorMessage(null);
    setSuccessBanner(null);
    setIsLoading(true);
    setLoadingMessage(
      resolvedMode === 'register'
        ? `Registering ${activeDirectory?.title || 'Roomee'} account with Gmail / Google...`
        : `Connecting Gmail / Google account for ${activeDirectory?.title || 'Roomee'}...`
    );
    try {
      const { idToken } = await signInWithGoogle(selectedPortalRole);
      const res = await authClient.firebaseGoogleSignIn({
        idToken,
        expectedRole: selectedPortalRole,
        mode: resolvedMode,
        phoneE164: phoneValidation.valid && phoneValidation.e164 ? phoneValidation.e164 : undefined,
      });
      if (!res.ok || !res.success || !res.user) {
        setErrorMessage(res.error || 'Could not complete Google Sign-In.');
        return;
      }
      if (res.isNewAccount && onNewUserRegistered && res.user.phoneE164) {
        onNewUserRegistered(res.user.phoneE164);
      }
      onLoginAs(mapBackendRoleToUiRole(res.user.role), res.user);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.includes('popup-closed-by-user')) {
        setErrorMessage('Google sign-in popup was closed before completing authentication.');
      } else {
        setErrorMessage(msg || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnrollBiometricsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessBanner(null);

    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMessage('Enter the email address or phone number for this portal account.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Enter your password (min 6 chars) to authorize biometric enrollment.');
      return;
    }

    setIsLoading(true);
    try {
      let authRes: any;
      if (isFirstRunClaim) {
        setLoadingMessage(`Securing ${activeDirectory?.title} credentials...`);
        authRes = await authClient.claimRoleCredential({
          role: selectedPortalRole,
          identifier: cleanId,
          password,
        });
        if (authRes.ok && authRes.success) {
          await loadRoles();
        }
      } else {
        setLoadingMessage(`Verifying ${activeDirectory?.title} credentials...`);
        authRes = await authClient.loginWithCredentials({
          identifier: cleanId,
          password,
          expectedRole: selectedPortalRole,
        });
      }

      if (!authRes?.ok || !authRes?.success || !authRes?.user || !authRes?.token) {
        setErrorMessage(authRes?.error || 'Could not verify account credentials for biometric setup.');
        return;
      }

      setLoadingMessage(
        `Waiting for ${biometricSupport?.biometricLabel || 'Fingerprint / Face ID'} confirmation...`
      );
      const regRes = await webauthnClient.registerDevicePasskey({
        expectedRole: selectedPortalRole,
        authToken: authRes.token,
      });
      setEnrolledPasskeys(webauthnClient.getLocalBiometricPasskeys(selectedPortalRole));

      if (!regRes.success) {
        setErrorMessage(regRes.error || 'Biometric registration was not completed.');
        return;
      }

      onLoginAs(mapBackendRoleToUiRole(authRes.user.role), authRes.user);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not enroll device biometrics.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpOrRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setNeedsEmailVerificationPrompt(null);

    if (!phoneValidation.valid || !phoneValidation.e164) {
      setErrorMessage(
        phoneValidation.error || 'Enter a valid phone number (e.g. 0712345678 or +254712345678).'
      );
      return;
    }

    setIsLoading(true);
    try {
      if (mode === 'register') {
        if (activeDirectory?.isStaffRole) {
          setErrorMessage('Staff and administrator roles cannot be self-registered.');
          setIsLoading(false);
          return;
        }
        if (!fullName.trim()) {
          setErrorMessage('Please enter your full name.');
          setIsLoading(false);
          return;
        }
        if (!emailAddress.includes('@')) {
          setErrorMessage('Please enter a valid email address.');
          setIsLoading(false);
          return;
        }
        const cleanPassword = password.trim();
        if (!cleanPassword) {
          setErrorMessage('Please enter a password (at least 6 characters).');
          setIsLoading(false);
          return;
        }
        if (cleanPassword.length < 6) {
          setErrorMessage('Password must be at least 6 characters.');
          setIsLoading(false);
          return;
        }
        if (cleanPassword.length > 128) {
          setErrorMessage('Password must not exceed 128 characters.');
          setIsLoading(false);
          return;
        }
        setLoadingMessage(`Creating ${activeDirectory?.title} account & sending verification email...`);
        const regRes = await authClient.register({
          fullName: fullName.trim(),
          email: emailAddress.trim(),
          phone: phoneValidation.e164,
          password: cleanPassword,
          role: selectedPortalRole,
        });
        if (!regRes.ok || !regRes.success) {
          setErrorMessage(regRes.error || 'Registration failed.');
          setIsLoading(false);
          return;
        }

        // Transition immediately to VerifyEmailView (no active session until email link is verified)
        setPendingVerificationEmail(emailAddress.trim());
        setPendingVerificationMaskedEmail(regRes.maskedEmail || emailAddress.trim());
        setVerificationDispatchMeta({
          message: regRes.message,
          maskedEmail: regRes.maskedEmail,
          emailTransportConfigured: Boolean(regRes.emailTransportConfigured),
          emailDispatched: Boolean(regRes.emailDispatched),
          previewVerificationCode: regRes.previewVerificationCode,
          expiresAt: regRes.expiresAt,
          expiresInSeconds: regRes.expiresInSeconds,
          expiresInMinutes: regRes.expiresInMinutes,
          serverTime: regRes.serverTime,
        });
        setVerifiedEmailResult(null);
        setVerifyEmailExternalError(null);
        setVerifyEmailExternalErrorCode(null);
        setPassword('');
        setAuthStep('verify_email');
        if (onNewUserRegistered) {
          onNewUserRegistered(phoneValidation.e164);
        }
        return;
      }

      setLoadingMessage('Sending 6-digit SMS verification code...');
      const otpRes = await authClient.sendOtp(
        phoneValidation.e164,
        'KE',
        'LOGIN',
        undefined,
        selectedPortalRole
      );
      if (!otpRes.success) {
        if ((otpRes as any).code === 'EMAIL_NOT_VERIFIED') {
          setNeedsEmailVerificationPrompt({
            email: '',
            maskedEmail: (otpRes as any).maskedEmail,
            expiresAt: (otpRes as any).verificationExpiresAt,
            serverTime: (otpRes as any).serverTime,
          });
        }
        setErrorMessage(otpRes.error || 'Failed to send verification code.');
        setIsLoading(false);
        return;
      }

      setSandboxOtpHint(otpRes.sandboxCode || otpRes.devPreviewCode || null);
      setOtpDigits(['', '', '', '', '', '']);
      setOtpCountdown(30);
      setIsResendActive(false);
      setAuthStep('otp_verify');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to connect to authentication service.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const newDigits = [...otpDigits];
    newDigits[index] = val.slice(-1);
    setOtpDigits(newDigits);
    setErrorMessage(null);

    if (val && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length > 0) {
      const newDigits = [...otpDigits];
      for (let i = 0; i < 6; i++) {
        newDigits[i] = pasted[i] || '';
      }
      setOtpDigits(newDigits);
      otpInputRefs.current[Math.min(pasted.length, 5)]?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullCode = otpDigits.join('');
    if (fullCode.length < 6) {
      setErrorMessage('Please enter all 6 digits of your verification code.');
      return;
    }

    const e164 = phoneValidation.e164 || phoneValue;
    setIsLoading(true);
    setLoadingMessage('Verifying OTP code & issuing role token...');
    setErrorMessage(null);

    try {
      const res = await authClient.verifyOtp(e164, 'KE', fullCode, selectedPortalRole);
      if (!res.verified) {
        setErrorMessage(res.error || 'Invalid or expired OTP code.');
        setIsLoading(false);
        return;
      }

      const user: AuthSessionUser | undefined = res.user;
      if (!user) {
        if (onNewUserRegistered) {
          onNewUserRegistered(e164);
        } else {
          onLoginAs(mapBackendRoleToUiRole(selectedPortalRole), null);
        }
        return;
      }

      onLoginAs(mapBackendRoleToUiRole(user.role), user);
    } catch (err: any) {
      setErrorMessage(err?.message || 'OTP verification failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!isResendActive || !phoneValidation.e164) return;
    setIsLoading(true);
    setLoadingMessage('Resending verification code...');
    setErrorMessage(null);
    try {
      const otpRes = await authClient.sendOtp(
        phoneValidation.e164,
        'KE',
        'LOGIN',
        undefined,
        selectedPortalRole
      );
      if (otpRes.success) {
        setSandboxOtpHint(otpRes.sandboxCode || otpRes.devPreviewCode || null);
        setOtpDigits(['', '', '', '', '', '']);
        setOtpCountdown(30);
        setIsResendActive(false);
      } else {
        setErrorMessage(otpRes.error || 'Failed to resend code.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to resend verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenForgotPassword = () => {
    setErrorMessage(null);
    setSuccessBanner(null);
    setResetDispatchInfo(null);
    setResetOtpSent(false);
    setResetOtpHint(null);
    setResetOtpCode('');
    setManualTokenInput('');
    setResetEmail(
      identifier.trim().includes('@')
        ? identifier.trim()
        : activeDirectory?.accountEmail || ''
    );
    setAuthStep('forgot_request');
  };

  const handleRequestResetLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessBanner(null);

    const cleanEmail = resetEmail.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address for this portal.');
      return;
    }

    setIsLoading(true);
    setLoadingMessage('Issuing secure password reset link...');
    try {
      const res = await authClient.requestPasswordReset(cleanEmail, selectedPortalRole);
      if (!res.ok || !res.success) {
        setErrorMessage(res.error || 'Could not initiate password reset.');
        return;
      }
      setResetDispatchInfo({
        message: res.message,
        maskedEmail: res.maskedEmail,
        emailTransportConfigured: Boolean(res.emailTransportConfigured),
        emailDispatched: Boolean(res.emailDispatched),
        expiresInMinutes: res.expiresInMinutes || 15,
      });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to contact password reset service.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyManualResetToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const token = manualTokenInput.trim();
    if (!token) {
      setErrorMessage('Paste the reset token from your email.');
      return;
    }

    setIsLoading(true);
    setLoadingMessage('Validating reset link token...');
    try {
      const res = await authClient.verifyPasswordResetToken(token, selectedPortalRole);
      if (!res.ok || !res.valid) {
        setErrorMessage(res.error || 'Invalid or expired reset token.');
        return;
      }
      setActiveResetToken(token);
      setVerifiedResetMeta({
        role: res.role,
        maskedEmail: res.maskedEmail,
        expiresAt: res.expiresAt,
      });
      setNewResetPassword('');
      setConfirmResetPassword('');
      setAuthStep('reset_confirm');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not validate reset token.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendResetOtpFallback = async () => {
    setErrorMessage(null);
    const phoneTarget = activeDirectory?.phoneHint || phoneValidation.e164 || phoneValue;
    if (!phoneTarget) {
      setErrorMessage('No verified phone number available for this portal.');
      return;
    }
    setIsLoading(true);
    setLoadingMessage('Sending SMS OTP authorization code...');
    try {
      const otpRes = await authClient.sendOtp(phoneTarget, 'KE', 'LOGIN', undefined, selectedPortalRole);
      if (!otpRes.success) {
        setErrorMessage(otpRes.error || 'Failed to send SMS authorization code.');
        return;
      }
      setResetOtpSent(true);
      setResetOtpHint(otpRes.sandboxCode || otpRes.devPreviewCode || null);
      setResetOtpCode('');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to send SMS code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyResetOtpFallback = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const code = resetOtpCode.replace(/\D/g, '');
    if (code.length < 6) {
      setErrorMessage('Enter the 6-digit SMS code to authorize password reset.');
      return;
    }
    const phoneTarget = activeDirectory?.phoneHint || phoneValidation.e164 || phoneValue;
    setIsLoading(true);
    setLoadingMessage('Authorizing reset token via SMS OTP...');
    try {
      const res = await authClient.authorizePasswordResetViaOtp({
        phone: phoneTarget,
        countryIso: 'KE',
        code,
        expectedRole: selectedPortalRole,
      });
      if (!res.ok || !res.verified || !res.resetToken) {
        setErrorMessage(res.error || 'SMS verification failed.');
        return;
      }
      setActiveResetToken(res.resetToken);
      setVerifiedResetMeta({
        role: res.role,
        maskedEmail: res.maskedEmail,
        expiresAt: res.expiresAt,
      });
      setNewResetPassword('');
      setConfirmResetPassword('');
      setAuthStep('reset_confirm');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not authorize password reset.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (newResetPassword.length < 6) {
      setErrorMessage('New password must be at least 6 characters.');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setErrorMessage('Passwords do not match. Confirm your new password.');
      return;
    }
    if (!activeResetToken) {
      setErrorMessage('Missing reset authorization token. Please restart reset.');
      return;
    }

    setIsLoading(true);
    setLoadingMessage('Updating encrypted credentials...');
    try {
      const res = await authClient.confirmPasswordReset({
        token: activeResetToken,
        newPassword: newResetPassword,
        expectedRole: selectedPortalRole,
      });
      if (!res.ok || !res.success) {
        setErrorMessage(res.error || 'Could not update password.');
        return;
      }
      await loadRoles();
      setActiveResetToken('');
      setManualTokenInput('');
      setVerifiedResetMeta(null);
      setNewResetPassword('');
      setConfirmResetPassword('');
      setResetDispatchInfo(null);
      setPassword('');
      setMode('login');
      setAuthMethod('password');
      setAuthStep('credentials');
      setSuccessBanner(
        res.message || 'Password updated cleanly. Sign in below using your new password.'
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Password reset confirmation failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreferredAccountClick = async (roleInfo: RoleDirectoryInfo) => {
    setSelectedPortalRole(roleInfo.role);
    setErrorMessage(null);
    setSuccessBanner(null);

    if (mode === 'register') {
      // When registering a new account, clicking selects which account type to create
      return;
    }

    setIsLoading(true);
    setLoadingMessage(`Redirecting to ${roleInfo.title} Portal...`);
    try {
      const res = await authClient.enterPreferredPortal(roleInfo.role);
      if (res.ok && res.success && res.user) {
        onLoginAs(mapBackendRoleToUiRole(res.user.role), res.user);
        return;
      }
      if (res.requiresPassword) {
        setAuthMethod('password');
        setAuthStep('credentials');
        setErrorMessage(
          res.error || `Enter your password on the right to enter the ${roleInfo.title} portal.`
        );
      } else {
        setErrorMessage(res.error || `Unable to open ${roleInfo.title} portal.`);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || `Unable to open ${roleInfo.title} portal.`);
    } finally {
      setIsLoading(false);
    }
  };

  const marketplaceRoles = roleDirectories.filter((r) =>
    ['HUNTER', 'AGENT', 'LANDLORD'].includes(r.role)
  );
  const adminRoles = roleDirectories.filter((r) =>
    ['FINANCE_ADMIN', 'SUPER_ADMIN'].includes(r.role)
  );
  const displayedPortalRoles =
    portalCategoryTab === 'ADMINISTRATION' ? adminRoles : marketplaceRoles;

  const isFirstRunClaim =
    mode === 'login' &&
    authMethod === 'password' &&
    Boolean(
      activeDirectory &&
        !activeDirectory.hasPasswordSet &&
        (identifier.trim().toLowerCase() === activeDirectory.accountEmail.toLowerCase() ||
          (activeDirectory.phoneHint &&
            identifier.trim().replace(/\s+/g, '') === activeDirectory.phoneHint))
    );

  const portalLabelForRole = (role: string) => {
    if (role === 'AGENT') return 'Agent Portal';
    if (role === 'LANDLORD') return 'Landlord Portal';
    if (role === 'FINANCE_ADMIN') return 'Finance Portal';
    if (role === 'SUPER_ADMIN') return 'Super Admin Portal';
    return 'Hunter Portal';
  };

  const isFocusedStep = authStep !== 'credentials';
  const isVerificationStep =
    authStep === 'verify_email' || authStep === 'email_verified' || authStep === 'otp_verify';

  return (
    <div
      className={`flex-1 w-full flex flex-col justify-between p-4 sm:p-6 overflow-y-auto roomee-ambient-canvas transition-colors ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      {/* Top Action Bar (only rendered when guest/intro/close controls are visible; brand logo lives in App header) */}
      {((!isFocusedStep && (onBrowseGuest || onReplayOnboarding)) || onClose) && (
        <div
          className={`${
            isFocusedStep ? 'max-w-md' : 'max-w-5xl'
          } w-full mx-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 py-1`}
        >
          {!isFocusedStep && onBrowseGuest && (
            <button
              type="button"
              onClick={onBrowseGuest}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200/85 dark:border-white/14 bg-white/75 dark:bg-[#101B2D]/75 backdrop-blur-md text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-teal-500/60 hover:bg-white/95 dark:hover:bg-[#14233A] transition-all cursor-pointer shadow-xs whitespace-nowrap"
            >
              Browse Listings as Guest
            </button>
          )}
          {!isFocusedStep && onReplayOnboarding && (
            <button
              type="button"
              onClick={onReplayOnboarding}
              className="flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Intro</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in"
              className="w-8 h-8 rounded-xl bg-white/75 dark:bg-[#101B2D]/75 border border-slate-200/80 dark:border-white/12 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-white dark:hover:bg-[#14233A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Main Split Portal Layout (collapses to clean single centered card during verification) */}
      <div
        className={`my-auto py-4 sm:py-6 w-full mx-auto ${
          isFocusedStep
            ? 'max-w-md'
            : 'max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
        }`}
      >
        {/* Left Column: Account Portal Selector (hidden during focused verification steps) */}
        {!isFocusedStep && (
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {mode === 'register' ? 'Choose account type' : 'Select a portal'}
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {mode === 'register'
                    ? 'Select the role you want to create.'
                    : portalCategoryTab === 'ADMINISTRATION'
                    ? 'Staff & Super Admin governance portals (self-registration disabled).'
                    : 'Pick a portal to launch directly, or sign in on the right.'}
                </p>
              </div>

              {mode === 'login' && (
                <div className="inline-flex p-1 rounded-xl bg-white/70 dark:bg-[#101B2D]/75 backdrop-blur-md border border-slate-200/80 dark:border-white/12 shrink-0 shadow-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setPortalCategoryTab('MARKETPLACE');
                      if (
                        !['HUNTER', 'AGENT', 'LANDLORD'].includes(selectedPortalRole) &&
                        marketplaceRoles[0]
                      ) {
                        setSelectedPortalRole(marketplaceRoles[0].role);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      portalCategoryTab === 'MARKETPLACE'
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Marketplace
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPortalCategoryTab('ADMINISTRATION');
                      setMode('login');
                      if (
                        !['FINANCE_ADMIN', 'SUPER_ADMIN'].includes(selectedPortalRole)
                      ) {
                        setSelectedPortalRole('SUPER_ADMIN');
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                      portalCategoryTab === 'ADMINISTRATION'
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>Admin / Staff</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              {(mode === 'register' ? marketplaceRoles : displayedPortalRoles).map((roleInfo) => {
                const selected = selectedPortalRole === roleInfo.role;
                return (
                  <button
                    key={roleInfo.role}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handlePreferredAccountClick(roleInfo)}
                    className={`w-full p-3.5 rounded-2xl border backdrop-blur-md text-left transition-all duration-200 cursor-pointer disabled:opacity-60 ${
                      selected
                        ? 'border-teal-500/70 dark:border-teal-400/60 bg-teal-50/85 dark:bg-teal-950/55 ring-1 ring-teal-500/25 shadow-md shadow-teal-900/10'
                        : 'border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-[#101B2D]/72 hover:border-teal-500/45 dark:hover:border-teal-400/35 hover:bg-white/95 dark:hover:bg-[#14233A]/85 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            selected
                              ? 'bg-[#0F766E] text-white shadow-xs'
                              : 'bg-slate-100/90 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {getRoleIcon(roleInfo.role)}
                        </span>
                        <div className="min-w-0">
                          <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate block">
                            {roleInfo.title}
                          </span>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {roleInfo.accountEmail}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 shrink-0 whitespace-nowrap">
                        <span>
                          {mode === 'register'
                            ? selected
                              ? 'Selected'
                              : 'Select'
                            : portalLabelForRole(roleInfo.role)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Right Column: Active Role Sign-In / Registration / Focused Verification Card */}
        <div
          className={`${
            isFocusedStep ? 'w-full' : 'lg:col-span-6'
          } roomee-glass-modal rounded-3xl p-5 sm:p-6 space-y-5`}
        >
          {/* Active Role Header (simplified during verification) */}
          {!isVerificationStep && (
            <div className="pb-3.5 border-b border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {authStep === 'forgot_request'
                    ? 'Reset Password'
                    : authStep === 'reset_confirm'
                    ? 'Set New Password'
                    : mode === 'register'
                    ? `Register ${activeDirectory?.title}`
                    : `${activeDirectory?.title} Sign In`}
                </h2>
              </div>
              <span className="text-[11px] font-mono font-semibold text-teal-700 dark:text-teal-400">
                {activeDirectory?.role}
              </span>
            </div>
          )}

          {/* Sign In vs Register Switcher */}
          {authStep === 'credentials' && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-[#0B1220]/70 border border-slate-200/75 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMessage(null);
                }}
                className={`py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#0F766E] text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                disabled={activeDirectory?.isStaffRole}
                onClick={() => {
                  setMode('register');
                  setErrorMessage(null);
                }}
                className={`py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  activeDirectory?.isStaffRole
                    ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                    : mode === 'register'
                    ? 'bg-[#0F766E] text-white shadow-xs font-semibold cursor-pointer'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Register</span>
              </button>
            </div>
          )}

          {activeDirectory?.isStaffRole && mode === 'login' && authStep === 'credentials' && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Staff sign-in requires provisioned credentials.
            </p>
          )}

          {/* Success Banner */}
          {successBanner && (
            <div className="p-3 bg-emerald-50/90 dark:bg-emerald-950/60 backdrop-blur-sm border border-emerald-200/80 dark:border-emerald-700/60 rounded-xl flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successBanner}</span>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3 bg-rose-50/90 dark:bg-rose-950/60 backdrop-blur-sm border border-rose-200/80 dark:border-rose-700/60 rounded-xl flex items-start justify-between gap-2 text-xs text-rose-800 dark:text-rose-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              {needsEmailVerificationPrompt && (
                <button
                  type="button"
                  onClick={() => {
                    setPendingVerificationEmail(needsEmailVerificationPrompt.email);
                    setPendingVerificationMaskedEmail(
                      needsEmailVerificationPrompt.maskedEmail || needsEmailVerificationPrompt.email
                    );
                    setVerificationDispatchMeta(
                      needsEmailVerificationPrompt.expiresAt !== undefined
                        ? {
                            maskedEmail: needsEmailVerificationPrompt.maskedEmail,
                            expiresAt: needsEmailVerificationPrompt.expiresAt,
                            serverTime: needsEmailVerificationPrompt.serverTime,
                          }
                        : null
                    );
                    setVerifiedEmailResult(null);
                    setVerifyEmailExternalError(null);
                    setVerifyEmailExternalErrorCode(null);
                    setErrorMessage(null);
                    setNeedsEmailVerificationPrompt(null);
                    setAuthStep('verify_email');
                  }}
                  className="shrink-0 font-semibold text-teal-700 dark:text-teal-300 underline underline-offset-2 cursor-pointer"
                >
                  Verify Email
                </button>
              )}
            </div>
          )}

          {/* Auth Method Toggle (Password vs SMS OTP) during Login */}
          {mode === 'login' && authStep === 'credentials' && (
            <div className="space-y-2.5">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Role
                </span>
                <div
                  className={`grid gap-1.5 ${
                    displayedPortalRoles.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                  }`}
                >
                  {displayedPortalRoles.map((roleInfo) => {
                    const active = selectedPortalRole === roleInfo.role;
                    return (
                      <button
                        key={roleInfo.role}
                        type="button"
                        onClick={() => {
                          setSelectedPortalRole(roleInfo.role);
                          setErrorMessage(null);
                        }}
                        className={`py-2 px-2 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                          active
                            ? 'border-teal-500/70 bg-teal-50/80 dark:bg-teal-950/55 text-teal-800 dark:text-teal-300 shadow-2xs'
                            : 'border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#0B1220]/50 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {roleInfo.title}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('password');
                    setErrorMessage(null);
                  }}
                  className={`py-2 px-2 rounded-xl border font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    authMethod === 'password'
                      ? 'border-teal-500/70 bg-teal-50/80 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 font-semibold'
                      : 'border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#0B1220]/45 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('otp');
                    setErrorMessage(null);
                  }}
                  className={`py-2 px-2 rounded-xl border font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    authMethod === 'otp'
                      ? 'border-teal-500/70 bg-teal-50/80 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 font-semibold'
                      : 'border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#0B1220]/45 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span>SMS OTP</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('biometrics');
                    setErrorMessage(null);
                    setBiometricSubMode(enrolledPasskeys.length > 0 ? 'unlock' : 'enroll');
                  }}
                  className={`py-2 px-2 rounded-xl border font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    authMethod === 'biometrics'
                      ? 'border-teal-500/70 bg-teal-50/80 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 font-semibold'
                      : 'border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#0B1220]/45 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Fingerprint className="w-3.5 h-3.5 shrink-0" />
                  <span>Biometrics</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 1A: PASSWORD LOGIN / FIRST-RUN CREDENTIAL CLAIM */}
          {authStep === 'credentials' && mode === 'login' && authMethod === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              {isFirstRunClaim && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-semibold">
                    Set initial password for {activeDirectory?.title} (min 6 chars).
                  </p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-role-identifier"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    Email or Phone
                  </label>
                  {activeDirectory && (
                    <button
                      type="button"
                      onClick={() => setIdentifier(activeDirectory.accountEmail)}
                      className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Use {activeDirectory.role} email
                    </button>
                  )}
                </div>
                <input
                  id="auth-role-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder={activeDirectory?.accountEmail || 'email@roomee.co.ke'}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-role-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    {isFirstRunClaim ? 'Create Role Password' : 'Password'}
                  </label>
                  <button
                    type="button"
                    onClick={handleOpenForgotPassword}
                    className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="auth-role-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMessage(null);
                    }}
                    placeholder={isFirstRunClaim ? 'Choose password (min 6 chars)' : 'Enter password'}
                    required
                    minLength={6}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl roomee-glass-input text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isFirstRunClaim && (
                <div>
                  <label
                    htmlFor="auth-role-confirm-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Confirm Role Password
                  </label>
                  <input
                    id="auth-role-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setErrorMessage(null);
                    }}
                    placeholder="Re-enter password"
                    required
                    minLength={6}
                    className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={enrollWithBiometricsOnLogin}
                  onChange={(e) => setEnrollWithBiometricsOnLogin(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span>
                  Also enroll {biometricSupport?.biometricLabel || 'Fingerprint / Face ID'} on this device
                </span>
              </label>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isLoading ? (
                  <span>{loadingMessage || 'Signing in...'}</span>
                ) : (
                  <>
                    <span>
                      {isFirstRunClaim
                        ? `Set Password & Enter ${activeDirectory?.title}`
                        : `Sign In to ${activeDirectory?.title}`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700/80" />
                <span className="shrink mx-3 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  or
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700/80" />
              </div>

                <button
                type="button"
                disabled={isLoading || isGoogleSigningIn}
                onClick={() => void handleBiometricSignIn()}
                className="w-full h-11 rounded-xl border border-teal-600/60 bg-teal-50/60 dark:bg-teal-950/35 hover:bg-teal-100/80 dark:hover:bg-teal-900/45 disabled:opacity-50 text-teal-800 dark:text-teal-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {biometricSupport?.biometricLabel.includes('Face') ? (
                  <ScanFace className="w-4 h-4 shrink-0" />
                ) : (
                  <Fingerprint className="w-4 h-4 shrink-0" />
                )}
                <span>Sign in with Biometrics</span>
                {enrolledPasskeys.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                    Ready
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={isLoading || isGoogleSigningIn}
                onClick={() => void handleGooglePopupSignIn('login')}
                className="w-full h-11 rounded-xl border border-slate-200/85 dark:border-white/14 bg-white/80 dark:bg-[#0B1220]/70 hover:bg-white dark:hover:bg-[#14233A] backdrop-blur-sm disabled:opacity-50 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.03 21.17 7.19 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.02 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01C.37 7.53 0 8.97 0 10.5c0 1.53.37 2.97 1.01 4.25l4.01-3.14v2.4Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.83 1.01 6.95l4.01 3.14C6 7.14 8.75 4.75 12 4.75Z"
                  />
                </svg>
                <span>
                  {isGoogleSigningIn ? 'Signing in With Gmail...' : 'Sign in With Gmail'}
                </span>
              </button>
            </form>
          )}

          {/* STEP 1C: WEBAUTHN BIOMETRICS (FINGERPRINT / FACE ID PASSKEY) */}
          {authStep === 'credentials' && mode === 'login' && authMethod === 'biometrics' && (
            <div className="space-y-4">
              {/* Mobile Biometric Status Banner */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-teal-600/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                    {biometricSupport?.biometricLabel.includes('Face') ? (
                      <ScanFace className="w-5 h-5" />
                    ) : (
                      <Fingerprint className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {biometricSupport?.biometricLabel || 'Mobile Biometric Passkey'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {biometricSupport?.webauthnSupported
                        ? biometricSupport.platformAuthenticatorAvailable
                          ? `Hardware sensor ready · Scoped to ${activeDirectory?.role}`
                          : `WebAuthn Passkeys ready · Scoped to ${activeDirectory?.role}`
                        : 'Requires a WebAuthn-compatible mobile browser'}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    enrolledPasskeys.length > 0
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {enrolledPasskeys.length > 0 ? 'ENROLLED' : 'PASSKEY'}
                </span>
              </div>

              {/* Sub-mode Toggle: Unlock vs Enroll Device */}
              <div className="grid grid-cols-2 gap-1.5 text-xs bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setBiometricSubMode('unlock');
                    setErrorMessage(null);
                  }}
                  className={`py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                    biometricSubMode === 'unlock'
                      ? 'bg-white dark:bg-[#172033] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Biometric Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBiometricSubMode('enroll');
                    setErrorMessage(null);
                  }}
                  className={`py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                    biometricSubMode === 'enroll'
                      ? 'bg-white dark:bg-[#172033] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Enroll This Device
                </button>
              </div>

              {biometricSubMode === 'unlock' ? (
                <div className="space-y-3.5">
                  {enrolledPasskeys.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                        Enrolled Device Passkeys ({activeDirectory?.role})
                      </span>
                      {enrolledPasskeys.map((pk) => (
                        <div
                          key={pk.credentialId}
                          className="p-2.5 rounded-xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/40 dark:bg-teal-950/30 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Fingerprint className="w-4 h-4 text-teal-600 shrink-0" />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">
                                {pk.deviceLabel}
                              </p>
                              <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                {pk.maskedIdentifier}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            title="Remove local passkey shortcut"
                            onClick={() => {
                              webauthnClient.removeLocalBiometricPasskey(pk.credentialId);
                              setEnrolledPasskeys(webauthnClient.getLocalBiometricPasskeys(selectedPortalRole));
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="biometric-identifier"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Email or Phone (Optional for synced passkeys)
                    </label>
                    <input
                      id="biometric-identifier"
                      type="text"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder={activeDirectory?.accountEmail || 'email@roomee.co.ke'}
                      className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleBiometricSignIn()}
                    className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {biometricSupport?.biometricLabel.includes('Face') ? (
                      <ScanFace className="w-4 h-4 shrink-0" />
                    ) : (
                      <Fingerprint className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {isLoading
                        ? loadingMessage || 'Verifying Biometrics...'
                        : 'Sign in with Biometrics'}
                    </span>
                  </button>

                  {enrolledPasskeys.length === 0 && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                      First time using biometrics on this mobile browser? Tap{' '}
                      <button
                        type="button"
                        onClick={() => setBiometricSubMode('enroll')}
                        className="font-semibold text-teal-700 dark:text-teal-400 underline cursor-pointer"
                      >
                        Enroll This Device
                      </button>{' '}
                      to bind Fingerprint or Face ID.
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleEnrollBiometricsSubmit} className="space-y-3.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Verify your {activeDirectory?.title} credentials once to bind your device&apos;s hardware Fingerprint / Face ID passkey exclusively to your authorized portal roles.
                  </p>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="bio-enroll-identifier"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Email or Phone
                      </label>
                      {activeDirectory && (
                        <button
                          type="button"
                          onClick={() => setIdentifier(activeDirectory.accountEmail)}
                          className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          Use {activeDirectory.role} email
                        </button>
                      )}
                    </div>
                    <input
                      id="bio-enroll-identifier"
                      type="text"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder={activeDirectory?.accountEmail || 'email@roomee.co.ke'}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bio-enroll-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                    >
                      {isFirstRunClaim ? 'Create Role Password' : 'Password'}
                    </label>
                    <input
                      id="bio-enroll-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder="Min 6 characters"
                      required
                      minLength={6}
                      className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Fingerprint className="w-4 h-4" />
                    <span>
                      {isLoading
                        ? loadingMessage || 'Enrolling Biometrics...'
                        : `Bind ${biometricSupport?.biometricLabel || 'Biometrics'} & Enter Portal`}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}

          {/* STEP 1B: PHONE OTP LOGIN OR REGISTRATION */}
          {authStep === 'credentials' && (authMethod === 'otp' || mode === 'register') && (
            <form onSubmit={handleOtpOrRegisterSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Account Type <span className="text-rose-600">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {marketplaceRoles.map((roleInfo) => {
                        const isPicked = selectedPortalRole === roleInfo.role;
                        return (
                          <button
                            key={roleInfo.role}
                            type="button"
                            onClick={() => {
                              setSelectedPortalRole(roleInfo.role);
                              setErrorMessage(null);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                              isPicked
                                ? 'border-teal-600 bg-teal-50/80 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200 font-semibold ring-1 ring-teal-500/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] text-slate-700 dark:text-slate-300 hover:border-slate-300'
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isPicked
                                  ? 'bg-teal-700 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {getRoleIcon(roleInfo.role)}
                            </span>
                            <span className="text-xs leading-tight">{roleInfo.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isLoading || isGoogleSigningIn}
                    onClick={() => void handleGooglePopupSignIn('register')}
                    className="w-full h-11 rounded-xl border border-slate-200/85 dark:border-white/14 bg-white/80 dark:bg-[#0B1220]/70 hover:bg-white dark:hover:bg-[#14233A] backdrop-blur-sm disabled:opacity-50 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.03 21.17 7.19 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.02 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01C.37 7.53 0 8.97 0 10.5c0 1.53.37 2.97 1.01 4.25l4.01-3.14v2.4Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.83 1.01 6.95l4.01 3.14C6 7.14 8.75 4.75 12 4.75Z"
                      />
                    </svg>
                    <span>
                      {isGoogleSigningIn
                        ? 'Signing Up With Gmail...'
                        : 'Sign Up With Gmail'}
                    </span>
                  </button>

                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-700/80" />
                    <span className="shrink mx-3 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      or register with email &amp; phone
                    </span>
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-700/80" />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                      Full Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Amina Abdi"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                      Email Address <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="email"
                      value={emailAddress}
                      onChange={(e) => setEmailAddress(e.target.value)}
                      placeholder="amina@example.com"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-register-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Password <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="auth-register-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setErrorMessage(null);
                        }}
                        placeholder="Create a password (min 6 characters)"
                        required
                        minLength={6}
                        maxLength={128}
                        autoComplete="new-password"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <PhoneInput
                id="auth-phone-input"
                label="Phone Number"
                required
                defaultCountryIso="KE"
                value={phoneValue}
                onChange={(val, info) => {
                  setPhoneValue(val);
                  setPhoneValidation(info);
                  setErrorMessage(null);
                }}
              />

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isLoading ? (
                  <span>{loadingMessage || 'Sending code...'}</span>
                ) : (
                  <>
                    <span>
                      {mode === 'register'
                        ? `Register as ${activeDirectory?.title}`
                        : `Send ${activeDirectory?.title} OTP`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: 6-DIGIT OTP VERIFICATION */}
          {authStep === 'otp_verify' && (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="text-center">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Enter 6-digit verification code
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
                  Bound to{' '}
                  <span className="font-semibold text-teal-700 dark:text-teal-400">
                    {activeDirectory?.role}
                  </span>{' '}
                  ·{' '}
                  <span className="font-mono">{phoneValidation.e164 || phoneValue}</span>
                </p>
              </div>

              {sandboxOtpHint && (
                <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200 flex items-center justify-between gap-2">
                  <span>
                    SMS Preview Code: <strong className="font-mono">{sandboxOtpHint}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOtpDigits(sandboxOtpHint.split('').slice(0, 6))}
                    className="text-xs font-semibold text-teal-700 dark:text-teal-400 underline cursor-pointer"
                  >
                    Fill Code
                  </button>
                </div>
              )}

              <div className="flex items-center justify-center gap-2">
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpInputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="\d*"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    onPaste={index === 0 ? handleOtpPaste : undefined}
                    className={`w-11 h-12 text-center text-lg font-bold tabular-nums rounded-xl border transition-colors ${
                      digit
                        ? 'border-teal-600 bg-teal-50/40 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] text-slate-900 dark:text-white focus:border-teal-600'
                    }`}
                    autoFocus={index === 0}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthStep('credentials');
                    setErrorMessage(null);
                  }}
                  className="font-medium flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={!isResendActive || isLoading}
                  className={`font-medium ${
                    isResendActive
                      ? 'text-teal-700 dark:text-teal-400 hover:underline cursor-pointer'
                      : 'text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isResendActive ? 'Resend Code' : `Resend in ${otpCountdown}s`}
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Verify & Sign In</span>
                <Check className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STEP 2B: POST-REGISTRATION EMAIL VERIFICATION */}
          {authStep === 'verify_email' && (
            <VerifyEmailView
              initialEmail={pendingVerificationEmail}
              maskedEmail={pendingVerificationMaskedEmail}
              portalTitle={activeDirectory?.title || selectedPortalRole}
              portalRole={activeDirectory?.role || selectedPortalRole}
              dispatchMeta={verificationDispatchMeta}
              verifiedResult={verifiedEmailResult}
              externalError={verifyEmailExternalError}
              externalErrorCode={verifyEmailExternalErrorCode}
              isGoogleSigningIn={isGoogleSigningIn}
              onVerifyWithGmail={() => void handleGooglePopupSignIn('register')}
              onVerifiedSuccess={(result: EmailVerifiedResult) => {
                setVerifiedEmailResult(result);
                setVerifyEmailExternalError(null);
                setVerifyEmailExternalErrorCode(null);
                if (result.role) setSelectedPortalRole(result.role);
                if (result.email) setPendingVerificationEmail(result.email);
                setAuthStep('email_verified');
              }}
              onBackToSignIn={(prefillEmail) => {
                const resolvedEmail = prefillEmail || verifiedEmailResult?.email || pendingVerificationEmail;
                setVerifiedEmailResult(null);
                setVerifyEmailExternalError(null);
                setVerifyEmailExternalErrorCode(null);
                setErrorMessage(null);
                setNeedsEmailVerificationPrompt(null);
                setMode('login');
                setAuthMethod('password');
                setAuthStep('credentials');
                if (resolvedEmail) {
                  setIdentifier(resolvedEmail);
                }
              }}
            />
          )}

          {/* STEP 2C: EMAIL VERIFIED REDIRECT CONFIRMATION & DIRECT PORTAL LAUNCH */}
          {authStep === 'email_verified' && (
            <EmailVerifiedView
              verificationToken={initialVerifyEmailToken}
              expectedRole={initialRole || selectedPortalRole}
              portalTitle={activeDirectory?.title || selectedPortalRole}
              initialVerifiedPayload={verifiedEmailResult}
              onVerifiedResolved={(resolved) => {
                setVerifiedEmailResult(resolved);
                if (resolved.role) setSelectedPortalRole(resolved.role);
                if (resolved.email) setPendingVerificationEmail(resolved.email);
              }}
              onAccessPortal={(payload) => {
                if (payload.token && payload.user) {
                  authClient.saveSession(payload.token, payload.user);
                  onLoginAs(mapBackendRoleToUiRole(payload.user.role), payload.user);
                  return;
                }
                setVerifiedEmailResult(null);
                setMode('login');
                setAuthMethod('password');
                setAuthStep('credentials');
                if (payload.email) setIdentifier(payload.email);
                setSuccessBanner(
                  payload.message || 'Email verified cleanly. Sign in below to access your portal.'
                );
              }}
              onRequestNewLink={({ error, code }) => {
                setVerifiedEmailResult(null);
                setVerifyEmailExternalError(error || null);
                setVerifyEmailExternalErrorCode(code || null);
                setAuthStep('verify_email');
              }}
              onBackToSignIn={(prefillEmail) => {
                const resolvedEmail = prefillEmail || verifiedEmailResult?.email || pendingVerificationEmail;
                setVerifiedEmailResult(null);
                setVerifyEmailExternalError(null);
                setVerifyEmailExternalErrorCode(null);
                setErrorMessage(null);
                setNeedsEmailVerificationPrompt(null);
                setMode('login');
                setAuthMethod('password');
                setAuthStep('credentials');
                if (resolvedEmail) {
                  setIdentifier(resolvedEmail);
                }
              }}
            />
          )}

          {/* STEP 3: FORGOT PASSWORD & EMAIL RESET LINK */}
          {authStep === 'forgot_request' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center">
                    <Mail className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Reset Password via Email Link
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Scoped to {activeDirectory?.title} ({activeDirectory?.role})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthStep('credentials');
                    setErrorMessage(null);
                  }}
                  className="text-xs font-medium flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              </div>

              <form onSubmit={handleRequestResetLink} className="space-y-3">
                <div>
                  <label
                    htmlFor="forgot-password-email"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Registered Portal Email
                  </label>
                  <input
                    id="forgot-password-email"
                    type="email"
                    value={resetEmail}
                    onChange={(e) => {
                      setResetEmail(e.target.value);
                      setErrorMessage(null);
                    }}
                    placeholder={activeDirectory?.accountEmail || 'email@roomee.co.ke'}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>
                    {isLoading ? loadingMessage || 'Sending link...' : 'Send Password Reset Link'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {resetDispatchInfo && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                  <div className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-medium">{resetDispatchInfo.message}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Single-use link expires in {resetDispatchInfo.expiresInMinutes} minutes.
                        {!resetDispatchInfo.emailTransportConfigured &&
                          ' Configure SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) in server secrets or Admin Settings for live inbox delivery, or verify your role phone below.'}
                      </p>
                    </div>
                  </div>

                  {!resetDispatchInfo.emailTransportConfigured && !resetOtpSent && (
                    <button
                      type="button"
                      onClick={handleSendResetOtpFallback}
                      disabled={isLoading}
                      className="w-full py-2 px-3 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>
                        Verify Registered Phone ({activeDirectory?.phoneHint}) via SMS OTP
                      </span>
                    </button>
                  )}

                  {resetOtpSent && (
                    <form onSubmit={handleVerifyResetOtpFallback} className="space-y-2.5 pt-1 border-t border-slate-200 dark:border-slate-800">
                      {resetOtpHint && (
                        <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-between text-[11px]">
                          <span>
                            SMS Preview Code: <strong className="font-mono">{resetOtpHint}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setResetOtpCode(resetOtpHint)}
                            className="font-semibold text-teal-700 dark:text-teal-400 underline cursor-pointer"
                          >
                            Fill Code
                          </button>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={resetOtpCode}
                          onChange={(e) => setResetOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="6-digit SMS code"
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                        />
                        <button
                          type="submit"
                          disabled={isLoading}
                          className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-semibold text-xs cursor-pointer"
                        >
                          Authorize Reset
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* Direct Token Entry (if user copied token from reset email) */}
              <form
                onSubmit={handleVerifyManualResetToken}
                className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2"
              >
                <label
                  htmlFor="manual-reset-token"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  Have a reset token from your email?
                </label>
                <div className="flex gap-2">
                  <input
                    id="manual-reset-token"
                    type="text"
                    value={manualTokenInput}
                    onChange={(e) => setManualTokenInput(e.target.value)}
                    placeholder="Paste email reset token"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Verify Token
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* STEP 4: SET NEW PASSWORD AFTER EMAIL/OTP RESET AUTHORIZATION */}
          {authStep === 'reset_confirm' && (
            <form onSubmit={handleConfirmNewPassword} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Choose a New Password
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Updating{' '}
                    <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {verifiedResetMeta?.role || activeDirectory?.role}
                    </span>
                    {verifiedResetMeta?.maskedEmail ? ` · ${verifiedResetMeta.maskedEmail}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthStep('credentials');
                    setErrorMessage(null);
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div>
                <label
                  htmlFor="new-reset-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  New Password (min 6 characters)
                </label>
                <div className="relative">
                  <input
                    id="new-reset-password"
                    type={showPassword ? 'text' : 'password'}
                    value={newResetPassword}
                    onChange={(e) => {
                      setNewResetPassword(e.target.value);
                      setErrorMessage(null);
                    }}
                    placeholder="Enter new password"
                    required
                    minLength={6}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl roomee-glass-input text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-new-reset-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Confirm New Password
                </label>
                <input
                  id="confirm-new-reset-password"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmResetPassword}
                  onChange={(e) => {
                    setConfirmResetPassword(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="Re-enter new password"
                  required
                  minLength={6}
                  className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>{isLoading ? loadingMessage || 'Saving...' : 'Save New Password'}</span>
                <Check className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Footer Legal & Public Pages Links (hidden during focused verification screens) */}
      {!isVerificationStep ? (
        <div className="text-center pt-2 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
          {(cms.enabledPages.terms || cms.enabledPages.privacy) && (
            <div>
              <span>By continuing, you agree to our </span>
              {cms.enabledPages.terms && (
                <button
                  type="button"
                  onClick={() => setLegalModalType('terms')}
                  className="font-medium text-slate-800 dark:text-slate-200 underline underline-offset-2 cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>
              )}
              {cms.enabledPages.terms && cms.enabledPages.privacy && <span> and </span>}
              {cms.enabledPages.privacy && (
                <button
                  type="button"
                  onClick={() => setLegalModalType('privacy')}
                  className="font-medium text-slate-800 dark:text-slate-200 underline underline-offset-2 cursor-pointer"
                >
                  Privacy Policy
                </button>
              )}
              <span>.</span>
            </div>
          )}

          {(cms.enabledPages.contact || cms.enabledPages.blog || cms.enabledPages.refunds) && (
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]">
              {cms.enabledPages.contact && (
                <button
                  type="button"
                  onClick={() => openPublicPage('contact')}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Contact Support
                </button>
              )}
              {cms.enabledPages.refunds && (
                <>
                  {cms.enabledPages.contact && (
                    <span className="text-slate-400" aria-hidden="true">·</span>
                  )}
                  <button
                    type="button"
                    onClick={() => openPublicPage('refunds')}
                    className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Refund Policy
                  </button>
                </>
              )}
              {cms.enabledPages.blog && (
                <>
                  {(cms.enabledPages.contact || cms.enabledPages.refunds) && (
                    <span className="text-slate-400" aria-hidden="true">·</span>
                  )}
                  <button
                    type="button"
                    onClick={() => openPublicPage('blog')}
                    className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Blog
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div />
      )}

      {legalModalType && (
        <LegalModal type={legalModalType} onClose={() => setLegalModalType(null)} />
      )}
    </div>
  );
};
