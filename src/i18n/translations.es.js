// ⚠️ BROUILLON — À FAIRE RELIRE PAR UN LOCUTEUR D'ESPAGNOL AVANT TOUTE MISE EN LIGNE.
//
// Traduction rédigée par l'assistant IA (Claude), pas par un locuteur natif ni un traducteur
// professionnel. Elle n'est PAS branchée à l'application : `translations.js` et `LanguageContext`
// sont inchangés, aucun utilisateur ne la voit. Elle sera activée (ligne `ui: 'ready'` dans
// src/i18n/languages.js + import dans translations.js) seulement après relecture.
//
// Points à trancher par le relecteur :
//  - Tutoiement ("tú", choisi ici, plus proche du ton de LUNA) ou vouvoiement ("usted") ? Le texte
//    français de l'interface utilise « vous ».
//  - Variante visée : espagnol neutre / Amérique latine / Espagne ? (ici : neutre, sans régionalismes).
//  - Les textes décrivant les offres (home_plan_*, home_pricing_*) sont une traduction fidèle du
//    français ; les PRIX sont recopiés tels quels (jamais modifiés). À faire confirmer par Hawa
//    (règle ASSISTFLOW : toute question tarifaire passe par elle) avant publication.
//  - Les émojis (💙, 💜 remplacé par 💙 : plus de violet) sont conservés tels quels depuis le texte français.
//
// Les clés sont identiques à celles de TRANSLATIONS.fr ; le test tests/translations-es.test.mjs le vérifie.

export const ES_DRAFT_STATUS = 'a-relire-par-un-locuteur'

