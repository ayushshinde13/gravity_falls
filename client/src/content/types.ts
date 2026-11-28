import type { AppLanguage, TaskId } from '@/types/intent';

export interface TaskTileContent {
  id: TaskId;
  title: string;
  shortLabel: string;
  sampleUtterance: string;
}

export interface InfoModalContent {
  title: string;
  body: string[];
}

export interface SiteContent {
  langCode: AppLanguage;
  langLabel: string;
  brand: {
    name: string;
    tagline: string;
    heroTag: string;
  };
  nav: {
    home: string;
    features: string;
    about: string;
    faqs: string;
    contact: string;
    login: string;
    signup: string;
    openMenu: string;
    closeMenu: string;
    languageLabel: string;
  };
  hero: {
    headline: string;
    subheadline: string;
    description: string;
    tryDemo: string;
    watchDemo: string;
    micCardTitle: string;
    micCardHint: string;
    imageAlt: string;
    bridgeAlt: string;
    taxiAlt: string;
    modalTitle: string;
    modalDescription: string;
    modalSteps: string[];
    modalClose: string;
  };
  tasks: TaskTileContent[];
  showcase: {
    heading: string;
    prevLabel: string;
    nextLabel: string;
    screens: {
      home: {
        label: string;
        greeting: string;
        prompt: string;
        tapOrSpeak: string;
      };
      listening: {
        label: string;
        title: string;
        sampleTranscript: string;
        tapToStop: string;
      };
      thinking: {
        label: string;
        caption: string;
      };
      confirmation: {
        label: string;
        route: string;
        cabType: string;
        fare: string;
        confirm: string;
        cancel: string;
      };
      done: {
        label: string;
        title: string;
        subtitle: string;
        viewDetails: string;
      };
      emergency: {
        label: string;
        title: string;
        subtitle: string;
        countdownPrefix: string;
        cancel: string;
      };
    };
  };
  columns: {
    whyChooseTitle: string;
    whyChooseItems: string[];
    buildingAlt: string;
    trustedTitle: string;
    trustedPrevLabel: string;
    trustedNextLabel: string;
    testimonials: Array<{
      quote: string;
      author: string;
      alt: string;
    }>;
    bannerTitle: string;
    bannerSubtitle: string;
    bannerCta: string;
    sketchAlt: string;
  };
  footer: {
    madeIn: string;
    rights: string;
    privacy: string;
    terms: string;
    accessibility: string;
    tagLine: string;
  };
  modals: {
    faqs: InfoModalContent;
    contact: InfoModalContent;
    privacy: InfoModalContent;
    terms: InfoModalContent;
    accessibility: InfoModalContent;
    close: string;
  };
  demo: {
    pageTitle: string;
    backHome: string;
    settingsLink: string;
    historyLink: string;
    micTapToSpeak: string;
    micTapToStop: string;
    wakeWordToggle: string;
    wakeWordActive: string;
    wakeWordHint: string;
    typeInsteadLabel: string;
    typeInsteadPlaceholder: string;
    sendButton: string;
    trySampleLabel: string;
    heardLabel: string;
    assistantLabel: string;
    confirmHint: string;
    confirmBtn: string;
    cancelBtn: string;
    repeatPrompt: string;
    slowPrompt: string;
    silencePrompt: string;
    micDeniedTitle: string;
    micDeniedBody: string;
    micDeniedTapPrompt: string;
    unsupportedSpeechTitle: string;
    unsupportedSpeechBody: string;
    unsupportedRequestReply: string;
    fallbackHeading: string;
    emergencyTitle: string;
    emergencySendingIn: string;
    emergencySeconds: string;
    emergencySent: string;
    emergencyCancelled: string;
    cancelledReply: string;
    doneReply: string;
    doneSubtitle: string;
    newTaskBtn: string;
    isThisRight: string;
    questions: {
      cabDrop: string;
      cabAc: string;
      billConfirm: string;
      callWho: string;
      reminderMedicine: string;
      reminderTime: string;
      orderWhich: string;
    };
    labels: {
      pickup: string;
      drop: string;
      cabType: string;
      acYes: string;
      acNo: string;
      fare: string;
      provider: string;
      consumerId: string;
      amount: string;
      dueDate: string;
      contact: string;
      medicine: string;
      time: string;
      items: string;
      total: string;
      location: string;
      contactsNotified: string;
    };
  };
  settingsPage: {
    title: string;
    subtitle: string;
    backToDemo: string;
    privacyBanner: string;
    contactsTitle: string;
    essentialsTitle: string;
    micTitle: string;
    micCheckBtn: string;
    micStatusGranted: string;
    micStatusDenied: string;
    micStatusPrompt: string;
  };
  historyPage: {
    title: string;
    subtitle: string;
    backToDemo: string;
    emptyText: string;
    privacyNote: string;
    clearBtn: string;
    completedBadge: string;
    cancelledBadge: string;
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    signupTitle: string;
    signupSubtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    loginBtn: string;
    signupBtn: string;
    switchToSignup: string;
    switchToLogin: string;
    privacyNote: string;
    successTitle: string;
    continueDemo: string;
    backHome: string;
  };
}
