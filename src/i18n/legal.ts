import { moreLegal } from './legalMore';
export const TERMS_VERSION = '2026-12-v3';
export const PRIVACY_VERSION = '2026-12-v3';
export const RESEARCH_VERSION = '2026-10-v1';

export type LegalDoc = {
  heading: string;
  draftNote: string;
  sections: { title: string; body: string }[];
};

export const legalEn: LegalDoc = {
  heading: 'Privacy Policy — santiaGo!',
  draftNote: 'Last Updated: 29 November 2026 | Languages: English',
  sections: [
    {
      title: 'Data Controller',
      body: 'santiaGo! is an independent, community-powered Camino de Santiago companion app created by a student developer based in Australia.\n\nFor users in Spain, the European Union, Australia, and worldwide, the creator of santiaGo! ("we", "us", "our") is the Data Controller responsible for your personal data.\n\nContact Email: santiago.app.founder@gmail.com',
    },
    {
      title: 'Principles of Data Processing & Age Requirement',
      body: 'We process personal data only to the extent strictly necessary to run the app, verify environmental cleanups, and protect our community. We comply with the EU General Data Protection Regulation (GDPR), Spain\'s Data Protection Law (LOPDGDD), and the Australian Privacy Principles (APPs).\n\n• Minimum Age: santiaGo! is intended for users aged 16 and older (or 14 and older in Spain). We do not knowingly collect data from children under 14.',
    },
    {
      title: 'How We Process Your Data',
      body: '3.1 Use of the App and Website (Technical Logs)\nWhen you open the app or website, basic technical data (such as IP address, browser/device type, operating system, and access timestamps) is temporarily processed by our hosting servers to keep the app secure and prevent automated abuse.\n• Legal basis: Art. 6(1)(f) GDPR (legitimate interest in secure and stable operation).\n• Retention period: Automatically cleared by our hosting provider within 7 to 30 days.\n\n3.2 User Account and Profile\nWhen you register an account, we collect your email address, chosen display name/username, encrypted password (we cannot read your password), registration date, and optional country or region of origin.\n• Legal basis: Art. 6(1)(b) GDPR (performance of a contract) and Art. 6(1)(a) GDPR (consent for optional profile details).\n• Retention period: Until you delete your account.\n\n3.3 Rubbish Collection Logs & Environmental Credits\nWhen you log a litter cleanup, we collect the rubbish category, estimated amount, date/time, optional cleanup photo, and route location to verify your contribution, award credits, and analyse Camino waste patterns.\n• Legal basis: Art. 6(1)(b) GDPR (providing the credit and tracking features) and Art. 6(1)(f) GDPR (legitimate interest in environmental research and preventing duplicate/fake credits).\n• Retention period: Verified logs are kept indefinitely as de-identified environmental records. If you delete your account, your username is detached and replaced with "Former Pilgrim".\n\n3.4 Location Data (GPS & Manual Entry)\nWe only access your GPS coordinates when you actively grant device permission and use the map, log a cleanup, or suggest a bin. You can decline GPS and enter your Camino stage manually instead. We never track your location in the background.\n• Legal basis: Art. 6(1)(a) GDPR (explicit device permission/consent).\n• Retention period: Stored only as part of the specific cleanup log or bin pin you submit.\n\n3.5 Community Content & Private Diaries\n• Public Content: Approved bin locations, restaurant/place tips, Discover photos, and Pilgrim Hearth messages are visible to other pilgrims. Proposed bin changes are reviewed by the administrator before becoming public.\n• Private Diaries: Personal journal entries are private by default and visible only to you unless you explicitly choose to publish an individual entry.\n• Legal basis: Art. 6(1)(b) GDPR (running the community and diary features) and Art. 6(1)(a) GDPR (consent when publishing an entry).\n• Retention period: Until you delete the post or delete your account.\n\n3.6 Getting in Touch\nIf you email us with a question, bug report, or privacy request, we use your email address and message solely to respond to you.\n• Legal basis: Art. 6(1)(f) GDPR (legitimate interest in responding to user inquiries).\n• Retention period: Deleted once your inquiry is resolved (or up to 12 months if needed for privacy compliance records).',
    },
    {
      title: 'Local Storage and Cookies',
      body: 'We do not use advertising cookies, third-party trackers, or analytics profiling. We only use strictly necessary local device storage (IndexedDB / LocalStorage) to keep you logged in and save your rubbish logs and route maps when you are offline without mobile signal.\n\n• Legal basis: Art. 6(1)(f) GDPR (strictly necessary technical operation).',
    },
    {
      title: 'Hosting, Infrastructure, and International Transfers',
      body: 'santiaGo! runs on a $0 budget using free-tier cloud infrastructure (Supabase) with servers located in West EU (Ireland). Our providers process data under strict Data Processing Agreements (Art. 28 GDPR). Where data is processed outside Europe or Australia, transfers are protected by EU Standard Contractual Clauses (Art. 46(2)(c) GDPR).',
    },
    {
      title: 'Your Rights as a Data Subject',
      body: 'Under GDPR, Spanish law (LOPDGDD), and Australian privacy rules, you have the right to:\n\n• Access (Art. 15 GDPR): Request a copy of the personal data we hold about you.\n• Rectification (Art. 16 GDPR): Correct inaccurate profile or log details in your app settings.\n• Erasure / "Right to be Forgotten" (Art. 17 GDPR): Delete your account anytime in your settings or by emailing us. Your email, credentials, and private diaries are permanently erased; past public logs and bin pins are anonymised under "Former Pilgrim".\n• Restriction & Objection (Arts. 18 & 21 GDPR): Ask us to restrict or stop certain data processing.\n• Data Portability (Art. 20 GDPR): Receive your personal records in a machine-readable format (CSV/JSON).\n• Withdraw Consent (Art. 7(3) GDPR): Turn off GPS/camera permissions or unpublish diary entries at any time.\n\nTo exercise your rights: Email santiago.app.founder@gmail.com. We will respond within 30 days.',
    },
    {
      title: 'Right to File a Complaint',
      body: 'If you believe your privacy rights have been breached, you can lodge a complaint with your national supervisory authority:\n\n• In Spain: Agencia Española de Protección de Datos (AEPD) — www.aepd.es\n• In Australia: Office of the Australian Information Commissioner (OAIC) — www.oaic.gov.au\n• In the EU / UK / Worldwide: Your local Data Protection Authority.',
    },
    {
      title: 'Data Security & Honest Limitations',
      body: 'We protect your data using encrypted connections (HTTPS/TLS), encrypted password hashing, server-side input validation, and database Row Level Security (RLS) so users can only access their own private records. Because santiaGo! is a $0 student project without 24/7 enterprise monitoring, please do not store sensitive medical, financial, or confidential personal information in your diary.',
    },
    {
      title: 'Changes to This Privacy Policy',
      body: 'We may update this policy as santiaGo! grows. The latest version will always be available inside the app, and we will notify registered users of any major changes.',
    },
  ],
};

