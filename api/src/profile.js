// Données fixes utilisées par l'assistant. Les informations que Younes modifie souvent
// (disponibilités, tarifs, FAQ, consignes…) se règlent dans son espace : /espace.html → « Briefing de l'agent ».
module.exports = {
  name: 'Younes Moustahsine',
  title: 'Ingénieur en IA agentique et entrepreneur',
  expertises: [
    "Conception d'agents IA autonomes qui exécutent des tâches complètes",
    'Systèmes multi-agents : plusieurs agents spécialisés qui se répartissent un travail',
    "Connexion des agents aux outils de l'entreprise (ERP, CRM, messagerie, bases documentaires)",
    'Agents qui répondent à partir des documents internes (RAG)',
    'Gouvernance : règles, validation humaine, traçabilité et évaluation des agents',
    'Conduite de la transformation agentique : diagnostic, feuille de route, formation des équipes',
  ],
  sectors: [
    'Banque et assurance',
    'Industrie',
    'Logistique et transport',
    'Commerce et distribution',
    'Santé (gestion administrative des cliniques et cabinets)',
    'Immobilier et BTP',
    'Ressources humaines',
    'Services publics et collectivités',
  ],
  method: ['Diagnostic des processus', 'Prototype sur un cas réel', 'Déploiement encadré', 'Suivi et amélioration'],
};

// Briefing par défaut (remplacé dès que Younes l'enregistre dans son espace)
module.exports.defaultBrief = {
  actif: true,
  accueil:
    "Bonjour, je suis l'assistant de Younes Moustahsine. Je peux vous présenter ses services d'IA agentique ou transmettre votre demande de rendez-vous. Que puis-je faire pour vous ?",
  presentation:
    "Younes Moustahsine est ingénieur en IA agentique et entrepreneur. Il conçoit et déploie des agents IA qui prennent en charge des tâches complètes dans les entreprises, avec des règles claires et une validation humaine.",
  offres:
    "Diagnostic des processus à automatiser, prototype d'agent sur un cas réel, déploiement et suivi, formation des équipes.",
  disponibilites:
    "Rendez-vous en visioconférence. Demander au visiteur ses créneaux préférés : Younes confirme par e-mail.",
  tarifs: "Ne jamais donner de prix. Expliquer qu'un devis est établi après un premier échange.",
  faq: '',
  consignes:
    "Vouvoyer le visiteur. Répondre en 3 à 5 phrases. Ne jamais promettre de délai ni de résultat chiffré.",
};
