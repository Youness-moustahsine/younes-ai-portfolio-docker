-- Script exécuté automatiquement au premier démarrage du conteneur PostgreSQL

-- Agents IA créés depuis l'Agent Studio
CREATE TABLE IF NOT EXISTS agents (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(80)  NOT NULL,
    role          VARCHAR(120) NOT NULL,
    description   VARCHAR(500) DEFAULT '',
    system_prompt TEXT         NOT NULL,
    temperature   NUMERIC(3,2) DEFAULT 0.7,
    tone          VARCHAR(40)  DEFAULT 'professionnel',
    runs          INTEGER      DEFAULT 0,
    created_at    TIMESTAMPTZ  DEFAULT NOW()
);

-- Demandes des visiteurs / clients (formulaire ou assistant IA)
CREATE TABLE IF NOT EXISTS requests (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(120) NOT NULL,
    email          VARCHAR(160) NOT NULL,
    company        VARCHAR(160) DEFAULT '',
    type           VARCHAR(30)  DEFAULT 'autre',   -- meeting | projet | partenariat | autre
    subject        VARCHAR(200) DEFAULT '',
    message        TEXT         DEFAULT '',
    preferred_date VARCHAR(80)  DEFAULT '',
    priority       VARCHAR(10)  DEFAULT 'normale', -- haute | normale | basse
    source         VARCHAR(20)  DEFAULT 'form',    -- form | assistant
    status         VARCHAR(20)  DEFAULT 'nouveau', -- nouveau | en_cours | traite
    created_at     TIMESTAMPTZ  DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);

-- Agents de démonstration
INSERT INTO agents (name, role, description, system_prompt, temperature, tone) VALUES
('Nova', 'Agent Support Client',
 'Répond aux questions clients 24/7 et escalade les cas complexes.',
 'Tu es Nova, agent de support client. Réponds de façon claire et courte. Si tu ne sais pas, propose de transférer à un humain.',
 0.4, 'chaleureux'),
('Atlas', 'Analyste Business',
 'Analyse un marché, résume des tendances et propose des recommandations.',
 'Tu es Atlas, analyste business. Structure toujours ta réponse : Contexte, Analyse, Recommandations (3 points).',
 0.6, 'professionnel'),
('Orion', 'Agent Commercial (SDR)',
 'Qualifie les prospects et rédige des messages de prospection.',
 'Tu es Orion, agent commercial. Pose des questions pour qualifier le besoin (budget, délai, décideur) puis propose un rendez-vous.',
 0.7, 'dynamique');
