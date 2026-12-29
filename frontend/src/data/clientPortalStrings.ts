export type PortalLocale = 'en' | 'hi' | 'mr' | 'kn' | 'te' | 'es' | 'fr' | 'de';

export interface PortalLocaleOption {
  code: PortalLocale;
  label: string;
  voiceLang: string;
}

export const PORTAL_LOCALES: PortalLocaleOption[] = [
  { code: 'en', label: 'English', voiceLang: 'en-US' },
  { code: 'hi', label: 'हिन्दी', voiceLang: 'hi-IN' },
  { code: 'mr', label: 'मराठी', voiceLang: 'mr-IN' },
  { code: 'kn', label: 'ಕನ್ನಡ', voiceLang: 'kn-IN' },
  { code: 'te', label: 'తెలుగు', voiceLang: 'te-IN' },
  { code: 'es', label: 'Español', voiceLang: 'es-ES' },
  { code: 'fr', label: 'Français', voiceLang: 'fr-FR' },
  { code: 'de', label: 'Deutsch', voiceLang: 'de-DE' },
];

export interface ClientPortalStrings {
  replyTitle: string;
  replySubtitle: string;
  replyIntro: string;
  openWorkspace: string;
  noLoginBadge: string;
  speak: string;
  stop: string;
  answerPlaceholder: string;
  copyFormattedReply: string;
  copiedReplyText: string;
  copyReplyLink: string;
  copiedReplyLink: string;
  downloadReplyFile: string;
  urlTooLongWarning: string;
  approveTitle: string;
  approveSubtitle: string;
  readOnlyLocked: string;
  scopeSummaryHeading: string;
  deliverablesHeading: string;
  exclusionsHeading: string;
  assumptionsHeading: string;
  receiptHeading: string;
  fullNameLabel: string;
  emailOptionalLabel: string;
  agreeCheckbox: string;
  generateReceiptBtn: string;
  copySummaryBtn: string;
  copySignedLinkBtn: string;
  copiedBtn: string;
}