export const legalEs: LegalDoc = {
  heading: 'Política de Privacidad — santiaGo!',
  draftNote: 'Última actualización: 29 de noviembre de 2026 | Idiomas: Español',
  sections: [
    {
      title: 'Responsable del Tratamiento',
      body: 'santiaGo! es una aplicación independiente y comunitaria para el Camino de Santiago creada por un estudiante desarrollador con sede en Australia.\n\nPara los usuarios en España, la Unión Europea, Australia y el resto del mundo, el creador de santiaGo! ("nosotros", "nos", "nuestro") es el Responsable del Tratamiento de sus datos personales.\n\nCorreo electrónico de contacto: santiago.app.founder@gmail.com',
    },
    {
      title: 'Principios del Tratamiento de Datos y Edad Mínima',
      body: 'Tratamos los datos personales únicamente en la medida estrictamente necesaria para hacer funcionar la aplicación, verificar las limpiezas ambientales y proteger a nuestra comunidad. Cumplimos con el Reglamento General de Protección de Datos de la UE (RGPD), la Ley Orgánica de Protección de Datos Personales y garantía de los derechos digitales de España (LOPDGDD) y los Principios de Privacidad de Australia (APPs).\n\n• Edad mínima: santiaGo! está dirigida a usuarios mayores de 16 años (o mayores de 14 años en España). No recopilamos conscientemente datos de menores de 14 años.',
    },
    {
      title: 'Cómo Tratamos tus Datos',
      body: '3.1 Uso de la Aplicación y del Sitio Web (Registros Técnicos)\nCuando abres la aplicación o el sitio web, nuestros servidores de alojamiento procesan temporalmente datos técnicos básicos (como la dirección IP, el tipo de navegador o dispositivo, el sistema operativo y las marcas de tiempo de acceso) para mantener la seguridad de la aplicación y evitar abusos automatizados.\n• Base jurídica: Art. 6(1)(f) RGPD (interés legítimo en un funcionamiento seguro y estable).\n• Plazo de conservación: Eliminados automáticamente por nuestro proveedor de alojamiento en un plazo de 7 a 30 días.\n\n3.2 Cuenta de Usuario y Perfil\nAl registrar una cuenta, recopilamos tu dirección de correo electrónico, el nombre visible o nombre de usuario elegido, tu contraseña cifrada (no podemos leer tu contraseña), la fecha de registro y, de forma opcional, tu país o región de origen.\n• Base jurídica: Art. 6(1)(b) RGPD (ejecución de un contrato) y Art. 6(1)(a) RGPD (consentimiento para los datos opcionales del perfil).\n• Plazo de conservación: Hasta que elimines tu cuenta.\n\n3.3 Registros de Recogida de Basura y Créditos Ambientales\nCuando registras una limpieza de residuos, recopilamos la categoría de basura, la cantidad estimada, la fecha y hora, una foto opcional de la limpieza y la ubicación en la ruta para verificar tu contribución, otorgar créditos y analizar los patrones de residuos en el Camino.\n• Base jurídica: Art. 6(1)(b) RGPD (prestación de las funciones de créditos y seguimiento) y Art. 6(1)(f) RGPD (interés legítimo en la investigación ambiental y la prevención de créditos duplicados o falsos).\n• Plazo de conservación: Los registros verificados se conservan indefinidamente como registros ambientales anonimizados. Si eliminas tu cuenta, tu nombre de usuario se desvincula y se sustituye por "Antiguo Peregrino".\n\n3.4 Datos de Ubicación (GPS y Entrada Manual)\nSolo accedemos a tus coordenadas GPS cuando otorgas permiso activo en tu dispositivo y utilizas el mapa, registras una limpieza o sugieres una papelera. Puedes rechazar el GPS e introducir tu etapa del Camino manualmente. Nunca rastreamos tu ubicación en segundo plano.\n• Base jurídica: Art. 6(1)(a) RGPD (permiso/consentimiento explícito del dispositivo).\n• Plazo de conservación: Se almacena únicamente como parte del registro de limpieza o punto de papelera específico que envíes.\n\n3.5 Contenido Comunitario y Diarios Privados\n• Contenido público: Las ubicaciones de papeleras aprobadas, recomendaciones de restaurantes o lugares, fotos en Descubrir y mensajes en el Hogar del Peregrino son visibles para otros peregrinos. Los cambios propuestos en papeleras son revisados por el administrador antes de hacerse públicos.\n• Diarios privados: Las entradas del diario personal son privadas por defecto y solo tú puedes verlas, a menos que decidas explícitamente publicar una entrada individual.\n• Base jurídica: Art. 6(1)(b) RGPD (funcionamiento de las funciones comunitarias y de diario) y Art. 6(1)(a) RGPD (consentimiento al publicar una entrada).\n• Plazo de conservación: Hasta que elimines la publicación o elimines tu cuenta.\n\n3.6 Contacto y Consultas\nSi nos envías un correo electrónico con una pregunta, un informe de error o una solicitud de privacidad, utilizamos tu dirección de correo electrónico y tu mensaje únicamente para responderte.\n• Base jurídica: Art. 6(1)(f) RGPD (interés legítimo en responder a las consultas de los usuarios).\n• Plazo de conservación: Se eliminan una vez resuelta tu consulta (o hasta 12 meses si es necesario para registros de cumplimiento de privacidad).',
    },
    {
      title: 'Almacenamiento Local y Cookies',
      body: 'No utilizamos cookies publicitarias, rastreadores de terceros ni perfiles analíticos. Solo empleamos almacenamiento local estrictamente necesario en el dispositivo (IndexedDB / LocalStorage) para mantener tu sesión iniciada y guardar tus registros de basura y mapas de ruta cuando estés sin conexión o sin cobertura móvil.\n\n• Base jurídica: Art. 6(1)(f) RGPD (funcionamiento técnico estrictamente necesario).',
    },
    {
      title: 'Alojamiento, Infraestructura y Transferencias Internacionales',
      body: 'santiaGo! funciona con un presupuesto de 0 $ utilizando infraestructura en la nube gratuita (Supabase) con servidores ubicados en Europa Occidental (Irlanda). Nuestros proveedores tratan los datos bajo estrictos Acuerdos de Encargo del Tratamiento (Art. 28 RGPD). Cuando los datos se tratan fuera de Europa o Australia, las transferencias están protegidas por Cláusulas Contractuales Tipo de la UE (Art. 46(2)(c) RGPD).',
    },
    {
      title: 'Tus Derechos como Interesado',
      body: 'De acuerdo con el RGPD, la legislación española (LOPDGDD) y las normas de privacidad australianas, tienes derecho a:\n\n• Acceso (Art. 15 RGPD): Solicitar una copia de los datos personales que conservamos sobre ti.\n• Rectificación (Art. 16 RGPD): Corregir datos inexactos de tu perfil o registros en los ajustes de la aplicación.\n• Supresión / "Derecho al Olvido" (Art. 17 RGPD): Eliminar tu cuenta en cualquier momento desde los ajustes o escribiéndonos por correo electrónico. Tu correo, credenciales y diarios privados se borran de forma permanente; los registros públicos anteriores y los puntos de papeleras se anonimizan bajo "Antiguo Peregrino".\n• Limitación y Oposición (Arts. 18 y 21 RGPD): Solicitar que limitemos o detengamos determinados tratamientos de datos.\n• Portabilidad de los Datos (Art. 20 RGPD): Recibir tus registros personales en un formato legible por máquina (CSV/JSON).\n• Retirar el Consentimiento (Art. 7(3) RGPD): Desactivar los permisos de GPS o cámara, o despublicar entradas del diario en cualquier momento.\n\nPara ejercer tus derechos: Escribe a santiago.app.founder@gmail.com. Responderemos en un plazo de 30 días.',
    },
    {
      title: 'Derecho a Presentar una Reclamación',
      body: 'Si consideras que se han vulnerado tus derechos de privacidad, puedes presentar una reclamación ante tu autoridad nacional de control:\n\n• En España: Agencia Española de Protección de Datos (AEPD) — www.aepd.es\n• En Australia: Office of the Australian Information Commissioner (OAIC) — www.oaic.gov.au\n• En la UE / Reino Unido / Resto del mundo: Tu autoridad local de protección de datos.',
    },
    {
      title: 'Seguridad de los Datos y Limitaciones Honestas',
      body: 'Protegemos tus datos mediante conexiones cifradas (HTTPS/TLS), hash de contraseñas cifrado, validación de entradas en el servidor y seguridad a nivel de fila en la base de datos (RLS) para que cada usuario solo pueda acceder a sus propios registros privados. Dado que santiaGo! es un proyecto estudiantil con presupuesto de 0 $ sin supervisión empresarial 24/7, por favor no almacenes información médica, financiera ni datos personales confidenciales en tu diario.',
    },
    {
      title: 'Cambios en esta Política de Privacidad',
      body: 'Podemos actualizar esta política a medida que santiaGo! crezca. La última versión estará siempre disponible dentro de la aplicación y notificaremos a los usuarios registrados cualquier cambio importante.',
    },
  ],
};

export const legalByLang: Partial<Record<string, LegalDoc>> = {
  en: legalEn,
  es: legalEs,
  ...moreLegal,
};