export const ES_TRANSLATIONS_DRAFT = {
  nav_home: 'Inicio',
  nav_about: 'Quiénes somos',
  nav_services: 'Nuestros servicios',
  nav_pricing: 'Tarifas',
  nav_prestations: 'Prestaciones',
  nav_blog: 'Blog',
  nav_contact: 'Contacto',
  nav_login: 'Iniciar sesión',
  nav_signup: 'Registrarse',
  dashboard_overview: 'Panel de control',
  dashboard_emails: 'Correos',
  dashboard_comments: 'Comentarios',
  dashboard_appointments: 'Citas',
  dashboard_tasks: 'Tareas',
  dashboard_notes: 'Notas',
  dashboard_opportunities: 'Oportunidades',
  dashboard_settings: 'Ajustes',
  dashboard_signout: 'Cerrar sesión',
  common_send: 'Enviar',
  common_loading: 'Cargando…',
  bassil_secure_badge: 'Conexión protegida por BASSIL',

  greeting_morning: 'Buenos días',
  greeting_afternoon: 'Buenas tardes',
  greeting_evening: 'Buenas noches',
  home_greeting_speech: '{greeting}, soy LUNA, tu asistente inteligente.',

  home_nav_who: 'QUIÉNES SOMOS',
  home_nav_about: 'ACERCA DE',
  home_nav_pricing: 'TARIFAS',
  home_nav_contact: 'CONTÁCTANOS',

  home_hero_tagline: 'AI ASSISTANT',
  home_hero_slogan_line1: 'Tanto en la sombra como en la luz,',
  home_hero_slogan_line2: 'cada oportunidad cuenta.',
  home_hero_login: 'INICIAR SESIÓN',
  home_hero_signup: 'REGISTRARSE',
  home_hero_scroll: '▾ Desplázate para descubrir ▾',

  home_features_title: 'LO QUE LUNA HACE POR TI',
  home_features_sub: 'DOS MODOS, UNA SOLA PRESENCIA',
  home_feature_1_title: 'Amiga personal',
  home_feature_1_text: 'Apoyo emocional, consejos de vida, una presencia que te escucha a cualquier hora.',
  home_feature_2_title: 'Gestión de correos',
  home_feature_2_text: 'LUNA lee, clasifica y responde a tus mensajes para que no se te escape nada importante.',
  home_feature_3_title: 'Agenda y reservas',
  home_feature_3_text: 'Citas, recordatorios y reservas gestionados sin esfuerzo.',
  home_feature_4_title: 'Redes sociales',
  home_feature_4_text: 'Comentarios, publicaciones e interacciones con seguimiento continuo.',
  home_feature_5_title: 'Detección de oportunidades',
  home_feature_5_text: 'LUNA detecta oportunidades de negocio mientras tú te concentras en lo esencial.',
  home_feature_6_title: 'Seguridad con BASSIL',
  home_feature_6_text: 'Tu espacio está vigilado las 24 horas, los 7 días de la semana, por nuestro agente de seguridad.',

  home_pricing_title: 'NUESTRAS OFERTAS',
  home_pricing_sub: 'ELIGE TU LUNA',
  home_plan_starter_name: 'STARTER',
  home_plan_starter_price: 'Gratis',
  home_plan_starter_period: '',
  home_plan_starter_tagline: 'Para descubrir a LUNA',
  home_plan_starter_feature_1: '10 conversaciones al día con LUNA',
  home_plan_starter_feature_2: 'Saludo personalizado',
  home_plan_starter_feature_3: 'Acceso al panel de control',
  home_plan_starter_feature_4: 'Soporte por correo',
  home_plan_starter_cta: 'EMPEZAR',
  home_plan_pro_name: 'PRO',
  home_plan_pro_price: '5 000 FCFA',
  home_plan_pro_period: ' / mes',
  home_plan_pro_tagline: 'Para profesionales',
  home_plan_pro_badge: 'POPULAR',
  home_plan_pro_feature_1: 'Conversaciones ilimitadas',
  home_plan_pro_feature_2: 'Memoria completa de LUNA',
  home_plan_pro_feature_3: 'Búsqueda en internet en tiempo real',
  home_plan_pro_feature_4: 'Gestión de correos y agenda',
  home_plan_pro_feature_5: 'Soporte prioritario',
  home_plan_pro_cta: 'ELEGIR PRO',
  home_plan_business_name: 'BUSINESS',
  home_plan_business_price: '15 000 FCFA',
  home_plan_business_period: ' / mes',
  home_plan_business_tagline: 'Para equipos y empresas',
  home_plan_business_feature_1: 'Todo el plan Pro',
  home_plan_business_feature_2: 'Hasta 5 usuarios',
  home_plan_business_feature_3: 'LUNA VISION con acceso anticipado',
  home_plan_business_feature_4: 'Detección avanzada de oportunidades',
  home_plan_business_feature_5: 'Acompañamiento dedicado',
  home_plan_business_cta: 'ELEGIR BUSINESS',
  home_pricing_note: 'Pago sencillo y rápido — instrucciones enviadas por correo 💙',

  home_who_title: 'QUIÉNES SOMOS',
  home_who_sub: 'ASSISTFLOW AI',
  home_who_p1: 'En ASSISTFLOW AI creemos que no se debería perder ninguna oportunidad.',
  home_who_p2:
    'Nuestra misión es simplificar el día a día de emprendedores, profesionales, creadores de contenido y empresas mediante una inteligencia artificial capaz de organizar, automatizar y centralizar su actividad.',
  home_who_p3:
    'ASSISTFLOW AI es mucho más que una herramienta de productividad. Es un ecosistema inteligente diseñado para acompañarte cada día en la gestión de tus correos, comentarios, citas, tareas, notas y oportunidades.',
  home_who_p4: 'En el corazón de esta experiencia está LUNA, nuestra asistente virtual inteligente.',
  home_who_p5:
    'LUNA te ayuda a mantenerte organizado, a ganar tiempo y a concentrarte en lo que de verdad importa: el desarrollo de tu actividad.',
  home_who_p6:
    'Nuestra ambición es crear una inteligencia artificial que se convierta en un verdadero compañero de trabajo, capaz de aprender tus hábitos y de acompañarte a diario.',

  home_about_title: 'ACERCA DE NOSOTROS',
  home_about_sub: 'NUESTRA VISIÓN',
  home_about_p1:
    'ASSISTFLOW AI es una plataforma de inteligencia artificial diseñada para ayudar a los profesionales a gestionar su actividad de forma más sencilla, rápida y eficaz.',
  home_about_p2:
    'Gracias a LUNA, tu asistente virtual inteligente, puedes centralizar tus comunicaciones, organizar tus tareas, gestionar tus citas, seguir tus oportunidades y automatizar muchas acciones cotidianas.',
  home_about_p3:
    'Nuestro objetivo es hacer que la inteligencia artificial sea accesible para todos y permitir que cada persona gane tiempo para concentrarse en lo esencial.',
  home_about_mission_title: 'NUESTRA MISIÓN',
  home_about_mission_text:
    'Ayudar a cada profesional a ganar tiempo, a mantenerse organizado y a no perder ninguna oportunidad gracias a una inteligencia artificial sencilla, inteligente y accesible.',
  home_about_vision_title: 'NUESTRA VISIÓN',
  home_about_vision_p1:
    'Crear una asistente virtual indispensable, capaz de acompañar a millones de personas en su vida profesional y personal.',
  home_about_vision_p2:
    'Hacer de LUNA una presencia inteligente que simplifique la vida de sus usuarios y les permita concentrarse en lo que de verdad importa.',
  home_about_values:
    'Innovación · Sencillez · Fiabilidad · Productividad · Accesibilidad · Escucha a los usuarios · Confidencialidad · Excelencia',

  home_contact_title: 'CONTÁCTANOS',
  home_contact_sub: 'ESTAMOS AQUÍ PARA TI',
  home_contact_text: '¿Una pregunta, una idea, un problema? Escríbenos, respondemos rápido.',
  home_contact_cta: 'ESCRÍBENOS',

  home_footer_bassil_name: 'BASSIL — AGENTE DE SEGURIDAD',
  home_footer_bassil_status: '● EN SERVICIO 24/7 — Sitio protegido',
  home_footer_promise: 'Porque tanto en la sombra como en la luz, cada oportunidad cuenta.',
  home_footer_rights: 'Todos los derechos reservados',

  luna_placeholder: 'Escribe a LUNA...',
  luna_listening: '🎤 LUNA te escucha…',
  luna_thinking: '✦ LUNA está analizando…',
  luna_speaking: 'LUNA está hablando…',
  luna_idle: 'Pulsa para hablar',
  luna_wake_yes: '¿Sí?',
  luna_hands_free_label: '🎙️ Modo manos libres',
  luna_hands_free_wake: 'Escuchando «Hey LUNA»…',
  luna_hands_free_active: 'Te escucho…',
  luna_no_mic: 'No te oigo — revisa tu micrófono o escríbeme abajo 💙',
  luna_welcome: 'Hola, soy LUNA. Háblame, o escríbeme si lo prefieres.',
  luna_error_fallback: 'Lo siento, no he podido responder, inténtalo de nuevo.',
}