export const CLIENT_PORTAL_STRINGS: Record<PortalLocale, ClientPortalStrings> = {
  en: {
    replyTitle: 'BriefReady Client Reply',
    replySubtitle: 'Zero-DB · Direct browser link',
    replyIntro: 'Please answer the quick questions below to lock scope and finalize the timeline.',
    openWorkspace: 'Open Workspace',
    noLoginBadge: 'No login required',
    speak: 'Speak',
    stop: 'Stop',
    answerPlaceholder: 'Type your answer here…',
    copyFormattedReply: 'Copy Formatted Reply',
    copiedReplyText: 'Copied reply text',
    copyReplyLink: 'Copy Reply Link (#reply=)',
    copiedReplyLink: 'Copied reply link',
    downloadReplyFile: 'Download Reply File (.json)',
    urlTooLongWarning:
      'Reply link is long — messaging apps may truncate it. Download the .json file or copy formatted text instead.',
    approveTitle: 'BriefReady Client Sign-Off',
    approveSubtitle: 'Zero-DB · Cryptographic SHA-256 Scope Lock Approval',
    readOnlyLocked: 'Read-Only Locked Brief',
    scopeSummaryHeading: 'Structured Scope Summary',
    deliverablesHeading: 'Deliverables',
    exclusionsHeading: 'Explicit Exclusions (Out of Scope)',
    assumptionsHeading: 'Acknowledged Open Assumptions',
    receiptHeading: 'Signed Approval Receipt Generated',
    fullNameLabel: 'Full name',
    emailOptionalLabel: 'Email (optional)',
    agreeCheckbox: 'I confirm this locked scope summary matches our agreement.',
    generateReceiptBtn: 'Approve & Generate Receipt',
    copySummaryBtn: 'Copy Approval Summary',
    copySignedLinkBtn: 'Copy Signed Link (#approved=)',
    copiedBtn: 'Copied',
  },
  hi: {
    replyTitle: 'BriefReady क्लाइंट उत्तर',
    replySubtitle: 'जीरो-DB · सीधा ब्राउज़र लिंक',
    replyIntro: 'स्कोप लॉक करने और टाइमलाइन फाइनल करने के लिए कृपया नीचे दिए गए प्रश्नों के उत्तर दें।',
    openWorkspace: 'वर्कस्पेस खोलें',
    noLoginBadge: 'लॉगिन आवश्यक नहीं',
    speak: 'बोलें',
    stop: 'रोकें',
    answerPlaceholder: 'अपना उत्तर यहाँ लिखें…',
    copyFormattedReply: 'फॉर्मेट किया उत्तर कॉपी करें',
    copiedReplyText: 'उत्तर कॉपी हो गया',
    copyReplyLink: 'उत्तर लिंक कॉपी करें (#reply=)',
    copiedReplyLink: 'लिंक कॉपी हो गया',
    downloadReplyFile: 'उत्तर फ़ाइल डाउनलोड करें (.json)',
    urlTooLongWarning:
      'उत्तर लिंक लंबा है — मैसेजिंग ऐप इसे काट सकते हैं। कृपया .json फ़ाइल डाउनलोड करें या टेक्स्ट कॉपी करें।',
    approveTitle: 'BriefReady क्लाइंट स्वीकृति',
    approveSubtitle: 'जीरो-DB · क्रिप्टोग्राफ़िक SHA-256 स्कोप लॉक',
    readOnlyLocked: 'केवल-पठनीय लॉक किया ब्रीफ़',
    scopeSummaryHeading: 'संरचित स्कोप सारांश',
    deliverablesHeading: 'डिलीवरेबल्स',
    exclusionsHeading: 'स्पष्ट रूप से बाहर (Out of Scope)',
    assumptionsHeading: 'स्वीकृत खुली मान्यताएँ',
    receiptHeading: 'हस्ताक्षरित स्वीकृति रसीद तैयार',
    fullNameLabel: 'पूरा नाम',
    emailOptionalLabel: 'ईमेल (वैकल्पिक)',
    agreeCheckbox: 'मैं पुष्टि करता/करती हूँ कि यह लॉक किया गया स्कोप हमारे समझौते से मेल खाता है।',
    generateReceiptBtn: 'स्वीकृत करें और रसीद बनाएँ',
    copySummaryBtn: 'स्वीकृति सारांश कॉपी करें',
    copySignedLinkBtn: 'हस्ताक्षरित लिंक कॉपी करें',
    copiedBtn: 'कॉपी हो गया',
  },
  mr: {
    replyTitle: 'BriefReady क्लायंट उत्तर',
    replySubtitle: 'झिरो-DB · थेट ब्राउझर लिंक',
    replyIntro: 'स्कोप लॉक करण्यासाठी आणि टाइमलाइन निश्चित करण्यासाठी कृपया खालील प्रश्नांची उत्तरे द्या.',
    openWorkspace: 'वर्कस्पेस उघडा',
    noLoginBadge: 'लॉगिन आवश्यक नाही',
    speak: 'बोला',
    stop: 'थांबा',
    answerPlaceholder: 'तुमचे उत्तर येथे लिहा…',
    copyFormattedReply: 'उत्तर मजकूर कॉपी करा',
    copiedReplyText: 'उत्तर कॉपी झाले',
    copyReplyLink: 'उत्तर लिंक कॉपी करा (#reply=)',
    copiedReplyLink: 'लिंक कॉपी झाली',
    downloadReplyFile: 'उत्तर फाइल डाउनलोड करा (.json)',
    urlTooLongWarning:
      'उत्तर लिंक मोठी आहे — मेसेजिंग अ‍ॅप्स ती कापू शकतात. कृपया .json फाइल डाउनलोड करा किंवा मजकूर कॉपी करा.',
    approveTitle: 'BriefReady क्लायंट मंजुरी',
    approveSubtitle: 'झिरो-DB · SHA-256 स्कोप लॉक मंजुरी',
    readOnlyLocked: 'फक्त-वाचनीय लॉक केलेला ब्रीफ',
    scopeSummaryHeading: 'संरचित स्कोप सारांश',
    deliverablesHeading: 'डिलिव्हरेबल्स',
    exclusionsHeading: 'स्पष्टपणे वगळलेले (Out of Scope)',
    assumptionsHeading: 'मान्य केलेली गृहीतके',
    receiptHeading: 'स्वाक्षरीकृत मंजुरी पावती तयार',
    fullNameLabel: 'पूर्ण नाव',
    emailOptionalLabel: 'ईमेल (ऐच्छिक)',
    agreeCheckbox: 'हा लॉक केलेला स्कोप आमच्या कराराशी जुळतो याची मी पुष्टी करतो/करते.',
    generateReceiptBtn: 'मंजूर करा आणि पावती तयार करा',
    copySummaryBtn: 'मंजुरी सारांश कॉपी करा',
    copySignedLinkBtn: 'स्वाक्षरीकृत लिंक कॉपी करा',
    copiedBtn: 'कॉपी झाले',
  },
  kn: {
    replyTitle: 'BriefReady ಕ್ಲೈಂಟ್ ಉತ್ತರ',
    replySubtitle: 'ಜೀರೋ-DB · ನೇರ ಬ್ರೌಸರ್ ಲಿಂಕ್',
    replyIntro: 'ಸ್ಕೋಪ್ ಲಾಕ್ ಮಾಡಲು ಮತ್ತು ಸಮಯರೇಖೆಯನ್ನು ಅಂತಿಮಗೊಳಿಸಲು ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿ.',
    openWorkspace: 'ವರ್ಕ್‌ಸ್ಪೇಸ್ ತೆರೆಯಿರಿ',
    noLoginBadge: 'ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ',
    speak: 'ಮಾತನಾಡಿ',
    stop: 'ನಿಲ್ಲಿಸಿ',
    answerPlaceholder: 'ನಿಮ್ಮ ಉತ್ತರವನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ…',
    copyFormattedReply: 'ಉತ್ತರವನ್ನು ಕಾಪಿ ಮಾಡಿ',
    copiedReplyText: 'ಉತ್ತರ ಕಾಪಿ ಮಾಡಲಾಗಿದೆ',
    copyReplyLink: 'ಉತ್ತರ ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ (#reply=)',
    copiedReplyLink: 'ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಲಾಗಿದೆ',
    downloadReplyFile: 'ಉತ್ತರ ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ (.json)',
    urlTooLongWarning:
      'ಉತ್ತರ ಲಿಂಕ್ ಉದ್ದವಾಗಿದೆ — ಮೆಸೇಜಿಂಗ್ ಆ್ಯಪ್‌ಗಳು ಇದನ್ನು ಕತ್ತರಿಸಬಹುದು. ದಯವಿಟ್ಟು .json ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
    approveTitle: 'BriefReady ಕ್ಲೈಂಟ್ ಅನುಮೋದನೆ',
    approveSubtitle: 'ಜೀರೋ-DB · ಕ್ರಿಪ್ಟೋಗ್ರಾಫಿಕ್ SHA-256 ಸ್ಕೋಪ್ ಲಾಕ್',
    readOnlyLocked: 'ಓದಲು-ಮಾತ್ರ ಲಾಕ್ ಮಾಡಿದ ಬ್ರೀಫ್',
    scopeSummaryHeading: 'ರಚನಾತ್ಮಕ ಸ್ಕೋಪ್ ಸಾರಾಂಶ',
    deliverablesHeading: 'ವಿತರಣಾ ಪಟ್ಟಿ',
    exclusionsHeading: 'ಸ್ಪಷ್ಟ ವಿನಾಯಿತಿಗಳು (ವ್ಯಾಪ್ತಿಗೆ ಹೊರತು)',
    assumptionsHeading: 'ಒಪ್ಪಿಕೊಂಡ ಮುಕ್ತ ಊಹೆಗಳು',
    receiptHeading: 'ಸಹಿ ಮಾಡಿದ ಅನುಮೋದನೆ ರಶೀದಿ ಸಿದ್ಧವಾಗಿದೆ',
    fullNameLabel: 'ಪೂರ್ಣ ಹೆಸರು',
    emailOptionalLabel: 'ಇಮೇಲ್ (ಐಚ್ಛಿಕ)',
    agreeCheckbox: 'ಈ ಲಾಕ್ ಮಾಡಿದ ಸ್ಕೋಪ್ ಸಾರಾಂಶವು ನಮ್ಮ ಒಪ್ಪಂದಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ ಎಂದು ನಾನು ದೃಢೀಕರಿಸುತ್ತೇನೆ.',
    generateReceiptBtn: 'ಅನುಮೋದಿಸಿ ಮತ್ತು ರಶೀದಿ ರಚಿಸಿ',
    copySummaryBtn: 'ಅನುಮೋದನೆ ಸಾರಾಂಶ ಕಾಪಿ ಮಾಡಿ',
    copySignedLinkBtn: 'ಸಹಿ ಮಾಡಿದ ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ',
    copiedBtn: 'ಕಾಪಿ ಮಾಡಲಾಗಿದೆ',
  },
  te: {
    replyTitle: 'BriefReady క్లయింట్ సమాధానం',
    replySubtitle: 'జీరో-DB · నేరుగా బ్రౌజర్ లింక్',
    replyIntro: 'స్కోప్ లాక్ చేయడానికి మరియు టైమ్‌లైన్‌ను పూర్తి చేయడానికి దయచేసి క్రింది ప్రశ్నలకు సమాధానం ఇవ్వండి.',
    openWorkspace: 'వర్క్‌స్పేస్ తెరవండి',
    noLoginBadge: 'లాగిన్ అవసరం లేదు',
    speak: 'మాట్లాడండి',
    stop: 'ఆపండి',
    answerPlaceholder: 'మీ సమాధానాన్ని ఇక్కడ టైప్ చేయండి…',
    copyFormattedReply: 'సమాధానాన్ని కాపీ చేయండి',
    copiedReplyText: 'సమాధానం కాపీ అయింది',
    copyReplyLink: 'సమాధానం లింక్ కాపీ చేయండి (#reply=)',
    copiedReplyLink: 'లింక్ కాపీ అయింది',
    downloadReplyFile: 'సమాధానం ఫైల్ డౌన్‌లోడ్ చేయండి (.json)',
    urlTooLongWarning:
      'సమాధానం లింక్ పొడవుగా ఉంది — మెసేజింగ్ యాప్‌లు దీన్ని కత్తిరించవచ్చు. దయచేసి .json ఫైల్ డౌన్‌లోడ్ చేయండి.',
    approveTitle: 'BriefReady క్లయింట్ ఆమోదం',
    approveSubtitle: 'జీరో-DB · క్రిప్టోగ్రాఫిక్ SHA-256 స్కోప్ లాక్',
    readOnlyLocked: 'చదవడానికి మాత్రమే లాక్ చేసిన బ్రీఫ్',
    scopeSummaryHeading: 'నిర్మాణాత్మక స్కోప్ సారాంశం',
    deliverablesHeading: 'డెలివరబుల్స్',
    exclusionsHeading: 'స్పష్టమైన మినహాయింపులు (పరిధికి వెలుపల)',
    assumptionsHeading: 'అంగీకరించిన బహిరంగ అంచనాలు',
    receiptHeading: 'సంతకం చేసిన ఆమోద రసీదు సిద్ధంగా ఉంది',
    fullNameLabel: 'పూర్తి పేరు',
    emailOptionalLabel: 'ఇమెయిల్ (ఐచ్ఛికం)',
    agreeCheckbox: 'ఈ లాక్ చేసిన స్కోప్ సారాంశం మా ఒప్పందానికి సరిపోతుందని నేను ధృవీకరిస్తున్నాను.',
    generateReceiptBtn: 'ఆమోదించి రసీదు రూపొందించండి',
    copySummaryBtn: 'ఆమోద సారాంశం కాపీ చేయండి',
    copySignedLinkBtn: 'సంతకం చేసిన లింక్ కాపీ చేయండి',
    copiedBtn: 'కాపీ అయింది',
  },
  es: {
    replyTitle: 'Respuesta del Cliente · BriefReady',
    replySubtitle: 'Cero-DB · Enlace directo del navegador',
    replyIntro: 'Responde estas preguntas breves para bloquear el alcance y confirmar el cronograma.',
    openWorkspace: 'Abrir Espacio',
    noLoginBadge: 'Sin iniciar sesión',
    speak: 'Hablar',
    stop: 'Detener',
    answerPlaceholder: 'Escribe tu respuesta aquí…',
    copyFormattedReply: 'Copiar respuesta formateada',
    copiedReplyText: 'Respuesta copiada',
    copyReplyLink: 'Copiar enlace (#reply=)',
    copiedReplyLink: 'Enlace copiado',
    downloadReplyFile: 'Descargar archivo (.json)',
    urlTooLongWarning:
      'El enlace es muy largo y podría truncarse. Descarga el archivo .json o copia el texto.',
    approveTitle: 'Aprobación del Cliente · BriefReady',
    approveSubtitle: 'Cero-DB · Aprobación criptográfica SHA-256',
    readOnlyLocked: 'Resumen bloqueado de solo lectura',
    scopeSummaryHeading: 'Resumen estructurado del alcance',
    deliverablesHeading: 'Entregables',
    exclusionsHeading: 'Exclusiones explícitas (Fuera de alcance)',
    assumptionsHeading: 'Supuestos abiertos reconocidos',
    receiptHeading: 'Recibo de aprobación firmado',
    fullNameLabel: 'Nombre completo',
    emailOptionalLabel: 'Correo (opcional)',
    agreeCheckbox: 'Confirmo que este alcance bloqueado coincide con nuestro acuerdo.',
    generateReceiptBtn: 'Aprobar y generar recibo',
    copySummaryBtn: 'Copiar resumen',
    copySignedLinkBtn: 'Copiar enlace firmado',
    copiedBtn: 'Copiado',
  },
  fr: {
    replyTitle: 'Réponse Client · BriefReady',
    replySubtitle: 'Zéro-DB · Lien direct dans le navigateur',
    replyIntro: 'Veuillez répondre aux questions ci-dessous pour figer le périmètre et le calendrier.',
    openWorkspace: 'Ouvrir l’espace',
    noLoginBadge: 'Sans connexion',
    speak: 'Dicter',
    stop: 'Arrêter',
    answerPlaceholder: 'Saisissez votre réponse ici…',
    copyFormattedReply: 'Copier la réponse formatée',
    copiedReplyText: 'Réponse copiée',
    copyReplyLink: 'Copier le lien (#reply=)',
    copiedReplyLink: 'Lien copié',
    downloadReplyFile: 'Télécharger le fichier (.json)',
    urlTooLongWarning:
      'Le lien est long et risque d’être tronqué. Téléchargez le fichier .json ou copiez le texte.',
    approveTitle: 'Validation Client · BriefReady',
    approveSubtitle: 'Zéro-DB · Approbation cryptographique SHA-256',
    readOnlyLocked: 'Brief verrouillé en lecture seule',
    scopeSummaryHeading: 'Résumé structuré du périmètre',
    deliverablesHeading: 'Livrables',
    exclusionsHeading: 'Exclusions explicites (Hors périmètre)',
    assumptionsHeading: 'Hypothèses ouvertes acceptées',
    receiptHeading: 'Reçu d’approbation signé généré',
    fullNameLabel: 'Nom complet',
    emailOptionalLabel: 'E-mail (optionnel)',
    agreeCheckbox: 'Je confirme que ce périmètre verrouillé correspond à notre accord.',
    generateReceiptBtn: 'Approuver et générer le reçu',
    copySummaryBtn: 'Copier le résumé',
    copySignedLinkBtn: 'Copier le lien signé',
    copiedBtn: 'Copié',
  },
  de: {
    replyTitle: 'BriefReady Kundenantwort',
    replySubtitle: 'Zero-DB · Direkter Browser-Link',
    replyIntro: 'Bitte beantworten Sie die kurzen Fragen unten, um Umfang und Zeitplan festzulegen.',
    openWorkspace: 'Workspace öffnen',
    noLoginBadge: 'Kein Login nötig',
    speak: 'Sprechen',
    stop: 'Stopp',
    answerPlaceholder: 'Antwort hier eingeben…',
    copyFormattedReply: 'Formatierte Antwort kopieren',
    copiedReplyText: 'Antwort kopiert',
    copyReplyLink: 'Antwort-Link kopieren (#reply=)',
    copiedReplyLink: 'Link kopiert',
    downloadReplyFile: 'Antwort-Datei herunterladen (.json)',
    urlTooLongWarning:
      'Der Link ist lang und könnte gekürzt werden. Laden Sie die .json-Datei herunter oder kopieren Sie den Text.',
    approveTitle: 'BriefReady Kundenfreigabe',
    approveSubtitle: 'Zero-DB · Kryptografische SHA-256 Freigabe',
    readOnlyLocked: 'Schreibgeschütztes Brief',
    scopeSummaryHeading: 'Strukturierte Umfangsübersicht',
    deliverablesHeading: 'Leistungsumfang',
    exclusionsHeading: 'Explizite Ausschlüsse (Out of Scope)',
    assumptionsHeading: 'Bestätigte offene Annahmen',
    receiptHeading: 'Signierte Freigabebestätigung erstellt',
    fullNameLabel: 'Vollständiger Name',
    emailOptionalLabel: 'E-Mail (optional)',
    agreeCheckbox: 'Ich bestätige, dass dieser Umfang unserer Vereinbarung entspricht.',
    generateReceiptBtn: 'Freigeben & Bestätigung erstellen',
    copySummaryBtn: 'Zusammenfassung kopieren',
    copySignedLinkBtn: 'Signierten Link kopieren',
    copiedBtn: 'Kopiert',
  },
};
