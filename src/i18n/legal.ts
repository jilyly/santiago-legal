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
  heading: 'Terms and Privacy Notice',
  draftNote:
    'DRAFT: this text has not been legally reviewed. A qualified person must check it before santiaGo! is released to the public.',
  sections: [
    {
      title: 'What we collect',
      body: 'Your email address, display name and the choices you make when you sign up. When you use the app we also collect the litter you log (categories, item counts, notes, photos, date and time), places you recommend, and posts or diary entries you write. Your diary is private unless you choose to publish an entry.',
    },
    {
      title: 'Why we collect litter records and photos',
      body: 'Photos and records are evidence. They let us check collections, award points, and learn where and what kind of litter is found along the Camino. A photo is evidence, not proof of an exact count.',
    },
    {
      title: 'Location and timestamps',
      body: 'We only use your GPS location if you allow it, and you can enter a place by hand instead. Location and time show where and when litter was collected. santiaGo! is designed so that other users do not see your precise location.',
    },
    {
      title: 'Research and reports',
      body: "We may combine many users' litter records to study litter patterns and write environmental reports. Reports describe groups of records and are not meant to identify you. Any separate research use of your data needs your own separate, optional permission.",
    },
    {
      title: 'What other people can see',
      body: 'Your email address is never shown to other users. Your display name is only shown publicly if you choose that. Posts and entries you publish to Discover or the Feed can be seen by other users.',
    },
    {
      title: 'Points and verification',
      body: 'Points are only awarded after a collection has been reviewed. We may reject a record, ask for more information, or reverse points that were given by mistake, and we keep a record of why.',
    },
    {
      title: 'Deleting your data',
      body: 'You can ask us to delete your account and personal data. [Contact email to be added.] Before you publish anything, we will explain what happens to it if you later delete your account.',
    },
    {
      title: 'Reporting problems',
      body: 'You can report posts, places or bin information that is wrong or inappropriate. We review reports and may hide or remove content.',
    },
    {
      title: 'Safety',
      body: 'Only pick up litter you can handle safely. Never touch needles, chemicals, or broken or hazardous objects, and leave them for the local authority. Never leave the route or take risks to collect litter or earn points.',
    },
    {
      title: 'Using santiaGo! fairly',
      body: 'Be respectful. Do not post harmful, false or private information about other people, and do not submit fake or duplicate litter records. We may remove content or accounts that break these rules.',
    },
  ],
};

export const legalEs: LegalDoc = {
  heading: 'Términos y Aviso de Privacidad',
  draftNote:
    'BORRADOR: este texto no ha sido revisado legalmente. Una persona cualificada debe revisarlo antes de lanzar santiaGo! al público.',
  sections: [
    {
      title: 'Qué datos recogemos',
      body: 'Tu correo electrónico, tu nombre para mostrar y las opciones que eliges al registrarte. Cuando usas la aplicación también recogemos la basura que registras (categorías, cantidades, notas, fotos, fecha y hora), los lugares que recomiendas y las publicaciones o entradas de diario que escribes. Tu diario es privado salvo que decidas publicar una entrada.',
    },
    {
      title: 'Por qué recogemos registros de basura y fotos',
      body: 'Las fotos y los registros son pruebas. Nos permiten comprobar las recogidas, conceder puntos y saber dónde y qué tipo de basura se encuentra en el Camino. Una foto es una prueba, no una garantía de la cantidad exacta.',
    },
    {
      title: 'Ubicación y marcas de tiempo',
      body: 'Solo usamos tu ubicación GPS si lo permites, y puedes indicar un lugar a mano. La ubicación y la hora muestran dónde y cuándo se recogió la basura. santiaGo! está diseñada para que otros usuarios no vean tu ubicación exacta.',
    },
    {
      title: 'Investigación e informes',
      body: 'Podemos combinar los registros de muchos usuarios para estudiar patrones de basura y redactar informes medioambientales. Los informes describen grupos de registros y no pretenden identificarte. Cualquier uso de tus datos para una investigación aparte requiere tu permiso propio y voluntario.',
    },
    {
      title: 'Qué pueden ver los demás',
      body: 'Tu correo electrónico nunca se muestra a otros usuarios. Tu nombre para mostrar solo es público si tú lo eliges. Las publicaciones y entradas que publiques en Descubrir o en la Comunidad pueden verlas otros usuarios.',
    },
    {
      title: 'Puntos y verificación',
      body: 'Los puntos solo se conceden después de revisar una recogida. Podemos rechazar un registro, pedir más información o retirar puntos concedidos por error, y guardamos el motivo.',
    },
    {
      title: 'Eliminar tus datos',
      body: 'Puedes pedirnos que eliminemos tu cuenta y tus datos personales. [Correo de contacto por añadir.] Antes de que publiques algo, te explicaremos qué ocurre con ello si más tarde eliminas tu cuenta.',
    },
    {
      title: 'Informar de problemas',
      body: 'Puedes denunciar publicaciones, lugares o información de papeleras que sean incorrectos o inapropiados. Revisamos las denuncias y podemos ocultar o eliminar contenido.',
    },
    {
      title: 'Seguridad',
      body: 'Recoge solo la basura que puedas manejar con seguridad. No toques jeringuillas, productos químicos ni objetos rotos o peligrosos, y avisa a la autoridad local. Nunca te salgas de la ruta ni corras riesgos para recoger basura o ganar puntos.',
    },
    {
      title: 'Uso justo de santiaGo!',
      body: 'Sé respetuoso. No publiques información dañina, falsa o privada sobre otras personas, ni envíes registros de basura falsos o duplicados. Podemos eliminar contenido o cuentas que incumplan estas normas.',
    },
  ],
};

export const legalByLang: Partial<Record<string, LegalDoc>> = {
  en: legalEn,
  es: legalEs,
  ...moreLegal,
};