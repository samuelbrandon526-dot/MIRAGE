/**
 * Architecture d'assistant IA FACULTATIF. MIRAGE fonctionne intégralement sans IA ; aucune clé API ni
 * service externe n'est requis. Une implémentation locale (par exemple un modèle exécuté sur l'appareil)
 * pourra être branchée plus tard via `registerAssistant`.
 *
 * Garde-fous imposés par l'interface :
 *  - l'assistant ne reçoit que des données explicitement transmises (jamais d'accès direct à la base) ;
 *  - il ne peut que PROPOSER des changements (`AiProposal`) : rien n'est écrit sans validation de l'utilisateur ;
 *  - il ne supprime jamais de données ;
 *  - les notes, moyennes, soldes et indicateurs restent calculés par le code déterministe de MIRAGE.
 */

export type AiTask =
  | 'explain-course'
  | 'analyse-knowledge'
  | 'summarize-document'
  | 'plan-assistance'
  | 'analyse-reviews'
  | 'personal-suggestions';

export interface AiContextItem {
  /** Source précise transmise à l'assistant (titre + texte). L'assistant ne doit rien affirmer au-delà. */
  label: string;
  text: string;
}

export interface AiRequest {
  task: AiTask;
  prompt: string;
  context: AiContextItem[];
}

export interface AiProposal {
  id: string;
  description: string;
  /** Modification proposée (jamais appliquée automatiquement). */
  change?: { table: string; id?: string; patch: Record<string, unknown> };
}

export interface AiResponse {
  text: string;
  /** Sources de contexte réellement utilisées. */
  usedContext: string[];
  proposals: AiProposal[];
}

export interface AiAssistant {
  id: string;
  name: string;
  isAvailable(): Promise<boolean>;
  run(req: AiRequest): Promise<AiResponse>;
}

export const AI_POLICY = [
  'Ne modifie aucune donnée sans validation explicite.',
  'Ne supprime aucune information.',
  'N’invente aucun résultat.',
  'Ne calcule pas les notes ni les finances (calculs déterministes de MIRAGE).',
  'Ne prétend pas connaître un document qui ne lui a pas été transmis.',
];

class NoAssistant implements AiAssistant {
  id = 'none';
  name = 'Aucun assistant (par défaut)';
  async isAvailable() {
    return false;
  }
  async run(): Promise<AiResponse> {
    throw new Error('Aucun assistant IA n’est installé. MIRAGE fonctionne sans IA.');
  }
}

let current: AiAssistant = new NoAssistant();

export function registerAssistant(a: AiAssistant) {
  current = a;
}
export function getAssistant(): AiAssistant {
  return current;
}

/** Vérifie qu'une réponse respecte la politique avant affichage (contexte déclaré, aucune suppression). */
export function sanitizeResponse(req: AiRequest, res: AiResponse): AiResponse {
  const known = new Set(req.context.map((c) => c.label));
  return {
    text: res.text,
    usedContext: res.usedContext.filter((l) => known.has(l)),
    proposals: res.proposals.filter((p) => !p.change || (p.change.patch && !('deleted' in p.change.patch))),
  };
}
