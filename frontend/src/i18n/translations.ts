export type AppLocale = 'en' | 'hi' | 'mr';

export interface AppStrings {
  steps: {
    request: string;
    clarity: string;
    boundaries: string;
    questions: string;
    export: string;
  };
  header: {
    piiMask: string;
    history: string;
    newReview: string;
    backToReview: string;
  };
  tabs: {
    clarity: string;
    boundaries: string;
    questions: string;
    brief: string;
    export: string;
    map: string;
  };
  boundaries: {
    title: string;
    subtitle: string;
    diffMode: string;
    resolveMode: string;
    copyReplyLink: string;
    lockedSnapshot: string;
    lockNow: string;
    newMessageDiff: string;
    loadSample: string;
    clear: string;
    approveV2: string;
    shareLinkLabel: string;
  };
  export: {
    briefHeading: string;
    questionsHeading: string;
    exportHeading: string;
    downloadPdf: string;
    downloadWord: string;
    downloadMarkdown: string;
    saveSession: string;
    exportDrive: string;
    driveSignInRequired: string;
    driveSignedInAs: string;
    driveSignOut: string;
    moreFormats: string;
    copyEmail: string;
    copyWhatsApp: string;
    copySlack: string;
  };
}

export const LOCALE_OPTIONS: Array<{ code: AppLocale; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

export const TRANSLATIONS: Record<AppLocale, AppStrings> = {
  en: {
    steps: {
      request: 'Request',
      clarity: 'Clarity',
      boundaries: 'Boundaries',
      questions: 'Questions',
      export: 'Export',
    },
    header: {
      piiMask: 'PII Mask',
      history: 'History',
      newReview: 'New review',
      backToReview: 'Back to review',
    },
    tabs: {
      clarity: 'Clarity',
      boundaries: 'Boundaries',
      questions: 'Questions',
      brief: 'Draft Brief',
      export: 'Export',
      map: 'Map',
    },
    boundaries: {
      title: 'Scope Creep Check',
      subtitle: 'Comparing new client reply against Locked Scope v1',
      diffMode: 'Change Diff',
      resolveMode: 'Resolve Open Items',
      copyReplyLink: 'Copy client reply link',
      lockedSnapshot: 'Snapshot locked',
      lockNow: 'Lock Scope v1',
      newMessageDiff: 'New Client Message Diff',
      loadSample: 'Load sample reply',
      clear: 'Clear',
      approveV2: 'Approve changes as v2',
      shareLinkLabel: 'Share client reply link',
    },
    export: {
      briefHeading: 'Editable Project Brief',
      questionsHeading: 'Prioritized Client Questions',
      exportHeading: 'Export & Share',
      downloadPdf: 'Download PDF Brief',
      downloadWord: 'Download Word (.docx)',
      downloadMarkdown: 'Download Markdown (.md)',
      saveSession: 'Save Session (.briefready.json)',
      exportDrive: 'Export to Google Drive',
      driveSignInRequired: 'Google Sign-In required',
      driveSignedInAs: 'Signed in as',
      driveSignOut: 'Sign out',
      moreFormats: 'All export formats (SOW, Agent Spec, GitHub/Jira, Encrypted .enc)',
      copyEmail: 'Copy Email Message',
      copyWhatsApp: 'Copy WhatsApp Message',
      copySlack: 'Copy Slack Message',
    },
  },
  hi: {
    steps: {
      request: 'अनुरोध',
      clarity: 'स्पष्टता',
      boundaries: 'सीमाएँ',
      questions: 'सवाल',
      export: 'निर्यात',
    },
    header: {
      piiMask: 'PII मास्क',
      history: 'इतिहास',
      newReview: 'नई समीक्षा',
      backToReview: 'समीक्षा पर लौटें',
    },
    tabs: {
      clarity: 'स्पष्टता',
      boundaries: 'सीमाएँ',
      questions: 'सवाल',
      brief: 'ड्राफ़्ट ब्रीफ़',
      export: 'निर्यात',
      map: 'मैप',
    },
    boundaries: {
      title: 'स्कोप क्रीप जाँच',
      subtitle: 'नए क्लाइंट उत्तर की लॉक किए गए स्कोप v1 से तुलना',
      diffMode: 'बदलाव अंतर',
      resolveMode: 'खुले मुद्दे हल करें',
      copyReplyLink: 'क्लाइंट उत्तर लिंक कॉपी करें',
      lockedSnapshot: 'स्नैपशॉट लॉक',
      lockNow: 'स्कोप v1 लॉक करें',
      newMessageDiff: 'नए क्लाइंट संदेश का अंतर',
      loadSample: 'उदाहरण उत्तर लोड करें',
      clear: 'साफ़ करें',
      approveV2: 'बदलावों को v2 के रूप में स्वीकृत करें',
      shareLinkLabel: 'क्लाइंट उत्तर लिंक साझा करें',
    },
    export: {
      briefHeading: 'संपादनीय प्रोजेक्ट ब्रीफ़',
      questionsHeading: 'प्राथमिक क्लाइंट सवाल',
      exportHeading: 'निर्यात और साझा करें',
      downloadPdf: 'PDF ब्रीफ़ डाउनलोड करें',
      downloadWord: 'Word (.docx) डाउनलोड करें',
      downloadMarkdown: 'Markdown (.md) डाउनलोड करें',
      saveSession: 'सेशन सहेजें (.briefready.json)',
      exportDrive: 'Google Drive पर निर्यात करें',
      driveSignInRequired: 'Google साइन-इन आवश्यक',
      driveSignedInAs: 'साइन इन:',
      driveSignOut: 'साइन आउट',
      moreFormats: 'सभी निर्यात फ़ॉर्मेट (SOW, Agent Spec, GitHub/Jira, Encrypted .enc)',
      copyEmail: 'Email संदेश कॉपी करें',
      copyWhatsApp: 'WhatsApp संदेश कॉपी करें',
      copySlack: 'Slack संदेश कॉपी करें',
    },
  },
  mr: {
    steps: {
      request: 'विनंती',
      clarity: 'स्पष्टता',
      boundaries: 'मर्यादा',
      questions: 'प्रश्न',
      export: 'निर्यात',
    },
    header: {
      piiMask: 'PII मास्क',
      history: 'इतिहास',
      newReview: 'नवीन आढावा',
      backToReview: 'आढाव्यावर परत या',
    },
    tabs: {
      clarity: 'स्पष्टता',
      boundaries: 'मर्यादा',
      questions: 'प्रश्न',
      brief: 'मसुदा ब्रीफ',
      export: 'निर्यात',
      map: 'मॅप',
    },
    boundaries: {
      title: 'स्कोप क्रीप तपासणी',
      subtitle: 'नवीन क्लायंट उत्तराची लॉक केलेल्या स्कोप v1 शी तुलना',
      diffMode: 'बदल तफावत',
      resolveMode: 'प्रलंबित मुद्दे सोडवा',
      copyReplyLink: 'क्लायंट उत्तर लिंक कॉपी करा',
      lockedSnapshot: 'स्नॅपशॉट लॉक',
      lockNow: 'स्कोप v1 लॉक करा',
      newMessageDiff: 'नवीन क्लायंट संदेश तफावत',
      loadSample: 'नमुना उत्तर लोड करा',
      clear: 'साफ करा',
      approveV2: 'बदल v2 म्हणून मंजूर करा',
      shareLinkLabel: 'क्लायंट उत्तर लिंक शेअर करा',
    },
    export: {
      briefHeading: 'संपादनीय प्रोजेक्ट ब्रीफ',
      questionsHeading: 'प्राधान्यीकृत क्लायंट प्रश्न',
      exportHeading: 'निर्यात आणि शेअर करा',
      downloadPdf: 'PDF ब्रीफ डाउनलोड करा',
      downloadWord: 'Word (.docx) डाउनलोड करा',
      downloadMarkdown: 'Markdown (.md) डाउनलोड करा',
      saveSession: 'सेशन जतन करा (.briefready.json)',
      exportDrive: 'Google Drive वर निर्यात करा',
      driveSignInRequired: 'Google साइन-इन आवश्यक',
      driveSignedInAs: 'साइन इन:',
      driveSignOut: 'साइन आउट',
      moreFormats: 'सर्व निर्यात फॉरमॅट (SOW, Agent Spec, GitHub/Jira, Encrypted .enc)',
      copyEmail: 'Email संदेश कॉपी करा',
      copyWhatsApp: 'WhatsApp संदेश कॉपी करा',
      copySlack: 'Slack संदेश कॉपी करा',
    },
  },
};
